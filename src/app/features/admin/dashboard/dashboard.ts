import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { AdminApi } from '../../../core/api/admin-api';
import { DashboardResponse, TheatreResponse } from '../../../core/api/models';
import { themeColors } from '../../../core/theme/theme';
import { LOADING, LoadState, toLoadState } from '../../../core/util/load-state';
import { ServerClock } from '../../../core/util/server-clock';
import { DateTimePipe } from '../../../shared/pipes/date-time';
import { MoneyPipe } from '../../../shared/pipes/money';
import { PluralKeyPipe } from '../../../shared/pipes/plural-key';
import { EmptyState } from '../../../shared/ui/empty-state';
import { LoadError } from '../../../shared/ui/load-error';
import { Loading } from '../../../shared/ui/loading';
import { RatingStars } from '../../../shared/ui/rating-stars';
import { computeKpis, upcomingOccupancy } from './dashboard-stats';
import { SalesChart } from './sales-chart';

const DEFAULT_COLOR = '#6750a4';

/**
 * Dashboard dell'admin: incasso, vendite degli ultimi 30 giorni, riempimento delle prossime
 * repliche e voti medi degli spettacoli. Un solo endpoint (GET /admin/dashboard) fornisce tutto.
 */
@Component({
  selector: 'app-dashboard',
  imports: [
    RouterLink,
    DecimalPipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatIconModule,
    MatProgressBarModule,
    TranslocoPipe,
    DateTimePipe,
    MoneyPipe,
    PluralKeyPipe,
    Loading,
    LoadError,
    EmptyState,
    RatingStars,
    SalesChart,
  ],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dashboard {
  private readonly api = inject(AdminApi);
  private readonly clock = inject(ServerClock);

  /** Dal resolver dell'area admin. */
  readonly theatre = input.required<TheatreResponse>();

  private readonly reload = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reload).pipe(switchMap(() => this.api.getDashboard().pipe(toLoadState()))),
    { initialValue: LOADING as LoadState<DashboardResponse> },
  );

  private readonly now = signal(this.clock.now());
  protected readonly kpis = computed(() => {
    const s = this.state();
    return s.status === 'ok' ? computeKpis(s.data, this.now()) : null;
  });
  protected readonly upcoming = computed(() => {
    const s = this.state();
    return s.status === 'ok' ? upcomingOccupancy(s.data, this.now()) : [];
  });
  /** Colore delle barre: quello del teatro, scurito se troppo chiaro (come il tema). */
  protected readonly chartColor = computed(() => {
    return themeColors(this.theatre().primaryColor ?? DEFAULT_COLOR).primary;
  });
  protected readonly salesView = signal<'chart' | 'table'>('chart');

  protected retry(): void {
    this.now.set(this.clock.now());
    this.reload.update((n) => n + 1);
  }
}
