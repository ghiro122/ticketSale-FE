import { Routes } from '@angular/router';
import { AdminShell } from './admin-shell';
import { adminTheatreResolver } from './admin-theatre-resolver';

// Area dell'admin di teatro. La protezione per ruolo è sulla rotta padre (app.routes.ts).
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    component: AdminShell,
    resolve: { theatre: adminTheatreResolver },
    children: [
      {
        path: '',
        loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard),
        title: 'nav.dashboard',
      },
      {
        path: 'halls',
        loadComponent: () => import('./halls/hall-list').then((m) => m.HallList),
        title: 'nav.halls',
      },
      {
        path: 'halls/:hallId',
        loadComponent: () => import('./halls/hall-seats').then((m) => m.HallSeats),
        title: 'nav.halls',
      },
      {
        path: 'shows',
        loadComponent: () => import('./shows/show-list').then((m) => m.ShowList),
        title: 'nav.shows',
      },
      {
        path: 'performances',
        loadComponent: () => import('./performances/performance-list').then((m) => m.PerformanceList),
        title: 'nav.performances',
      },
    ],
  },
];
