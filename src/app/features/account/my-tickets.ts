import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, forkJoin, interval, switchMap } from 'rxjs';
import { BookingApi } from '../../core/api/booking-api';
import { FeedbackResponse, TicketResponse } from '../../core/api/models';
import { ApiError } from '../../core/errors/api-error';
import { ErrorCodes } from '../../core/errors/error-codes';
import { Notifier } from '../../core/ui/notifier';
import { LOADING, LoadState, toLoadState } from '../../core/util/load-state';
import { ServerClock } from '../../core/util/server-clock';
import { DateTimePipe } from '../../shared/pipes/date-time';
import { PluralKeyPipe } from '../../shared/pipes/plural-key';
import { ConfirmDialog, ConfirmDialogData } from '../../shared/ui/confirm-dialog';
import { EmptyState } from '../../shared/ui/empty-state';
import { LoadError } from '../../shared/ui/load-error';
import { Loading } from '../../shared/ui/loading';
import { RatingStars } from '../../shared/ui/rating-stars';
import { TicketCard } from '../../shared/ui/ticket-card';
import { ReviewDialog, ReviewDialogData, ReviewDialogResult } from './review-dialog';
import { compareSeats, seatCode } from '../purchase/seats';
import {
  canCancel,
  canReview,
  cancellationDeadline,
  groupByPerformance,
  groupTickets,
} from './tickets';

interface PageData {
  tickets: TicketResponse[];
  reviews: FeedbackResponse[];
}

const TABS = ['upcoming', 'past', 'cancelled'] as const;
type Tab = (typeof TABS)[number];

/**
 * "I miei biglietti": prossimi (con annullamento fino a 24 ore prima), passati (con la
 * recensione dello spettacolo) e annullati. La scheda attiva è nel parametro ?tab=,
 * così il link si può condividere e il tasto Indietro la ripristina.
 */
@Component({
  selector: 'app-my-tickets',
  imports: [
    RouterLink,
    MatTabsModule,
    MatButtonModule,
    MatIconModule,
    TranslocoPipe,
    DateTimePipe,
    PluralKeyPipe,
    Loading,
    LoadError,
    EmptyState,
    RatingStars,
    TicketCard,
  ],
  templateUrl: './my-tickets.html',
  styleUrl: './my-tickets.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyTickets {
  private readonly api = inject(BookingApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly router = inject(Router);
  private readonly clock = inject(ServerClock);

  /** Query param ?tab= */
  readonly tab = input<string>();

  private readonly reload = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reload).pipe(
      switchMap(() =>
        forkJoin({ tickets: this.api.listTickets(), reviews: this.api.listMyFeedback() }).pipe(
          toLoadState(),
        ),
      ),
    ),
    { initialValue: LOADING as LoadState<PageData> },
  );

  /** Copie locali, aggiornate dopo un annullamento o una recensione senza ricaricare. */
  private readonly tickets = linkedSignal(() => {
    const s = this.state();
    return s.status === 'ok' ? s.data.tickets : [];
  });
  private readonly reviews = linkedSignal(() => {
    const s = this.state();
    return new Map((s.status === 'ok' ? s.data.reviews : []).map((r) => [r.showId, r]));
  });

  /** Ora del server, aggiornata ogni minuto: un biglietto può diventare non annullabile. */
  protected readonly now = signal(this.clock.now());

  protected readonly groups = computed(() => groupTickets(this.tickets(), this.now()));
  /** Spettacoli visti: una voce per replica, con tutti i posti. */
  protected readonly pastShows = computed(() => groupByPerformance(this.groups().past));
  protected readonly selectedIndex = computed(() =>
    Math.max(0, TABS.indexOf(this.tab() as Tab)),
  );
  /** Biglietto su cui è in corso un'operazione (disattiva i pulsanti). */
  protected readonly busyId = signal<number | null>(null);

  constructor() {
    interval(60_000)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.now.set(this.clock.now()));
  }

  protected canCancel(ticket: TicketResponse): boolean {
    return canCancel(ticket, this.now());
  }

  protected deadline(ticket: TicketResponse): Date {
    return new Date(cancellationDeadline(ticket));
  }

  protected canReview(ticket: TicketResponse): boolean {
    return canReview(ticket, this.now(), new Set(this.reviews().keys()));
  }

  protected reviewOf(ticket: TicketResponse): FeedbackResponse | undefined {
    return this.reviews().get(ticket.showId);
  }

  protected seatList(tickets: TicketResponse[]): string {
    return [...tickets].sort(compareSeats).map(seatCode).join(', ');
  }

  protected selectTab(index: number): void {
    void this.router.navigate([], {
      queryParams: { tab: index === 0 ? null : TABS[index] },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  protected cancel(ticket: TicketResponse): void {
    const data: ConfirmDialogData = {
      title: 'myTickets.cancelTitle',
      message: 'myTickets.cancelMessage',
      confirm: 'myTickets.cancelConfirm',
      cancel: 'myTickets.keep',
      params: {
        show: ticket.showTitle,
        seat: `${ticket.row}${ticket.number}`,
      },
      danger: true,
    };
    this.dialog
      .open(ConfirmDialog, { data })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.busyId.set(ticket.id);
          return this.api.cancelTicket(ticket.id);
        }),
      )
      .subscribe({
        next: (updated) => {
          this.busyId.set(null);
          this.replace(updated);
          this.notifier.success('myTickets.cancelled');
        },
        error: (error: unknown) => {
          this.busyId.set(null);
          this.notifier.error(error);
          // Il biglietto potrebbe essere cambiato nel frattempo (annullato altrove o replica annullata)
          if (error instanceof ApiError && error.is(ErrorCodes.TICKET_ALREADY_CANCELLED)) this.retry();
        },
      });
  }

  protected review(ticket: TicketResponse): void {
    const data: ReviewDialogData = { showId: ticket.showId, showTitle: ticket.showTitle };
    this.dialog
      .open<ReviewDialog, ReviewDialogData, ReviewDialogResult>(ReviewDialog, {
        data,
        width: '560px',
        maxWidth: '95vw',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        if (result === 'already-reviewed') {
          this.notifier.info('errors.code.ALREADY_REVIEWED');
          this.retry();
          return;
        }
        this.reviews.update((map) => new Map(map).set(result.showId, result));
        this.notifier.success('reviews.published');
      });
  }

  private replace(updated: TicketResponse): void {
    this.tickets.update((list) => list.map((t) => (t.id === updated.id ? updated : t)));
  }
}
