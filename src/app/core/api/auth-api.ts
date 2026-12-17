import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from './api-url';
import { AuthResponse, LoginRequest, RegisterRequest, UserResponse } from './models';

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${API_URL}/auth/login`, request);
  }

  /** Crea sempre un utente con ruolo USER; non restituisce un token. */
  register(request: RegisterRequest): Observable<UserResponse> {
    return this.http.post<UserResponse>(`${API_URL}/auth/register`, request);
  }
}
