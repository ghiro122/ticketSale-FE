import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from './api-url';
import {
  SeatResponse,
  ShowFeedbackResponse,
  ShowFilters,
  ShowResponse,
  TheatreResponse,
} from './models';

/** Endpoint pubblici: non richiedono il token. */
@Injectable({ providedIn: 'root' })
export class CatalogueApi {
  private readonly http = inject(HttpClient);

  listTheatres(): Observable<TheatreResponse[]> {
    return this.http.get<TheatreResponse[]>(`${API_URL}/theatres`);
  }

  getTheatre(slug: string): Observable<TheatreResponse> {
    return this.http.get<TheatreResponse>(`${API_URL}/theatres/${encodeURIComponent(slug)}`);
  }

  listShows(slug: string, filters: ShowFilters = {}): Observable<ShowResponse[]> {
    let params = new HttpParams();
    if (filters.genre) params = params.set('genre', filters.genre);
    if (filters.from) params = params.set('from', filters.from);
    if (filters.to) params = params.set('to', filters.to);
    return this.http.get<ShowResponse[]>(
      `${API_URL}/theatres/${encodeURIComponent(slug)}/shows`,
      { params },
    );
  }

  getShow(id: number): Observable<ShowResponse> {
    return this.http.get<ShowResponse>(`${API_URL}/shows/${id}`);
  }

  getShowFeedback(showId: number): Observable<ShowFeedbackResponse> {
    return this.http.get<ShowFeedbackResponse>(`${API_URL}/shows/${showId}/feedback`);
  }

  /** Se l'utente è autenticato, i suoi posti bloccati hanno lockedByMe = true. */
  getSeatMap(performanceId: number): Observable<SeatResponse[]> {
    return this.http.get<SeatResponse[]>(`${API_URL}/performances/${performanceId}/seats`);
  }
}
