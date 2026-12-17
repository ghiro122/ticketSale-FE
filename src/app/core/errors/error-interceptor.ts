import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_URL } from '../api/api-url';
import { AuthStore } from '../auth/auth-store';
import { ApiError } from './api-error';

/**
 * Converte gli errori HTTP in ApiError e gestisce in un solo punto il 401:
 * se una chiamata autenticata viene rifiutata (token scaduto o account disabilitato),
 * l'utente viene disconnesso e mandato al login, che poi lo riporta alla pagina corrente.
 * Gli altri errori restano ai componenti, che sanno come reagire (per esempio un 409 sui posti).
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) return throwError(() => error);

      const apiError = ApiError.from(error);
      const isAuthEndpoint = req.url.startsWith(`${API_URL}/auth/`);
      if (apiError.status === 401 && !isAuthEndpoint && authStore.isLoggedIn()) {
        authStore.logout({ redirectToLogin: true, returnUrl: router.url, reason: 'expired' });
      }
      return throwError(() => apiError);
    }),
  );
};
