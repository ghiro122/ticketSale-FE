import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Observable, filter, forkJoin, map, switchMap } from 'rxjs';
import { AdminApi } from '../../../core/api/admin-api';
import {
  HallResponse,
  PerformanceOccupancyResponse,
  PerformanceResponse,
  ShowResponse,
  TheatreResponse,
} from '../../../core/api/models';
import { Notifier } from '../../../core/ui/notifier';
import { LOADING, LoadState, toLoadState } from '../../../core/util/load-state';
import { ServerClock } from '../../../core/util/server-clock';
import { DateTimePipe } from '../../../shared/pipes/date-time';
import { MoneyPipe } from '../../../shared/pipes/money';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/ui/confirm-dialog';
import { EmptyState } from '../../../shared/ui/empty-state';
import { LoadError } from '../../../shared/ui/load-error';
import { Loading } from '../../../shared/ui/loading';
import { PerformanceDialog, PerformanceDialogData } from './performance-dialog';

interface PageData {
  performances: PerformanceResponse[];
  shows: ShowResponse[];
  halls: HallResponse[];
  occupancy: Map<number, PerformanceOccupancyResponse>;
}

export type Period = 'upcoming' | 'past' | 'all';

/** Stato della replica per l'admin: in programma, conclusa o annullata. */
export function performanceState(p: PerformanceResponse, now: number): 'scheduled' | 'past' | 'cancelled' {
  if (p.status === 'CANCELLED') return 'cancelled';
  return Date.parse(p.startsAt) > now ? 'scheduled' : 'past';
}

/** Filtra e ordina le repliche: le prossime dalla più vicina, le passate dalla più recente. */
export function filterPerformances(
  performances: readonly PerformanceResponse[],
  options: { period: Period; showId: number | null; now: number },
): PerformanceResponse[] {
  const { period, showId, now } = options;
  const time = (p: PerformanceResponse) => Date.parse(p.startsAt);
  return performances
    .filter((p) => showId === null || p.showId === showId)
    .filter((p) => period === 'all' || (period === 'upcoming' ? time(p) > now : time(p) <= now))
    .sort((a, b) => (period === 'upcoming' ? time(a) - time(b) : time(b) - time(a)));
}

/**
 * Repliche del teatro, con i posti venduti (dai dati della dashboard).
 * Filtri nei query param: ?period=past&show=3. Con ?new=1 si apre subito la creazione
 * (link "Aggiungi replica" dalla pagina degli spettacoli).
 */
@Component({
  selector: 'app-performance-list',
  imports: [
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatSelectModule,
    MatIconModule,
    MatMenuModule,
    MatProgressBarModule,
    TranslocoPipe,
    DateTimePipe,
    MoneyPipe,
    Loading,
    LoadError,
    EmptyState,
  ],
  templateUrl: './performance-list.html',
  styleUrl: './performance-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PerformanceList {
  private readonly api = inject(AdminApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly router = inject(Router);
  private readonly clock = inject(ServerClock);

  /** Dal resolver dell'area admin. */
  readonly theatre = input.required<TheatreResponse>();
  /** Query param. */
  readonly period = input<string>();
  readonly show = input<string>();
  readonly new = input<string>();

  protected readonly periodValue = computed<Period>(() =>
    this.period() === 'past' || this.period() === 'all' ? (this.period() as Period) : 'upcoming',
  );
  protected readonly showFilter = computed(() => (this.show() ? Number(this.show()) : null));

  private readonly reload = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reload).pipe(
      switchMap(() =>
        forkJoin({
          performances: this.api.listPerformances(),
          shows: this.api.listShows(),
          halls: this.api.listHalls(),
          // La dashboard ha già posti totali e venduti per ogni replica in programma
          occupancy: this.api
            .getDashboard()
            .pipe(map((d) => new Map(d.occupancy.map((o) => [o.performanceId, o])))),
        }).pipe(toLoadState()),
      ),
    ),
    { initialValue: LOADING as LoadState<PageData> },
  );

  protected readonly now = signal(this.clock.now());
  protected readonly visible = computed(() => {
    const s = this.state();
    if (s.status !== 'ok') return [];
    return filterPerformances(s.data.performances, {
      period: this.periodValue(),
      showId: this.showFilter(),
      now: this.now(),
    });
  });

  constructor() {
    // ?new=1: apre la creazione appena i dati sono pronti, poi toglie il parametro
    effect(() => {
      const s = this.state();
      if (s.status === 'ok' && this.new()) {
        untracked(() => {
          void this.router.navigate([], {
            queryParams: { new: null },
            queryParamsHandling: 'merge',
            replaceUrl: true,
          });
          this.openDialog(s.data, null, this.showFilter() ?? undefined);
        });
      }
    });
  }

  protected stateOf(p: PerformanceResponse) {
    return performanceState(p, this.now());
  }

  protected setFilter(params: { period?: Period; show?: number | null }): void {
    void this.router.navigate([], {
      queryParams: {
        ...(params.period !== undefined && { period: params.period === 'upcoming' ? null : params.period }),
        ...(params.show !== undefined && { show: params.show }),
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected retry(): void {
    this.now.set(this.clock.now());
    this.reload.update((n) => n + 1);
  }

  protected openDialog(data: PageData, performance: PerformanceResponse | null, showId?: number): void {
    const dialogData: PerformanceDialogData = {
      performance,
      shows: data.shows,
      halls: data.halls,
      showId,
      now: this.clock.now(),
    };
    this.dialog
      .open(PerformanceDialog, { data: dialogData, width: '520px', maxWidth: '95vw', autoFocus: 'first-tabbable' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe((saved) => {
        this.notifier.success(performance ? 'admin.performances.updated' : 'admin.performances.created', {
          title: saved.showTitle,
        });
        this.retry();
      });
  }

  protected cancel(p: PerformanceResponse, sold: number): void {
    const data: ConfirmDialogData = {
      title: 'admin.performances.cancelTitle',
      message:
        sold > 0
          ? `admin.performances.cancelMessageSold.${sold === 1 ? 'one' : 'other'}`
          : 'admin.performances.cancelMessage',
      confirm: 'admin.performances.cancelConfirm',
      cancel: 'common.back',
      params: { title: p.showTitle, sold },
      danger: true,
    };
    this.confirmThen(data, () => this.api.cancelPerformance(p.id), 'admin.performances.cancelled', p);
  }

  protected remove(p: PerformanceResponse): void {
    const data: ConfirmDialogData = {
      title: 'admin.performances.deleteTitle',
      message: 'admin.performances.deleteMessage',
      confirm: 'common.delete',
      params: { title: p.showTitle },
      danger: true,
    };
    this.confirmThen(data, () => this.api.deletePerformance(p.id), 'admin.performances.deleted', p);
  }

  private confirmThen(
    data: ConfirmDialogData,
    action: () => Observable<unknown>,
    successKey: string,
    p: PerformanceResponse,
  ): void {
    this.dialog
      .open(ConfirmDialog, { data })
      .afterClosed()
      .pipe(filter(Boolean), switchMap(action))
      .subscribe({
        next: () => {
          this.notifier.success(successKey, { title: p.showTitle });
          this.retry();
        },
        error: (error: unknown) => this.notifier.error(error),
      });
  }
}
