import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, forkJoin, map, of, switchMap } from 'rxjs';
import { AdminApi } from '../../../core/api/admin-api';
import { HallResponse } from '../../../core/api/models';
import { Notifier } from '../../../core/ui/notifier';
import { LOADING, LoadState, toLoadState } from '../../../core/util/load-state';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/ui/confirm-dialog';
import { EmptyState } from '../../../shared/ui/empty-state';
import { LoadError } from '../../../shared/ui/load-error';
import { Loading } from '../../../shared/ui/loading';
import { HallDialog } from './hall-dialog';
import { SeatSummary, summarizeSeats } from './seat-layout';

interface HallRow {
  hall: HallResponse;
  summary: SeatSummary;
}

/** Sale del teatro con il riepilogo dei posti; da qui si crea, rinomina, elimina e si aprono i posti. */
@Component({
  selector: 'app-hall-list',
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    TranslocoPipe,
    Loading,
    LoadError,
    EmptyState,
  ],
  templateUrl: './hall-list.html',
  styleUrl: './hall-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HallList {
  private readonly api = inject(AdminApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);

  private readonly reload = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reload).pipe(
      switchMap(() =>
        this.api.listHalls().pipe(
          // Il riepilogo dei posti richiede una chiamata per sala: i teatri ne hanno poche
          switchMap((halls) =>
            halls.length === 0
              ? of([])
              : forkJoin(
                  halls.map((hall) =>
                    this.api.listHallSeats(hall.id).pipe(map((seats) => ({ hall, summary: summarizeSeats(seats) }))),
                  ),
                ),
          ),
          toLoadState(),
        ),
      ),
    ),
    { initialValue: LOADING as LoadState<HallRow[]> },
  );

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  protected openDialog(hall: HallResponse | null = null): void {
    this.dialog
      .open(HallDialog, { data: hall, width: '440px', maxWidth: '95vw' })
      .afterClosed()
      .pipe(filter(Boolean))
      .subscribe((saved) => {
        this.notifier.success(hall ? 'admin.halls.renamed' : 'admin.halls.created', { name: saved.name });
        this.retry();
      });
  }

  protected remove(hall: HallResponse): void {
    const data: ConfirmDialogData = {
      title: 'admin.halls.deleteTitle',
      message: 'admin.halls.deleteMessage',
      confirm: 'common.delete',
      params: { name: hall.name },
      danger: true,
    };
    this.dialog
      .open(ConfirmDialog, { data })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.deleteHall(hall.id)),
      )
      .subscribe({
        next: () => {
          this.notifier.success('admin.halls.deleted', { name: hall.name });
          this.retry();
        },
        error: (error: unknown) => this.notifier.error(error),
      });
  }
}
