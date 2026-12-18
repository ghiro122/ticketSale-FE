import { Routes } from '@angular/router';
import { seatSelectionLeaveGuard } from '../purchase/leave-guard';
import { theatreResolver } from './theatre-resolver';

// Area pubblica: elenco teatri, pagina del teatro (con il suo tema), dettaglio spettacolo
// e scelta dei posti di una replica con l'acquisto.
export const PUBLIC_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./theatre-list').then((m) => m.TheatreList),
    title: 'nav.theatres',
  },
  {
    path: 't/:slug',
    loadComponent: () => import('./theatre-shell').then((m) => m.TheatreShell),
    resolve: { theatre: theatreResolver },
    children: [
      {
        path: '',
        loadComponent: () => import('./theatre-catalogue').then((m) => m.TheatreCatalogue),
      },
      {
        path: 'shows/:showId',
        loadComponent: () => import('./show-detail').then((m) => m.ShowDetail),
      },
      {
        path: 'shows/:showId/performances/:performanceId',
        loadComponent: () =>
          import('../purchase/seat-selection-page').then((m) => m.SeatSelectionPage),
        canDeactivate: [seatSelectionLeaveGuard],
      },
    ],
  },
];
