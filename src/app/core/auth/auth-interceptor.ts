import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { API_URL } from '../api/api-url';
import { AuthStore } from './auth-store';

/**
 * Aggiunge alle chiamate verso il backend il token JWT (se l'utente è autenticato) e la lingua
 * corrente: con Accept-Language il backend restituisce i messaggi di validazione già tradotti.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_URL)) return next(req);

  const token = inject(AuthStore).token();
  const lang = inject(TranslocoService).getActiveLang();
  const headers: Record<string, string> = { 'Accept-Language': lang };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  return next(req.clone({ setHeaders: headers }));
};
