import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, forkJoin, switchMap } from 'rxjs';
import { AdminApi } from '../../../core/api/admin-api';
import { PerformanceResponse, ShowRequest, ShowResponse, TheatreResponse } from '../../../core/api/models';
import { Notifier } from '../../../core/ui/notifier';
import { LOADING, LoadState, toLoadState } from '../../../core/util/load-state';
import { ServerClock } from '../../../core/util/server-clock';
import { PluralKeyPipe } from '../../../shared/pipes/plural-key';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/ui/confirm-dialog';
import { EmptyState } from '../../../shared/ui/empty-state';
import { LoadError } from '../../../shared/ui/load-error';
import { Loading } from '../../../shared/ui/loading';
import { ShowImage } from '../../public/show-image';
import { ShowDialog, ShowDialogData } from './show-dialog';

interface PageData {
  shows: ShowResponse[];
  performances: PerformanceResponse[];
}

/** Spettacoli del teatro (anche quelli disattivati), con il numero di repliche in programma. */
@Component({
  selector: 'app-show-list',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    TranslocoPipe,
    PluralKeyPipe,
    Loading,
    LoadError,
    EmptyState,
    ShowImage,
  ],
  templateUrl: './show-list.html',
  styleUrl: './show-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShowList {
  private readonly api = inject(AdminApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly clock = inject(ServerClock);

  /** Dal resolver dell'area admin (ereditato dalla rotta padre). */
  readonly theatre = input.required<TheatreResponse>();

  private readonly reload = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reload).pipe(
      switchMap(() =>
        forkJoin({ shows: this.api.listShows(), performances: this.api.listPerformances() }).pipe(toLoadState()),
      ),
    ),
    { initialValue: LOADING as LoadState<PageData> },
  );

  /** Repliche in programma (future e non annullate) per spettacolo. */
  protected readonly upcomingByShow = computed(() => {
    const s = this.state();
    const counts = new Map<number, number>();
    if (s.status !== 'ok') return counts;
    const now = this.clock.now();
    for (const p of s.data.performances) {
      if (p.status === 'SCHEDULED' && Date.parse(p.startsAt) > now) {
        counts.set(p.showId, (counts.get(p.showId) ?? 0) + 1);
      }
    }
    return counts;
  });

  private readonly genres = computed(() => {
    const s = this.state();
    if (s.status !== 'ok') return [];
    return [...new Set(s.data.shows.map((show) => show.genre).filter((g): g is string => !!g))].sort();
  });

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  protected openDialog(show: ShowResponse | null = null): void {
    const data: ShowDialogData = { show, genres: this.genres() };
    this.dialog
      .open(ShowDialog, { data, width: '640px', maxWidth: '95vw', autoFocus: 'first-tabbable' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe((saved) => {
        this.notifier.success(show ? 'admin.shows.updated' : 'admin.shows.created', { title: saved.title });
        this.retry();
      });
  }

  protected deactivate(show: ShowResponse): void {
    const data: ConfirmDialogData = {
      title: 'admin.shows.deactivateTitle',
      message: 'admin.shows.deactivateMessage',
      confirm: 'admin.shows.deactivate',
      params: { title: show.title },
      danger: true,
    };
    this.dialog
      .open(ConfirmDialog, { data })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.deactivateShow(show.id)),
      )
      .subscribe({
        next: () => {
          this.notifier.success('admin.shows.deactivated', { title: show.title });
          this.retry();
        },
        error: (error: unknown) => this.notifier.error(error),
      });
  }

  /** Il backend non ha un endpoint dedicato: si riattiva con un PUT completo e active = true. */
  protected reactivate(show: ShowResponse): void {
    const request: ShowRequest = {
      title: show.title,
      description: show.description,
      genre: show.genre,
      imageUrl: show.imageUrl,
      durationMinutes: show.durationMinutes,
      active: true,
    };
    this.api.updateShow(show.id, request).subscribe({
      next: () => {
        this.notifier.success('admin.shows.reactivated', { title: show.title });
        this.retry();
      },
      error: (error: unknown) => this.notifier.error(error),
    });
  }
}
