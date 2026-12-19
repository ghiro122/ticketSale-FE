import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../../core/i18n/language';
import { SeatResponse } from '../../core/api/models';
import { compareRows, isSelectable } from './seats';

type SeatState = 'free' | 'selected' | 'mine' | 'locked' | 'sold';

interface SeatCell {
  seat: SeatResponse;
  state: SeatState;
  gridRow: number;
  gridColumn: number;
  label: string;
}

/**
 * Mappa dei posti di una sala: una griglia con il palco in alto, le file (A, B, ...) dall'alto
 * verso il basso e i posti numerati da sinistra. Un posto mancante (disabilitato dall'admin)
 * lascia un vuoto, come un corridoio.
 *
 * Accessibilità: ogni posto è un pulsante con un'etichetta parlante ("Fila C, posto 12,
 * accessibile, libero") e aria-pressed se selezionato. Con la tastiera solo un posto alla volta
 * riceve il Tab; le frecce si muovono tra i posti, Invio o Spazio li selezionano.
 */
@Component({
  selector: 'app-seat-map',
  imports: [MatIconModule, TranslocoPipe],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatMap {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly transloco = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  private readonly injector = inject(Injector);

  readonly seats = input.required<SeatResponse[]>();
  readonly selectedIds = input<ReadonlySet<number>>(new Set());
  /** False durante il blocco/pagamento: la mappa resta visibile ma non modificabile. */
  readonly interactive = input(true);
  readonly seatToggle = output<SeatResponse>();

  /** Posto che riceve il Tab (roving tabindex). */
  private readonly focusedId = signal<number | null>(null);
  private centered = false;

  constructor() {
    // Su schermi stretti la sala è più larga della pagina: la prima volta la si mostra
    // centrata sul palco invece che dal bordo sinistro
    effect(() => {
      if (this.centered || this.seats().length === 0) return;
      this.centered = true;
      afterNextRender(
        () => {
          const scroller = (this.host.nativeElement as HTMLElement).querySelector('.scroller');
          if (scroller) scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
        },
        { injector: this.injector },
      );
    });
  }

  protected readonly rows = computed(() =>
    [...new Set(this.seats().map((s) => s.row))].sort(compareRows),
  );
  protected readonly maxNumber = computed(() =>
    this.seats().reduce((max, s) => Math.max(max, s.number), 0),
  );

  protected readonly cells = computed<SeatCell[]>(() => {
    const rowIndex = new Map(this.rows().map((row, i) => [row, i]));
    const selected = this.selectedIds();
    // Le etichette dipendono dalla lingua: leggere il signal rende il computed reattivo
    this.language.current();
    return this.seats().map((seat) => {
      const state = stateOf(seat, selected);
      return {
        seat,
        state,
        gridRow: rowIndex.get(seat.row)! + 1,
        // Colonna 1: etichetta della fila; i posti partono dalla colonna 2
        gridColumn: seat.number + 1,
        label: this.labelFor(seat, state),
      };
    });
  });

  protected readonly tabbableId = computed(() => {
    const focused = this.focusedId();
    const cells = this.cells();
    if (focused !== null && cells.some((c) => c.seat.seatId === focused)) return focused;
    return (cells.find((c) => c.state === 'selected') ?? cells.find((c) => c.state === 'free') ?? cells[0])
      ?.seat.seatId;
  });

  protected isDisabled(cell: SeatCell): boolean {
    return !this.interactive() || !isSelectable(cell.seat);
  }

  protected onClick(cell: SeatCell): void {
    this.focusedId.set(cell.seat.seatId);
    if (!this.isDisabled(cell)) this.seatToggle.emit(cell.seat);
  }

  protected onKeydown(event: KeyboardEvent, cell: SeatCell): void {
    const target = this.neighbour(cell, event.key);
    if (target === undefined) return;
    event.preventDefault();
    this.focusedId.set(target.seat.seatId);
    const button = (this.host.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      `[data-seat-id="${target.seat.seatId}"]`,
    );
    button?.focus();
  }

  /** Posto vicino nella direzione della freccia, saltando i vuoti. */
  private neighbour(cell: SeatCell, key: string): SeatCell | undefined {
    const cells = this.cells();
    const sameRow = (row: number) =>
      cells.filter((c) => c.gridRow === row).sort((a, b) => a.gridColumn - b.gridColumn);
    const closestIn = (row: number) =>
      sameRow(row).reduce<SeatCell | undefined>(
        (best, c) =>
          !best || Math.abs(c.gridColumn - cell.gridColumn) < Math.abs(best.gridColumn - cell.gridColumn)
            ? c
            : best,
        undefined,
      );
    const row = sameRow(cell.gridRow);
    const index = row.indexOf(cell);
    switch (key) {
      case 'ArrowRight':
        return row[index + 1];
      case 'ArrowLeft':
        return row[index - 1];
      case 'ArrowUp':
        return closestIn(cell.gridRow - 1);
      case 'ArrowDown':
        return closestIn(cell.gridRow + 1);
      case 'Home':
        return row[0];
      case 'End':
        return row[row.length - 1];
      default:
        return undefined;
    }
  }

  private labelFor(seat: SeatResponse, state: SeatState): string {
    const parts = [this.transloco.translate('seatMap.seatLabel', { row: seat.row, number: seat.number })];
    if (seat.accessible) parts.push(this.transloco.translate('seatMap.accessible'));
    parts.push(this.transloco.translate(`seatMap.state.${state}`));
    return parts.join(', ');
  }
}

function stateOf(seat: SeatResponse, selected: ReadonlySet<number>): SeatState {
  if (selected.has(seat.seatId)) return seat.lockedByMe ? 'mine' : 'selected';
  if (seat.status === 'SOLD') return 'sold';
  if (seat.status === 'LOCKED') return seat.lockedByMe ? 'mine' : 'locked';
  return 'free';
}
