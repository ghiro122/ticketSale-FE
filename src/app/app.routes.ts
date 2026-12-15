import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/auth/guards';

// Ogni area è caricata in modo lazy: chi visita il catalogo non scarica il codice dell'area admin.
// Le guard di ruolo stanno sulla rotta padre, così valgono per tutte le pagine dell'area.
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
    title: 'titles.login',
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register').then((m) => m.Register),
    title: 'titles.register',
  },
  {
    path: 'account',
    canActivate: [authGuard],
    loadChildren: () => import('./features/account/account.routes').then((m) => m.ACCOUNT_ROUTES),
  },
  {
    path: 'admin',
    canActivate: [roleGuard('THEATRE_ADMIN')],
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: 'superadmin',
    canActivate: [roleGuard('SUPER_ADMIN')],
    loadChildren: () =>
      import('./features/superadmin/superadmin.routes').then((m) => m.SUPERADMIN_ROUTES),
  },
  {
    path: 'forbidden',
    loadComponent: () => import('./features/errors/status-page').then((m) => m.StatusPage),
    data: { kind: 'forbidden' },
  },
  {
    path: '',
    loadChildren: () => import('./features/public/public.routes').then((m) => m.PUBLIC_ROUTES),
  },
  {
    path: '**',
    loadComponent: () => import('./features/errors/status-page').then((m) => m.StatusPage),
    data: { kind: 'notFound' },
  },
];
