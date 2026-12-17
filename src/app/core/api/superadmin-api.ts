import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from './api-url';
import { RegisterRequest, TheatreRequest, TheatreResponse, UserResponse } from './models';

@Injectable({ providedIn: 'root' })
export class SuperAdminApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/superadmin/theatres`;

  listTheatres(): Observable<TheatreResponse[]> {
    return this.http.get<TheatreResponse[]>(this.url);
  }
  getTheatre(id: number): Observable<TheatreResponse> {
    return this.http.get<TheatreResponse>(`${this.url}/${id}`);
  }
  createTheatre(request: TheatreRequest): Observable<TheatreResponse> {
    return this.http.post<TheatreResponse>(this.url, request);
  }
  updateTheatre(id: number, request: TheatreRequest): Observable<TheatreResponse> {
    return this.http.put<TheatreResponse>(`${this.url}/${id}`, request);
  }
  /** Il backend disattiva il teatro, non lo cancella. */
  deactivateTheatre(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
  listAdmins(theatreId: number): Observable<UserResponse[]> {
    return this.http.get<UserResponse[]>(`${this.url}/${theatreId}/admins`);
  }
  createAdmin(theatreId: number, request: RegisterRequest): Observable<UserResponse> {
    return this.http.post<UserResponse>(`${this.url}/${theatreId}/admins`, request);
  }
}
