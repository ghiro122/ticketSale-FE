import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { API_URL } from '../api/api-url';
import { ServerClock } from './server-clock';

/** Passa a ServerClock l'header Date delle risposte del backend. */
export const serverClockInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_URL)) return next(req);
  const clock = inject(ServerClock);
  return next(req).pipe(
    tap((event) => {
      if (event instanceof HttpResponse) clock.update(event.headers.get('Date'));
    }),
  );
};
