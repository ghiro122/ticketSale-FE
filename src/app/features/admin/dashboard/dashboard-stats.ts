import { DashboardResponse, PerformanceOccupancyResponse } from '../../../core/api/models';

export interface DashboardKpis {
  revenue: number;
  /** Biglietti venduti negli ultimi 30 giorni (esclusi quelli annullati). */
  ticketsLast30Days: number;
  upcomingPerformances: number;
  /** Media dei riempimenti delle prossime repliche, in percentuale; null se non ce ne sono. */
  averageOccupancy: number | null;
  /** Media dei voti pesata sul numero di recensioni di ogni spettacolo; null senza recensioni. */
  averageRating: number | null;
  ratingsCount: number;
}

export function upcomingOccupancy(
  dashboard: DashboardResponse,
  now: number,
): PerformanceOccupancyResponse[] {
  return dashboard.occupancy.filter((o) => Date.parse(o.startsAt) > now);
}

export function computeKpis(dashboard: DashboardResponse, now: number): DashboardKpis {
  const upcoming = upcomingOccupancy(dashboard, now);
  const ratingsCount = dashboard.showRatings.reduce((sum, r) => sum + r.ratingsCount, 0);
  const ratingSum = dashboard.showRatings.reduce((sum, r) => sum + r.averageRating * r.ratingsCount, 0);
  return {
    revenue: dashboard.revenue,
    ticketsLast30Days: dashboard.dailySales.reduce((sum, d) => sum + d.ticketsSold, 0),
    upcomingPerformances: upcoming.length,
    averageOccupancy: upcoming.length
      ? Math.round(upcoming.reduce((sum, o) => sum + o.occupancyPercent, 0) / upcoming.length)
      : null,
    averageRating: ratingsCount ? Math.round((ratingSum / ratingsCount) * 10) / 10 : null,
    ratingsCount,
  };
}
