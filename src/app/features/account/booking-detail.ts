import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { combineLatest, map, of, switchMap } from 'rxjs';
import { BookingApi } from '../../core/api/booking-api';
import { BookingResponse } from '../../core/api/models';
import { ApiError } from '../../core/errors/api-error';
import { LOADING, LoadState, toLoadState } from '../../core/util/load-state';
import { DateTimePipe } from '../../shared/pipes/date-time';
import { MoneyPipe } from '../../shared/pipes/money';
import { LoadError } from '../../shared/ui/load-error';
import { Loading } from '../../shared/ui/loading';
import { TicketCard } from '../../shared/ui/ticket-card';

/** Stato passato dalla pagina d'acquisto con router.navigate(..., { state }). */
interface NavigationState {
  booking?: BookingResponse;
  justPurchased?: boolean;
}

/**
 * Dettaglio di una prenotazione con i suoi biglietti. Dopo un acquisto la prenotazione arriva
 * già pronta dallo stato della navigazione; aprendo il link direttamente (o ricaricando) la si
 * cerca tra le prenotazioni dell'utente, perché il backend non ha un endpoint per la singola.
 */
@Component({
  selector: 'app-booking-detail',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslocoPipe,
    DateTimePipe,
    MoneyPipe,
    Loading,
    LoadError,
    TicketCard,
  ],
  templateUrl: './booking-detail.html',
  styleUrl: './booking-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingDetail {
  private readonly api = inject(BookingApi);

  /** Parametro di rotta. */
  readonly bookingId = input.required<string>();

  private readonly navigationState =
    (inject(Router).currentNavigation()?.extras.state as NavigationState | undefined) ?? {};
  protected readonly justPurchased = signal(!!this.navigationState.justPurchased);
  private readonly reload = signal(0);

  protected readonly state = toSignal(
    combineLatest([toObservable(computed(() => Number(this.bookingId()))), toObservable(this.reload)]).pipe(
      switchMap(([id, attempt]) => {
        const fromNavigation = this.navigationState.booking;
        if (fromNavigation?.id === id && attempt === 0) return of(fromNavigation).pipe(toLoadState());
        return this.api.listBookings().pipe(
          map((bookings) => {
            const booking = bookings.find((b) => b.id === id);
            if (!booking) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
            return booking;
          }),
          toLoadState(),
        );
      }),
    ),
    { initialValue: LOADING as LoadState<BookingResponse> },
  );

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  protected print(): void {
    window.print();
  }
}
