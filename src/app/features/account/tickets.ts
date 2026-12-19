import { TicketResponse } from '../../core/api/models';

/** Un biglietto si può annullare fino a 24 ore prima dell'inizio (regola del backend). */
export const CANCELLATION_DEADLINE_MS = 24 * 60 * 60 * 1000;

export interface TicketGroups {
  /** Validi e non ancora iniziati, dal più vicino. */
  upcoming: TicketResponse[];
  /** Validi e già iniziati, dal più recente. */
  past: TicketResponse[];
  /** Annullati (dall'utente o per replica annullata), dal più recente. */
  cancelled: TicketResponse[];
}

const startOf = (ticket: TicketResponse): number => Date.parse(ticket.startsAt);

/** Divide i biglietti nelle tre schede della pagina "I miei biglietti". */
export function groupTickets(tickets: readonly TicketResponse[], now: number): TicketGroups {
  const byDateAsc = (a: TicketResponse, b: TicketResponse) =>
    startOf(a) - startOf(b) || a.row.localeCompare(b.row) || a.number - b.number;
  const byDateDesc = (a: TicketResponse, b: TicketResponse) => byDateAsc(b, a);

  const valid = tickets.filter((t) => t.status === 'VALID');
  return {
    upcoming: valid.filter((t) => startOf(t) > now).sort(byDateAsc),
    past: valid.filter((t) => startOf(t) <= now).sort(byDateDesc),
    cancelled: tickets.filter((t) => t.status === 'CANCELLED').sort(byDateDesc),
  };
}

/** Istante oltre il quale il biglietto non è più annullabile. */
export function cancellationDeadline(ticket: TicketResponse): number {
  return startOf(ticket) - CANCELLATION_DEADLINE_MS;
}

export function canCancel(ticket: TicketResponse, now: number): boolean {
  return ticket.status === 'VALID' && now < cancellationDeadline(ticket);
}

/**
 * Si può recensire uno spettacolo già visto (biglietto valido di una replica passata)
 * e non ancora recensito: il backend ammette una sola recensione per spettacolo.
 */
export function canReview(
  ticket: TicketResponse,
  now: number,
  reviewedShowIds: ReadonlySet<number>,
): boolean {
  return ticket.status === 'VALID' && startOf(ticket) <= now && !reviewedShowIds.has(ticket.showId);
}


/**
 * Raggruppa i biglietti per replica conservando l'ordine della prima occorrenza:
 * chi ha visto uno spettacolo con 3 posti vede una sola voce con i 3 posti.
 */
export function groupByPerformance(tickets: readonly TicketResponse[]): TicketResponse[][] {
  const groups = new Map<number, TicketResponse[]>();
  for (const ticket of tickets) {
    const group = groups.get(ticket.performanceId);
    if (group) group.push(ticket);
    else groups.set(ticket.performanceId, [ticket]);
  }
  return [...groups.values()];
}
