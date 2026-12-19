import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { SeatResponse } from '../../core/api/models';
import { errorInterceptor } from '../../core/errors/error-interceptor';
import { CheckoutStore, POLL_INTERVAL_MS } from './checkout-store';

const PERFORMANCE_ID = 1;
const SEATS_URL = `/api/v1/performances/${PERFORMANCE_ID}/seats`;
const LOCKS_URL = `/api/v1/performances/${PERFORMANCE_ID}/locks`;
const BOOKINGS_URL = `/api/v1/performances/${PERFORMANCE_ID}/bookings`;

function seat(seatId: number, status: SeatResponse['status'] = 'FREE', extra: Partial<SeatResponse> = {}): SeatResponse {
  return { seatId, row: 'A', number: seatId, accessible: false, status, lockedByMe: false, ...extra };
}

const freeSeats = (n: number) => Array.from({ length: n }, (_, i) => seat(i + 1));

describe('CheckoutStore', () => {
  let store: CheckoutStore;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    // jsdom considera la pagina non visibile: lo store sospenderebbe gli aggiornamenti
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { it: {} }, translocoConfig: { defaultLang: 'it' } })],
      providers: [
        CheckoutStore,
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    store = TestBed.inject(CheckoutStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  /** Avvia lo store e risponde al primo caricamento della mappa. */
  function startWith(seats: SeatResponse[], initial: number[] = []): void {
    store.start(PERFORMANCE_ID, 20, initial);
    vi.advanceTimersByTime(0);
    http.expectOne(SEATS_URL).flush(seats);
  }

  function lockSeats(ids: number[], minutes = 10): void {
    ids.forEach((id) => store.toggle(store.seats().find((s) => s.seatId === id)!));
    store.lockSelection();
    http.expectOne({ method: 'POST', url: LOCKS_URL }).flush({
      seats: ids.map((id) => seat(id, 'LOCKED', { lockedByMe: true })),
      lockedUntil: new Date(Date.now() + minutes * 60_000).toISOString(),
    });
    // Dopo il blocco la mappa viene ricaricata
    http.expectOne(SEATS_URL).flush(
      store.seats().map((s) => (ids.includes(s.seatId) ? { ...s, status: 'LOCKED', lockedByMe: true } : s)),
    );
  }

  function problem(req: TestRequest, status: number, code: string): void {
    req.flush({ status, code }, { status, statusText: 'Error' });
  }

  it('seleziona al massimo 6 posti e calcola il totale', () => {
    startWith(freeSeats(8));
    store.seats().forEach((s) => store.toggle(s));

    expect(store.selectedCount()).toBe(6);
    expect(store.total()).toBe(120);
    expect(store.notice()?.key).toBe('checkout.maxSeats');
  });

  it('non permette di selezionare posti venduti o bloccati da altri', () => {
    startWith([seat(1, 'SOLD'), seat(2, 'LOCKED'), seat(3)]);
    store.seats().forEach((s) => store.toggle(s));

    expect([...store.selectedIds()]).toEqual([3]);
  });

  it('ripristina la selezione passata (ritorno dal login) solo per i posti ancora liberi', () => {
    startWith([seat(1), seat(2, 'SOLD'), seat(3)], [1, 2, 3]);

    expect([...store.selectedIds()]).toEqual([1, 3]);
  });

  it('toglie dalla selezione un posto preso da un altro utente e lo segnala', () => {
    startWith(freeSeats(3));
    store.toggle(store.seats()[0]);
    store.toggle(store.seats()[1]);

    // Aggiornamento periodico: il posto 1 ora è bloccato da qualcun altro
    vi.advanceTimersByTime(POLL_INTERVAL_MS);
    http.expectOne(SEATS_URL).flush([seat(1, 'LOCKED'), seat(2), seat(3)]);

    expect([...store.selectedIds()]).toEqual([2]);
    expect(store.notice()).toEqual({ kind: 'warning', key: 'checkout.seatsTaken', params: { seats: 'A1' } });
  });

  it('blocca i posti e avvia il conto alla rovescia', () => {
    startWith(freeSeats(3));
    lockSeats([1, 2]);

    expect(store.phase()).toBe('locked');
    expect(store.remainingMs()).toBe(10 * 60_000);
    vi.advanceTimersByTime(60_000);
    expect(store.remainingMs()).toBe(9 * 60_000);
    // Gli aggiornamenti periodici della mappa partiti nel frattempo
    http.match(SEATS_URL).filter((req) => !req.cancelled).forEach((req) => req.flush(store.seats()));
  });

  it('su conflitto (409) torna alla selezione e ricarica la mappa', () => {
    startWith(freeSeats(3));
    store.toggle(store.seats()[0]);
    store.lockSelection();
    problem(http.expectOne({ method: 'POST', url: LOCKS_URL }), 409, 'SEAT_UNAVAILABLE');

    expect(store.phase()).toBe('selecting');
    expect(store.notice()?.key).toBe('checkout.lockConflict');
    http.expectOne(SEATS_URL).flush([seat(1, 'LOCKED'), seat(2), seat(3)]);
    expect(store.selectedCount()).toBe(0);
  });

  it('alla scadenza del blocco libera la selezione bloccata e avvisa', () => {
    startWith(freeSeats(3));
    lockSeats([1], 1);

    vi.advanceTimersByTime(61_000);
    expect(store.phase()).toBe('selecting');
    expect(store.notice()?.key).toBe('checkout.lockExpired');
    http.match(SEATS_URL).filter((req) => !req.cancelled).forEach((req) => req.flush(freeSeats(3)));
  });

  it('riprende un acquisto dopo il ricaricamento della pagina (posti lockedByMe)', () => {
    const until = new Date(Date.now() + 5 * 60_000).toISOString();
    startWith([seat(1, 'LOCKED', { lockedByMe: true, lockedUntil: until }), seat(2)]);

    expect(store.phase()).toBe('locked');
    expect([...store.selectedIds()]).toEqual([1]);
    expect(store.remainingMs()).toBe(5 * 60_000);
    expect(store.notice()?.key).toBe('checkout.resumed');
  });

  it('ripete il pagamento con la stessa Idempotency-Key se la risposta si perde', () => {
    startWith(freeSeats(3));
    lockSeats([1, 2]);
    store.pay();

    const first = http.expectOne({ method: 'POST', url: BOOKINGS_URL });
    const key = first.request.headers.get('Idempotency-Key');
    expect(key).toBeTruthy();
    // Errore di rete: l'esito è sconosciuto
    first.error(new ProgressEvent('error'), { status: 0 });

    vi.advanceTimersByTime(1000);
    const second = http.expectOne({ method: 'POST', url: BOOKINGS_URL });
    expect(second.request.headers.get('Idempotency-Key')).toBe(key);
    second.flush({ id: 7, status: 'PAID', totalAmount: 40, createdAt: new Date().toISOString(), tickets: [] });

    expect(store.phase()).toBe('completed');
    expect(store.booking()?.id).toBe(7);
  });

  it('dopo un pagamento rifiutato resta sui posti bloccati e usa una nuova chiave', () => {
    startWith(freeSeats(3));
    lockSeats([1]);

    store.pay();
    const first = http.expectOne({ method: 'POST', url: BOOKINGS_URL });
    const firstKey = first.request.headers.get('Idempotency-Key');
    problem(first, 422, 'PAYMENT_DECLINED');

    expect(store.phase()).toBe('locked');
    expect(store.notice()?.key).toBe('errors.code.PAYMENT_DECLINED');

    store.pay();
    const second = http.expectOne({ method: 'POST', url: BOOKINGS_URL });
    expect(second.request.headers.get('Idempotency-Key')).not.toBe(firstKey);
    second.flush({ id: 8, status: 'PAID', totalAmount: 20, createdAt: new Date().toISOString(), tickets: [] });
  });

  it('se il blocco è scaduto al momento del pagamento torna alla selezione', () => {
    startWith(freeSeats(3));
    lockSeats([1]);
    store.pay();
    problem(http.expectOne({ method: 'POST', url: BOOKINGS_URL }), 409, 'LOCK_EXPIRED');

    expect(store.phase()).toBe('selecting');
    expect(store.notice()?.key).toBe('checkout.lockExpiredOnPay');
    http.expectOne(SEATS_URL).flush(freeSeats(3));
  });

  it('"modifica selezione" libera i posti sul server', () => {
    startWith(freeSeats(3));
    lockSeats([1]);
    store.changeSelection();

    http.expectOne({ method: 'DELETE', url: LOCKS_URL }).flush(null);
    http.expectOne(SEATS_URL).flush(freeSeats(3));
    expect(store.phase()).toBe('selecting');
    expect([...store.selectedIds()]).toEqual([1]);
  });
});
