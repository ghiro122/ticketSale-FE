import { Routes } from '@angular/router';

// Area del super admin. La protezione per ruolo è sulla rotta padre (app.routes.ts).
export const SUPERADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./theatre-list').then((m) => m.TheatreAdminList),
    title: 'nav.manageTheatres',
  },
  {
    path: 'theatres/new',
    loadComponent: () => import('./theatre-editor').then((m) => m.TheatreEditor),
    title: 'superadmin.newTheatre',
  },
  {
    path: 'theatres/:theatreId',
    loadComponent: () => import('./theatre-editor').then((m) => m.TheatreEditor),
    title: 'nav.manageTheatres',
  },
];
