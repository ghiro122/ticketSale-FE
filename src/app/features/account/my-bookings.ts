import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { map, switchMap } from 'rxjs';
import { BookingApi } from '../../core/api/booking-api';
import { BookingResponse, BookingStatus } from '../../core/api/models';
import { LOADING, LoadState, toLoadState } from '../../core/util/load-state';
import { DateTimePipe } from '../../shared/pipes/date-time';
import { MoneyPipe } from '../../shared/pipes/money';
import { PluralKeyPipe } from '../../shared/pipes/plural-key';
import { EmptyState } from '../../shared/ui/empty-state';
import { LoadError } from '../../shared/ui/load-error';
import { Loading } from '../../shared/ui/loading';
import { compareSeats, seatCode } from '../purchase/seats';

/** Riga dell'elenco: i dati della prenotazione più quelli dello spettacolo, presi dai biglietti. */
interface BookingRow {
  booking: BookingResponse;
  showTitle: string;
  theatreName: string;
  startsAt: string;
  seats: string;
  validCount: number;
  status: BookingStatus;
}

export function toBookingRow(booking: BookingResponse): BookingRow {
  const first = booking.tickets[0];
  return {
    booking,
    showTitle: first?.showTitle ?? '',
    theatreName: first?.theatreName ?? '',
    startsAt: first?.startsAt ?? booking.createdAt,
    seats: [...booking.tickets]
      .sort((a, b) => compareSeats(a, b))
      .map((t) => seatCode(t))
      .join(', '),
    validCount: booking.tickets.filter((t) => t.status === 'VALID').length,
    status: booking.status,
  };
}

/** Elenco delle prenotazioni dell'utente, dalla più recente, con il link al dettaglio. */
@Component({
  selector: 'app-my-bookings',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    TranslocoPipe,
    DateTimePipe,
    MoneyPipe,
    PluralKeyPipe,
    Loading,
    LoadError,
    EmptyState,
  ],
  templateUrl: './my-bookings.html',
  styleUrl: './my-bookings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyBookings {
  private readonly api = inject(BookingApi);
  private readonly reload = signal(0);

  protected readonly state = toSignal(
    toObservable(this.reload).pipe(
      switchMap(() =>
        this.api.listBookings().pipe(
          map((bookings) =>
            [...bookings]
              .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
              .map(toBookingRow),
          ),
          toLoadState(),
        ),
      ),
    ),
    { initialValue: LOADING as LoadState<BookingRow[]> },
  );

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }
}
