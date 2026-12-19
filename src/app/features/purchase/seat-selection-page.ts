import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Observable, combineLatest, map, of, switchMap } from 'rxjs';
import { CatalogueApi } from '../../core/api/catalogue-api';
import { PerformanceResponse, ShowResponse, TheatreResponse } from '../../core/api/models';
import { AuthStore } from '../../core/auth/auth-store';
import { ApiError } from '../../core/errors/api-error';
import { LOADING, LoadState, toLoadState } from '../../core/util/load-state';
import { DateTimePipe } from '../../shared/pipes/date-time';
import { MoneyPipe } from '../../shared/pipes/money';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/confirm-dialog';
import { LoadError } from '../../shared/ui/load-error';
import { Loading } from '../../shared/ui/loading';
import { CheckoutStore } from './checkout-store';
import { SeatMap } from './seat-map';
import { MAX_SEATS, seatCode } from './seats';

interface PageData {
  show: ShowResponse;
  performance: PerformanceResponse;
}

const ZOOM_LEVELS = [0.7, 0.85, 1, 1.2, 1.4];

/**
 * Scelta dei posti e acquisto per una replica.
 * La logica sta in CheckoutStore; qui c'è solo la presentazione e la navigazione.
 */
@Component({
  selector: 'app-seat-selection-page',
  imports: [
    RouterLink,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatProgressBarModule,
    MatProgressSpinnerModule,
    MatTooltipModule,
    TranslocoPipe,
    DateTimePipe,
    MoneyPipe,
    Loading,
    LoadError,
    SeatMap,
  ],
  providers: [CheckoutStore],
  templateUrl: './seat-selection-page.html',
  styleUrl: './seat-selection-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatSelectionPage {
  protected readonly store = inject(CheckoutStore);
  protected readonly auth = inject(AuthStore);
  private readonly catalogueApi = inject(CatalogueApi);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);

  /** Dal resolver della rotta padre. */
  readonly theatre = input.required<TheatreResponse>();
  /** Parametri di rotta. */
  readonly showId = input.required<string>();
  readonly performanceId = input.required<string>();
  /** Query param: posti da preselezionare (es. al ritorno dal login), "12,13,14". */
  readonly seats = input<string>();

  protected readonly maxSeats = MAX_SEATS;
  protected readonly seatCode = seatCode;
  private readonly reload = signal(0);
  private readonly zoomIndex = signal(2);
  protected readonly zoom = computed(() => ZOOM_LEVELS[this.zoomIndex()]);

  /** Spettacolo e replica: la replica deve essere tra quelle future dello spettacolo. */
  protected readonly state = toSignal(
    combineLatest([
      toObservable(computed(() => ({ showId: Number(this.showId()), performanceId: Number(this.performanceId()) }))),
      toObservable(this.reload),
    ]).pipe(
      switchMap(([ids]) => this.loadPage(ids.showId, ids.performanceId).pipe(toLoadState())),
    ),
    { initialValue: LOADING as LoadState<PageData> },
  );

  protected readonly isNotFound = computed(() => {
    const s = this.state();
    return s.status === 'error' && s.error instanceof ApiError && s.error.status === 404;
  });

  /** Conto alla rovescia nel formato mm:ss. */
  protected readonly countdown = computed(() => {
    const totalSeconds = Math.ceil(this.store.remainingMs() / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  });

  constructor() {
    const title = inject(Title);

    // Avvia il caricamento della mappa quando i dati della replica sono pronti
    effect(() => {
      const s = this.state();
      if (s.status !== 'ok') return;
      title.setTitle(`${s.data.show.title} · ${this.theatre().name}`);
      const initial = (untracked(this.seats) ?? '')
        .split(',')
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0);
      untracked(() => this.store.start(s.data.performance.id, s.data.performance.basePrice, initial));
    });

    // Acquisto completato: si passa alla pagina dei biglietti
    effect(() => {
      const booking = this.store.booking();
      if (booking) {
        void this.router.navigate(['/account/bookings', booking.id], {
          state: { booking, justPurchased: true },
        });
      }
    });

    // Uscendo dalla pagina con la navigazione dell'app i posti bloccati vengono liberati
    inject(DestroyRef).onDestroy(() => this.store.releaseOnLeave());
  }

  protected proceed(): void {
    if (!this.auth.isLoggedIn()) {
      // Si torna qui dopo il login con la stessa selezione
      const seatIds = [...this.store.selectedIds()].join(',');
      const returnUrl = this.router.createUrlTree([], { queryParams: { seats: seatIds } }).toString();
      void this.router.navigate(['/login'], { queryParams: { returnUrl } });
      return;
    }
    this.store.lockSelection();
  }

  protected zoomIn(): void {
    this.zoomIndex.update((i) => Math.min(i + 1, ZOOM_LEVELS.length - 1));
  }

  protected zoomOut(): void {
    this.zoomIndex.update((i) => Math.max(i - 1, 0));
  }

  protected canZoomIn(): boolean {
    return this.zoomIndex() < ZOOM_LEVELS.length - 1;
  }

  protected canZoomOut(): boolean {
    return this.zoomIndex() > 0;
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  /**
   * Usata dalla guard di uscita: con dei posti bloccati si chiede conferma,
   * perché uscendo verranno liberati.
   */
  canLeave(): Observable<boolean> | boolean {
    if (!this.store.isLocked()) return true;
    if (this.store.phase() === 'paying') return false;
    return this.dialog
      .open<ConfirmDialog, ConfirmDialogData, boolean>(ConfirmDialog, {
        data: {
          title: 'checkout.leave.title',
          message: 'checkout.leave.message',
          confirm: 'checkout.leave.confirm',
          cancel: 'checkout.leave.cancel',
          danger: true,
        },
      })
      .afterClosed()
      .pipe(map((confirmed) => confirmed === true));
  }

  private loadPage(showId: number, performanceId: number): Observable<PageData> {
    return this.catalogueApi.getShow(showId).pipe(
      switchMap((show) => {
        const performance = show.performances?.find((p) => p.id === performanceId);
        if (!performance || show.theatreId !== this.theatre().id) {
          throw new ApiError(404, 'NOT_FOUND', 'Performance not available');
        }
        return of({ show, performance });
      }),
    );
  }
}
