import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { AdminApi } from '../../core/api/admin-api';
import { TheatreResponse } from '../../core/api/models';
import { Notifier } from '../../core/ui/notifier';

/** Carica il teatro dell'admin (ricavato dal token) prima di entrare nell'area admin. */
export const adminTheatreResolver: ResolveFn<TheatreResponse> = () => {
  const router = inject(Router);
  const notifier = inject(Notifier);
  return inject(AdminApi)
    .getOwnTheatre()
    .pipe(
      catchError((error: unknown) => {
        notifier.error(error);
        return of(new RedirectCommand(router.parseUrl('/')));
      }),
    );
};
