import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Subject, Subscription, filter, merge, retry, switchMap, throwError, timer } from 'rxjs';
import { BookingApi } from '../../core/api/booking-api';
import { CatalogueApi } from '../../core/api/catalogue-api';
import { BookingResponse, SeatResponse } from '../../core/api/models';
import { ApiError } from '../../core/errors/api-error';
import { ErrorCodes } from '../../core/errors/error-codes';
import { ErrorMessages } from '../../core/errors/error-messages';
import { ServerClock } from '../../core/util/server-clock';
import { uuid } from '../../core/util/uuid';
import { MAX_SEATS, compareSeats, isSelectable, seatCode } from './seats';

/**
 * Fasi del flusso d'acquisto:
 * selecting -> locking -> locked -> paying -> completed
 *                 |          |         |
 *                 v          v         v
 *             selecting  selecting   locked (pagamento rifiutato o esito incerto)
 *            (posto preso) (blocco scaduto o "modifica selezione")
 */
export type CheckoutPhase = 'selecting' | 'locking' | 'locked' | 'paying' | 'completed';

/** Messaggio mostrato nel riepilogo: chiave di traduzione e parametri. */
export interface CheckoutNotice {
  kind: 'info' | 'warning' | 'error';
  key: string;
  params?: Record<string, unknown>;
}

/** Ogni quanto si ricarica la mappa per vedere i posti presi da altri utenti. */
export const POLL_INTERVAL_MS = 10_000;
/** Durata di blocco presunta se non è nota (ripresa dopo un ricaricamento della pagina). */
const DEFAULT_LOCK_MS = 10 * 60_000;
/** Soglia sotto la quale il conto alla rovescia diventa un avviso. */
export const LOCK_WARNING_MS = 60_000;

/**
 * Stato e logica dell'acquisto di posti per una replica. È fornito dal componente della pagina
 * (non è globale): ogni visita alla pagina ha il suo stato, che sparisce uscendo.
 *
 * Punti chiave per la concorrenza:
 * - la mappa si aggiorna periodicamente e dopo ogni conflitto (409): un posto selezionato che
 *   nel frattempo è stato preso da altri viene tolto dalla selezione e segnalato;
 * - il blocco dura pochi minuti: il conto alla rovescia usa l'ora del server (ServerClock);
 * - il pagamento usa una Idempotency-Key: se la risposta si perde (errore di rete) la richiesta
 *   viene ripetuta con la stessa chiave e il backend restituisce la prenotazione già creata,
 *   senza addebitare due volte.
 */
@Injectable()
export class CheckoutStore {
  private readonly catalogueApi = inject(CatalogueApi);
  private readonly bookingApi = inject(BookingApi);
  private readonly clock = inject(ServerClock);
  private readonly document = inject(DOCUMENT);
  private readonly errorMessages = inject(ErrorMessages);

  // ---------- Stato ----------
  private readonly performanceId = signal<number | null>(null);
  readonly seats = signal<SeatResponse[]>([]);
  readonly mapStatus = signal<'loading' | 'ready' | 'error'>('loading');
  readonly mapError = signal<unknown>(null);
  readonly selectedIds = signal<ReadonlySet<number>>(new Set());
  readonly phase = signal<CheckoutPhase>('selecting');
  readonly notice = signal<CheckoutNotice | null>(null);
  readonly booking = signal<BookingResponse | null>(null);
  readonly price = signal(0);

  /** Scadenza del blocco in ms (ora del server) e durata totale, per la barra di avanzamento. */
  private readonly lockedUntil = signal<number | null>(null);
  private readonly lockDuration = signal(DEFAULT_LOCK_MS);
  private readonly now = signal(this.clock.now());

  /** Chiave dell'acquisto in corso: la stessa per i tentativi ripetuti dello stesso pagamento. */
  private idempotencyKey: string | null = null;
  private lockedSeatIds: number[] = [];
  private initialSelection: number[] = [];
  private firstLoad = true;
  private readonly refresh$ = new Subject<void>();
  private pollSubscription: Subscription | null = null;

