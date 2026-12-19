import { DashboardResponse } from '../../../core/api/models';
import { computeKpis } from './dashboard-stats';

const NOW = Date.parse('2026-12-15T12:00:00Z');

const dashboard: DashboardResponse = {
  revenue: 1250.5,
  occupancy: [
    { performanceId: 1, showTitle: 'A', startsAt: '2026-12-10T19:00:00Z', totalSeats: 100, soldSeats: 90, occupancyPercent: 90 },
    { performanceId: 2, showTitle: 'A', startsAt: '2026-12-20T19:00:00Z', totalSeats: 100, soldSeats: 40, occupancyPercent: 40 },
    { performanceId: 3, showTitle: 'B', startsAt: '2026-12-21T19:00:00Z', totalSeats: 50, soldSeats: 10, occupancyPercent: 20 },
  ],
  dailySales: [
    { date: '2026-12-14', ticketsSold: 3 },
    { date: '2026-12-15', ticketsSold: 5 },
  ],
  showRatings: [
    { showId: 1, title: 'A', averageRating: 5, ratingsCount: 3 },
    { showId: 2, title: 'B', averageRating: 3, ratingsCount: 1 },
  ],
};

describe('computeKpis', () => {
  it('calcola gli indicatori considerando solo le repliche future', () => {
    expect(computeKpis(dashboard, NOW)).toEqual({
      revenue: 1250.5,
      ticketsLast30Days: 8,
      upcomingPerformances: 2,
      averageOccupancy: 30,
      averageRating: 4.5,
      ratingsCount: 4,
    });
  });

  it('restituisce null quando mancano repliche o recensioni', () => {
    const empty = computeKpis({ revenue: 0, occupancy: [], dailySales: [], showRatings: [] }, NOW);
    expect(empty.averageOccupancy).toBeNull();
    expect(empty.averageRating).toBeNull();
  });
});
