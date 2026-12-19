import { PerformanceResponse } from '../../../core/api/models';
import { filterPerformances, performanceState } from './performance-list';

const NOW = Date.parse('2026-12-15T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function perf(id: number, offsetDays: number, extra: Partial<PerformanceResponse> = {}): PerformanceResponse {
  return {
    id,
    showId: 1,
    showTitle: 'Show',
    hallId: 1,
    hallName: 'Sala',
    startsAt: new Date(NOW + offsetDays * DAY).toISOString(),
    basePrice: 20,
    status: 'SCHEDULED',
    ...extra,
  };
}

describe('elenco repliche', () => {
  const list = [perf(1, 5), perf(2, -3), perf(3, 1, { showId: 2 }), perf(4, -1)];

  it('mostra le prossime dalla più vicina e le passate dalla più recente', () => {
    expect(filterPerformances(list, { period: 'upcoming', showId: null, now: NOW }).map((p) => p.id)).toEqual([3, 1]);
    expect(filterPerformances(list, { period: 'past', showId: null, now: NOW }).map((p) => p.id)).toEqual([4, 2]);
  });

  it('filtra per spettacolo', () => {
    expect(filterPerformances(list, { period: 'all', showId: 2, now: NOW }).map((p) => p.id)).toEqual([3]);
  });

  it('distingue repliche in programma, concluse e annullate', () => {
    expect(performanceState(perf(1, 1), NOW)).toBe('scheduled');
    expect(performanceState(perf(1, -1), NOW)).toBe('past');
    expect(performanceState(perf(1, 1, { status: 'CANCELLED' }), NOW)).toBe('cancelled');
  });
});
