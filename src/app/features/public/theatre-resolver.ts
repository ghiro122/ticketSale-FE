import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { CatalogueApi } from '../../core/api/catalogue-api';
import { TheatreResponse } from '../../core/api/models';
import { ApiError } from '../../core/errors/api-error';
import { Notifier } from '../../core/ui/notifier';

/**
 * Carica il teatro dallo slug prima di attivare la rotta: tutte le pagine del teatro
 * (catalogo, spettacolo, posti) lo ricevono già pronto come input "theatre".
 * Teatro inesistente o disattivato: pagina 404. Altri errori: torna all'elenco dei teatri.
 */
export const theatreResolver: ResolveFn<TheatreResponse> = (route) => {
  const router = inject(Router);
  const notifier = inject(Notifier);
  return inject(CatalogueApi)
    .getTheatre(route.paramMap.get('slug') ?? '')
    .pipe(
      catchError((error: unknown) => {
        if (error instanceof ApiError && error.status === 404) {
          return of(new RedirectCommand(router.parseUrl('/404'), { skipLocationChange: true }));
        }
        notifier.error(error);
        return of(new RedirectCommand(router.parseUrl('/')));
      }),
    );
};