  // ---------- Valori derivati ----------
  readonly selectedSeats = computed(() =>
    this.seats()
      .filter((s) => this.selectedIds().has(s.seatId))
      .sort(compareSeats),
  );
  readonly selectedCount = computed(() => this.selectedIds().size);
  readonly total = computed(() => this.selectedCount() * this.price());
  readonly canSelectMore = computed(() => this.selectedCount() < MAX_SEATS);
  readonly isLocked = computed(() => this.phase() === 'locked' || this.phase() === 'paying');
  readonly remainingMs = computed(() => {
    const until = this.lockedUntil();
    return until === null ? 0 : Math.max(0, until - this.now());
  });
  readonly remainingRatio = computed(() =>
    Math.min(1, this.remainingMs() / Math.max(this.lockDuration(), 1)),
  );
  readonly isExpiring = computed(() => this.isLocked() && this.remainingMs() <= LOCK_WARNING_MS);

  constructor() {
    // Il conto alla rovescia avanza ogni secondo; alla scadenza i posti tornano liberi
    const ticker = setInterval(() => this.tick(), 1000);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(ticker);
      this.pollSubscription?.unsubscribe();
    });
  }

  /**
   * Avvia la pagina per una replica: carica la mappa e la ricarica periodicamente.
   * initialSeatIds ripristina una selezione (per esempio al ritorno dal login).
   */
  start(performanceId: number, price: number, initialSeatIds: number[] = []): void {
    this.performanceId.set(performanceId);
    this.price.set(price);
    this.initialSelection = initialSeatIds;
    this.pollSubscription?.unsubscribe();
    this.pollSubscription = merge(timer(0, POLL_INTERVAL_MS), this.refresh$)
      .pipe(
        // Con la scheda in background non si interroga il server
        filter(() => this.document.visibilityState !== 'hidden' && this.phase() !== 'completed'),
        switchMap(() => this.catalogueApi.getSeatMap(performanceId)),
      )
      .subscribe({
        next: (seats) => this.applySeats(seats),
        error: (error: unknown) => {
          this.mapStatus.set('error');
          this.mapError.set(error);
        },
      });
  }

  /** Ricarica la mappa subito (dopo un conflitto o su richiesta dell'utente). */
  refresh(): void {
    if (this.mapStatus() === 'error' && this.performanceId() !== null) {
      this.mapStatus.set('loading');
      this.start(this.performanceId()!, this.price(), [...this.selectedIds()]);
      return;
    }
    this.refresh$.next();
  }

  // ---------- Selezione ----------

  toggle(seat: SeatResponse): void {
    if (this.phase() !== 'selecting' || !isSelectable(seat)) return;
    const selected = new Set(this.selectedIds());
    if (selected.has(seat.seatId)) {
      selected.delete(seat.seatId);
    } else if (selected.size >= MAX_SEATS) {
      this.notice.set({ kind: 'warning', key: 'checkout.maxSeats', params: { max: MAX_SEATS } });
      return;
    } else {
      selected.add(seat.seatId);
    }
    this.notice.set(null);
    this.selectedIds.set(selected);
  }

  clearSelection(): void {
    if (this.phase() === 'selecting') this.selectedIds.set(new Set());
  }

  // ---------- Blocco ----------

  /** Blocca i posti selezionati: da qui parte il conto alla rovescia. */
  lockSelection(): void {
    const performanceId = this.performanceId();
    const seatIds = [...this.selectedIds()];
    if (performanceId === null || seatIds.length === 0 || this.phase() !== 'selecting') return;

    this.phase.set('locking');
    this.notice.set(null);
    this.bookingApi.lockSeats(performanceId, seatIds).subscribe({
      next: (response) => {
        this.startLock(
          response.seats.map((s) => s.seatId),
          Date.parse(response.lockedUntil),
        );
        this.refresh$.next();
      },
      error: (error: unknown) => {
        this.phase.set('selecting');
        if (error instanceof ApiError && error.status === 409) {
          // Qualcuno è stato più veloce: la mappa aggiornata toglierà i posti persi
          this.notice.set({ kind: 'error', key: 'checkout.lockConflict' });
          this.refresh$.next();
        } else {
          this.notice.set({ kind: 'error', key: this.errorMessages.keyFor(error) });
        }
      },
    });
  }

  /** Torna alla selezione liberando i posti bloccati. */
  changeSelection(): void {
    if (this.phase() !== 'locked') return;
    this.release();
    this.endLock();
    this.phase.set('selecting');
    this.refresh$.next();
  }

  /**
   * Libera i posti bloccati (uscendo dalla pagina con la navigazione dell'app).
   * Ricaricando o chiudendo la scheda invece il blocco resta: tornando sulla pagina
   * l'acquisto riprende da dove era rimasto, oppure il blocco scade da solo.
   */
  releaseOnLeave(): void {
    if (this.phase() === 'locked' || this.phase() === 'locking') this.release();
  }

  // ---------- Pagamento ----------

  /**
   * Acquista i posti bloccati con pagamento simulato. Al termine la fase diventa "completed"
   * e la prenotazione è in booking(); in caso di errore la fase torna indietro con un avviso.
   */
  pay(): void {
    const performanceId = this.performanceId();
    if (performanceId === null || this.phase() !== 'locked' || !this.idempotencyKey) return;

    this.phase.set('paying');
    this.notice.set(null);
    const key = this.idempotencyKey;
    const request$ = this.bookingApi.checkout(performanceId, this.lockedSeatIds, key).pipe(
      // Esito sconosciuto (rete o server): si ripete la STESSA richiesta con la stessa chiave
      retry({
        count: 2,
        delay: (error: unknown, attempt) =>
          isRetryable(error) ? timer(attempt * 1000) : throwError(() => error),
      }),
    );

    request$.subscribe({
      next: (booking) => {
        this.booking.set(booking);
        this.endLock();
        this.phase.set('completed');
        this.pollSubscription?.unsubscribe();
      },
      error: (error: unknown) => this.handlePaymentError(error),
    });
  }

  private handlePaymentError(error: unknown): void {
    if (!(error instanceof ApiError)) {
      this.phase.set('locked');
      this.notice.set({ kind: 'error', key: 'errors.unknown' });
      return;
    }
    if (error.is(ErrorCodes.LOCK_EXPIRED)) {
      this.expire('checkout.lockExpiredOnPay');
      return;
    }
    if (error.is(ErrorCodes.PAYMENT_DECLINED)) {
      // Pagamento rifiutato: il backend ha annullato tutto. Un nuovo tentativo è un nuovo acquisto
      this.idempotencyKey = uuid();
      this.phase.set('locked');
      this.notice.set({ kind: 'error', key: 'errors.code.PAYMENT_DECLINED' });
      return;
    }
    if (error.is(ErrorCodes.PERFORMANCE_NOT_BOOKABLE)) {
      this.endLock();
      this.phase.set('selecting');
      this.notice.set({ kind: 'error', key: 'errors.code.PERFORMANCE_NOT_BOOKABLE' });
      return;
    }
    if (isRetryable(error)) {
      // Non sappiamo se il pagamento è avvenuto: si tiene la stessa chiave, così riprovando
      // si ottiene la prenotazione già creata invece di un secondo addebito
      this.phase.set('locked');
      this.notice.set({ kind: 'warning', key: 'checkout.paymentUncertain' });
      return;
    }
    this.idempotencyKey = uuid();
    this.phase.set('locked');
    this.notice.set({ kind: 'error', key: this.errorMessages.keyFor(error) });
  }

  // ---------- Interni ----------

  private applySeats(seats: SeatResponse[]): void {
    this.seats.set(seats);
    this.mapStatus.set('ready');
    const byId = new Map(seats.map((s) => [s.seatId, s]));

    if (this.firstLoad) {
      this.firstLoad = false;
      const mine = seats.filter((s) => s.lockedByMe && s.lockedUntil);
      if (mine.length > 0) {
        // Ripresa: l'utente aveva già bloccato dei posti (es. ha ricaricato la pagina)
        this.selectedIds.set(new Set(mine.map((s) => s.seatId)));
        this.startLock(
          mine.map((s) => s.seatId),
          Date.parse(mine[0].lockedUntil!),
          false,
        );
        this.notice.set({ kind: 'info', key: 'checkout.resumed' });
        return;
      }
      const restored = this.initialSelection
        .map((id) => byId.get(id))
        .filter((s): s is SeatResponse => !!s && isSelectable(s))
        .slice(0, MAX_SEATS);
      if (restored.length > 0) this.selectedIds.set(new Set(restored.map((s) => s.seatId)));
      return;
    }

    if (this.phase() === 'selecting') {
      // Posti selezionati che nel frattempo sono stati presi da altri utenti
      const lost = [...this.selectedIds()]
        .map((id) => byId.get(id))
        .filter((s): s is SeatResponse => !s || !isSelectable(s));
      if (lost.length > 0) {
        const remaining = new Set(this.selectedIds());
        lost.forEach((s) => s && remaining.delete(s.seatId));
        this.selectedIds.set(remaining);
        this.notice.set({
          kind: 'warning',
          key: 'checkout.seatsTaken',
          params: { seats: lost.map((s) => seatCode(s)).join(', ') },
        });
      }
    } else if (this.phase() === 'locked') {
      // Il server non riconosce più il blocco (scaduto e ripulito): si torna alla selezione
      const stillMine = this.lockedSeatIds.every((id) => byId.get(id)?.lockedByMe);
      if (!stillMine) this.expire('checkout.lockExpired');
    }
  }

  private startLock(seatIds: number[], until: number, knownDuration = true): void {
    this.lockedSeatIds = seatIds;
    this.lockedUntil.set(until);
    this.now.set(this.clock.now());
    const remaining = until - this.clock.now();
    // Dopo una ripresa la durata totale non è nota: si assume quella di default
    this.lockDuration.set(knownDuration ? remaining : Math.max(DEFAULT_LOCK_MS, remaining));
    this.idempotencyKey = uuid();
    this.phase.set('locked');
  }

  private endLock(): void {
    this.lockedUntil.set(null);
    this.lockedSeatIds = [];
    this.idempotencyKey = null;
  }

  private expire(noticeKey: string): void {
    this.endLock();
    this.phase.set('selecting');
    this.notice.set({ kind: 'error', key: noticeKey });
    this.refresh$.next();
  }

  private release(): void {
    const performanceId = this.performanceId();
    if (performanceId === null) return;
    // Se fallisce non è grave: il blocco scade comunque da solo
    this.bookingApi.releaseSeats(performanceId).subscribe({ error: () => undefined });
  }

  private tick(): void {
    if (this.lockedUntil() === null) return;
    this.now.set(this.clock.now());
    // Durante il pagamento decide il server: non si interrompe una richiesta in corso
    if (this.phase() === 'locked' && this.remainingMs() === 0) this.expire('checkout.lockExpired');
  }
}

/** Errori dopo i quali l'esito del pagamento è incerto e si può ripetere la stessa richiesta. */
function isRetryable(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  // 409 CONFLICT: due richieste con la stessa chiave sono arrivate insieme; ripetendo si
  // ottiene la prenotazione creata dall'altra
  return error.status === 0 || error.status >= 500 || error.is(ErrorCodes.CONFLICT);
}
