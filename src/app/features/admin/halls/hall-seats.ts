import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { combineLatest, filter, forkJoin, map, startWith, switchMap } from 'rxjs';
import { AdminApi } from '../../../core/api/admin-api';
import { HallResponse, HallSeatResponse, UpdateSeatsRequest } from '../../../core/api/models';
import { Notifier } from '../../../core/ui/notifier';
import { LOADING, LoadState, toLoadState } from '../../../core/util/load-state';
import { FieldError } from '../../../shared/forms/field-error';
import { PluralKeyPipe } from '../../../shared/pipes/plural-key';
import { ConfirmDialog, ConfirmDialogData } from '../../../shared/ui/confirm-dialog';
import { LoadError } from '../../../shared/ui/load-error';
import { Loading } from '../../../shared/ui/loading';
import { rowLabels, seatRows, summarizeSeats } from './seat-layout';

interface PageData {
  hall: HallResponse;
  seats: HallSeatResponse[];
}

/** Modifiche applicabili ai posti selezionati, nell'ordine dei pulsanti. */
export const SEAT_ACTIONS = {
  markAccessible: { accessible: true },
  unmarkAccessible: { accessible: false },
  disable: { enabled: false },
  enable: { enabled: true },
} as const satisfies Record<string, Omit<UpdateSeatsRequest, 'seatIds'>>;
export type SeatAction = keyof typeof SEAT_ACTIONS;

const MAX_ROWS = 26;
const MAX_SEATS_PER_ROW = 100;

/**
 * Posti di una sala.
 * - Sala senza posti: si scelgono file e posti per fila con un'anteprima e si generano.
 *   La generazione si fa una volta sola (il backend non permette di rigenerare).
 * - Sala con posti: griglia in cui selezionare posti (clic, trascinamento o intera fila)
 *   e segnarli come accessibili o disabilitarli, per esempio per un pilastro o una regia.
 */
