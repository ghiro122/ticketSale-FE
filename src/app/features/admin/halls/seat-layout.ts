import { HallSeatResponse } from '../../../core/api/models';
import { compareRows } from '../../purchase/seats';

export interface SeatSummary {
  total: number;
  rows: number;
  /** Numero massimo di posti in una fila (larghezza della griglia). */
  seatsPerRow: number;
  enabled: number;
  accessible: number;
}

export function summarizeSeats(seats: readonly HallSeatResponse[]): SeatSummary {
  return {
    total: seats.length,
    rows: new Set(seats.map((s) => s.row)).size,
    seatsPerRow: seats.reduce((max, s) => Math.max(max, s.number), 0),
    enabled: seats.filter((s) => s.enabled).length,
    accessible: seats.filter((s) => s.enabled && s.accessible).length,
  };
}

export interface SeatRow<T> {
  row: string;
  seats: T[];
}

/** Raggruppa i posti per fila (A, B, …) ordinati per numero: è la struttura della griglia. */
export function seatRows<T extends { row: string; number: number }>(seats: readonly T[]): SeatRow<T>[] {
  const byRow = new Map<string, T[]>();
  for (const seat of seats) {
    const list = byRow.get(seat.row) ?? [];
    list.push(seat);
    byRow.set(seat.row, list);
  }
  return [...byRow.entries()]
    .sort(([a], [b]) => compareRows(a, b))
    .map(([row, list]) => ({ row, seats: list.sort((a, b) => a.number - b.number) }));
}

/** Etichette delle file generate dal backend: A, B, C… (al massimo 26). */
export function rowLabels(count: number): string[] {
  return Array.from({ length: count }, (_, i) => String.fromCharCode(65 + i));
}
