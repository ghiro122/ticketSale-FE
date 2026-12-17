import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from './api-url';
import {
  DashboardResponse,
  GenerateSeatsRequest,
  HallRequest,
  HallResponse,
  HallSeatResponse,
  PerformanceRequest,
  PerformanceResponse,
  ShowRequest,
  ShowResponse,
  TheatreResponse,
  UpdateSeatsRequest,
} from './models';

/** Endpoint dell'admin di teatro: il backend ricava il teatro dal token. */
@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/admin`;

  getOwnTheatre(): Observable<TheatreResponse> {
    return this.http.get<TheatreResponse>(`${this.url}/theatre`);
  }

  getDashboard(): Observable<DashboardResponse> {
    return this.http.get<DashboardResponse>(`${this.url}/dashboard`);
  }

  // Sale
  listHalls(): Observable<HallResponse[]> {
    return this.http.get<HallResponse[]>(`${this.url}/halls`);
  }
  getHall(id: number): Observable<HallResponse> {
    return this.http.get<HallResponse>(`${this.url}/halls/${id}`);
  }
  createHall(request: HallRequest): Observable<HallResponse> {
    return this.http.post<HallResponse>(`${this.url}/halls`, request);
  }
  updateHall(id: number, request: HallRequest): Observable<HallResponse> {
    return this.http.put<HallResponse>(`${this.url}/halls/${id}`, request);
  }
  deleteHall(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/halls/${id}`);
  }
  listHallSeats(id: number): Observable<HallSeatResponse[]> {
    return this.http.get<HallSeatResponse[]>(`${this.url}/halls/${id}/seats`);
  }
  generateSeats(id: number, request: GenerateSeatsRequest): Observable<HallSeatResponse[]> {
    return this.http.post<HallSeatResponse[]>(`${this.url}/halls/${id}/seats/generate`, request);
  }
  updateSeats(id: number, request: UpdateSeatsRequest): Observable<HallSeatResponse[]> {
    return this.http.put<HallSeatResponse[]>(`${this.url}/halls/${id}/seats`, request);
  }

  // Spettacoli
  listShows(): Observable<ShowResponse[]> {
    return this.http.get<ShowResponse[]>(`${this.url}/shows`);
  }
  getShow(id: number): Observable<ShowResponse> {
    return this.http.get<ShowResponse>(`${this.url}/shows/${id}`);
  }
  createShow(request: ShowRequest): Observable<ShowResponse> {
    return this.http.post<ShowResponse>(`${this.url}/shows`, request);
  }
  updateShow(id: number, request: ShowRequest): Observable<ShowResponse> {
    return this.http.put<ShowResponse>(`${this.url}/shows/${id}`, request);
  }
  /** Il backend non cancella lo spettacolo: lo disattiva. */
  deactivateShow(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/shows/${id}`);
  }

  // Repliche
  listPerformances(): Observable<PerformanceResponse[]> {
    return this.http.get<PerformanceResponse[]>(`${this.url}/performances`);
  }
  getPerformance(id: number): Observable<PerformanceResponse> {
    return this.http.get<PerformanceResponse>(`${this.url}/performances/${id}`);
  }
  createPerformance(request: PerformanceRequest): Observable<PerformanceResponse> {
    return this.http.post<PerformanceResponse>(`${this.url}/performances`, request);
  }
  updatePerformance(id: number, request: PerformanceRequest): Observable<PerformanceResponse> {
    return this.http.put<PerformanceResponse>(`${this.url}/performances/${id}`, request);
  }
  deletePerformance(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/performances/${id}`);
  }
  /** Annulla la replica: i biglietti venduti vengono rimborsati. */
  cancelPerformance(id: number): Observable<PerformanceResponse> {
    return this.http.post<PerformanceResponse>(`${this.url}/performances/${id}/cancel`, {});
  }
}