@Component({
  selector: 'app-hall-seats',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    TranslocoPipe,
    PluralKeyPipe,
    FieldError,
    Loading,
    LoadError,
  ],
  templateUrl: './hall-seats.html',
  styleUrl: './hall-seats.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HallSeats {
  private readonly api = inject(AdminApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);

  /** Parametro di rotta. */
  readonly hallId = input.required<string>();

  private readonly reload = signal(0);
  protected readonly state = toSignal(
    combineLatest([toObservable(this.hallId), toObservable(this.reload)]).pipe(
      switchMap(([id]) =>
        forkJoin({ hall: this.api.getHall(+id), seats: this.api.listHallSeats(+id) }).pipe(toLoadState()),
      ),
    ),
    { initialValue: LOADING as LoadState<PageData> },
  );

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  /** Copia locale dei posti, aggiornata con le risposte del backend senza ricaricare. */
  protected readonly seats = linkedSignal(() => {
    const s = this.state();
    return s.status === 'ok' ? s.data.seats : [];
  });
  protected readonly rows = computed(() => seatRows(this.seats()));
  protected readonly summary = computed(() => summarizeSeats(this.seats()));
  protected readonly columns = computed(() => this.summary().seatsPerRow);

  // ---------- Generazione ----------

  protected readonly generateForm = inject(NonNullableFormBuilder).group({
    rows: [10, [Validators.required, Validators.min(1), Validators.max(MAX_ROWS)]],
    seatsPerRow: [12, [Validators.required, Validators.min(1), Validators.max(MAX_SEATS_PER_ROW)]],
  });
  private readonly generateValue = toSignal(
    this.generateForm.valueChanges.pipe(
      startWith(this.generateForm.getRawValue()),
      map(() => (this.generateForm.valid ? this.generateForm.getRawValue() : null)),
    ),
  );
  /** Anteprima della griglia che verrà generata. */
  protected readonly preview = computed(() => {
    const value = this.generateValue();
    if (!value) return null;
    return {
      rows: rowLabels(value.rows),
      numbers: Array.from({ length: value.seatsPerRow }, (_, i) => i + 1),
      total: value.rows * value.seatsPerRow,
    };
  });
  protected readonly generating = signal(false);

  protected generate(hall: HallResponse): void {
    const preview = this.preview();
    if (!preview) {
      this.generateForm.markAllAsTouched();
      return;
    }
    const data: ConfirmDialogData = {
      title: 'admin.seats.generateConfirmTitle',
      message: 'admin.seats.generateConfirmMessage',
      confirm: 'admin.seats.generateConfirm',
      params: { total: preview.total, rows: preview.rows.length, hall: hall.name },
    };
    this.dialog
      .open(ConfirmDialog, { data })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.generating.set(true);
          return this.api.generateSeats(hall.id, this.generateForm.getRawValue());
        }),
      )
      .subscribe({
        next: (seats) => {
          this.generating.set(false);
          this.seats.set(seats);
          this.notifier.success('admin.seats.generated', { total: seats.length });
        },
        error: (error: unknown) => {
          this.generating.set(false);
          this.notifier.error(error);
        },
      });
  }

  // ---------- Selezione e modifica ----------

  protected readonly selected = signal<ReadonlySet<number>>(new Set());
  protected readonly selectedSeats = computed(() => this.seats().filter((s) => this.selected().has(s.id)));
  protected readonly saving = signal(false);

  /** Trascinamento col mouse: true = aggiunge alla selezione, false = toglie. */
  private dragMode: boolean | null = null;

  protected isSelected(seat: HallSeatResponse): boolean {
    return this.selected().has(seat.id);
  }

  protected toggle(seat: HallSeatResponse): void {
    this.setSelected([seat.id], !this.isSelected(seat));
  }

  /** Clic sull'etichetta della fila: seleziona la fila intera, o la deseleziona se lo era già. */
  protected toggleRow(seats: HallSeatResponse[]): void {
    const allSelected = seats.every((s) => this.isSelected(s));
    this.setSelected(
      seats.map((s) => s.id),
      !allSelected,
    );
  }

  protected selectAll(): void {
    this.selected.set(new Set(this.seats().map((s) => s.id)));
  }

  protected clearSelection(): void {
    this.selected.set(new Set());
  }

  protected onPointerDown(event: PointerEvent, seat: HallSeatResponse): void {
    // Solo col mouse: su touch il trascinamento deve restare lo scorrimento della pagina
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    event.preventDefault();
    this.dragMode = !this.isSelected(seat);
    this.setSelected([seat.id], this.dragMode);
  }

  protected onPointerEnter(seat: HallSeatResponse): void {
    if (this.dragMode !== null) this.setSelected([seat.id], this.dragMode);
  }

  protected endDrag(): void {
    this.dragMode = null;
  }

  /** Il clic da tastiera (Invio/Spazio) arriva come click con detail 0; col mouse agisce pointerdown. */
  protected onClick(event: MouseEvent, seat: HallSeatResponse): void {
    if (event.detail === 0 || (event as PointerEvent).pointerType !== 'mouse') this.toggle(seat);
  }

  private setSelected(ids: number[], value: boolean): void {
    this.selected.update((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (value) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  protected apply(hall: HallResponse, action: SeatAction): void {
    const seatIds = [...this.selected()];
    if (seatIds.length === 0) return;
    this.saving.set(true);
    this.api.updateSeats(hall.id, { seatIds, ...SEAT_ACTIONS[action] }).subscribe({
      next: (updated) => {
        this.saving.set(false);
        const byId = new Map(updated.map((s) => [s.id, s]));
        this.seats.update((list) => list.map((s) => byId.get(s.id) ?? s));
        this.clearSelection();
        this.notifier.success(`admin.seats.done.${action}`, { count: updated.length });
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifier.error(error);
      },
    });
  }

  protected seatLabel(seat: HallSeatResponse): string {
    return `${seat.row}${seat.number}`;
  }
}
