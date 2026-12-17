import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from './api-url';
import { ChangePasswordRequest, UpdateProfileRequest, UserResponse } from './models';

@Injectable({ providedIn: 'root' })
export class AccountApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_URL}/me`;

  getProfile(): Observable<UserResponse> {
    return this.http.get<UserResponse>(this.url);
  }

  updateProfile(request: UpdateProfileRequest): Observable<UserResponse> {
    return this.http.put<UserResponse>(this.url, request);
  }

  changePassword(request: ChangePasswordRequest): Observable<void> {
    return this.http.put<void>(`${this.url}/password`, request);
  }

  deleteAccount(): Observable<void> {
    return this.http.delete<void>(this.url);
  }
}
