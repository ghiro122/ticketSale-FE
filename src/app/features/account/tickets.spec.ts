import { TicketResponse } from '../../core/api/models';
import { canCancel, canReview, groupByPerformance, groupTickets } from './tickets';

const NOW = Date.parse('2026-12-15T12:00:00Z');
const HOUR = 60 * 60 * 1000;

function ticket(id: number, startsAt: number, extra: Partial<TicketResponse> = {}): TicketResponse {
  return {
    id,
    code: `code-${id}`,
    bookingId: 1,
    performanceId: startsAt,
    showId: 1,
    theatreName: 'Teatro',
    theatreSlug: 'teatro',
    showTitle: 'Spettacolo',
    hallName: 'Sala',
    startsAt: new Date(startsAt).toISOString(),
    row: 'A',
    number: id,
    price: 10,
    status: 'VALID',
    ...extra,
  };
}

describe('tickets', () => {
  it('divide i biglietti in prossimi, passati e annullati con l’ordine giusto', () => {
    const groups = groupTickets(
      [
        ticket(1, NOW + 48 * HOUR),
        ticket(2, NOW + 2 * HOUR),
        ticket(3, NOW - 48 * HOUR),
        ticket(4, NOW - 2 * HOUR),
        ticket(5, NOW + 5 * HOUR, { status: 'CANCELLED' }),
      ],
      NOW,
    );
    expect(groups.upcoming.map((t) => t.id)).toEqual([2, 1]);
    expect(groups.past.map((t) => t.id)).toEqual([4, 3]);
    expect(groups.cancelled.map((t) => t.id)).toEqual([5]);
  });

  it('raggruppa i biglietti per replica conservando l’ordine', () => {
    const a = ticket(1, NOW - HOUR);
    const b = ticket(2, NOW - 2 * HOUR);
    const c = ticket(3, NOW - HOUR);
    expect(groupByPerformance([a, b, c]).map((g) => g.map((t) => t.id))).toEqual([[1, 3], [2]]);
  });

  it('consente l’annullamento solo fino a 24 ore prima', () => {
    expect(canCancel(ticket(1, NOW + 25 * HOUR), NOW)).toBe(true);
    expect(canCancel(ticket(1, NOW + 24 * HOUR), NOW)).toBe(false);
    expect(canCancel(ticket(1, NOW + 2 * HOUR), NOW)).toBe(false);
    expect(canCancel(ticket(1, NOW + 48 * HOUR, { status: 'CANCELLED' }), NOW)).toBe(false);
  });

  it('consente la recensione solo di spettacoli visti e non ancora recensiti', () => {
    const past = ticket(1, NOW - HOUR, { showId: 7 });
    expect(canReview(past, NOW, new Set())).toBe(true);
    expect(canReview(past, NOW, new Set([7]))).toBe(false);
    expect(canReview(ticket(2, NOW + HOUR), NOW, new Set())).toBe(false);
    expect(canReview({ ...past, status: 'CANCELLED' }, NOW, new Set())).toBe(false);
  });

});
