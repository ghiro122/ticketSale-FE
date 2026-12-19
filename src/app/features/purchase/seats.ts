import { SeatResponse } from '../../core/api/models';

/** Numero massimo di posti per richiesta, come nel backend. */
export const MAX_SEATS = 6;

/** Etichetta compatta di un posto, per esempio "C12". */
export function seatCode(seat: Pick<SeatResponse, 'row' | 'number'>): string {
  return `${seat.row}${seat.number}`;
}

/** Ordine delle file: A, B, ... Z, poi AA, AB... (prima le etichette più corte). */
export function compareRows(a: string, b: string): number {
  return a.length - b.length || a.localeCompare(b);
}

export function compareSeats(
  a: Pick<SeatResponse, 'row' | 'number'>,
  b: Pick<SeatResponse, 'row' | 'number'>,
): number {
  return compareRows(a.row, b.row) || a.number - b.number;
}

/** Un posto si può selezionare se è libero o se è già bloccato dall'utente stesso. */
export function isSelectable(seat: SeatResponse): boolean {
  return seat.status === 'FREE' || seat.lockedByMe;
}
