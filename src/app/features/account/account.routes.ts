import { Routes } from '@angular/router';

// Area personale. La protezione con authGuard è sulla rotta padre.
export const ACCOUNT_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tickets' },
  {
    path: 'profile',
    loadComponent: () => import('./profile').then((m) => m.Profile),
    title: 'nav.profile',
  },
  {
    path: 'tickets',
    loadComponent: () => import('./my-tickets').then((m) => m.MyTickets),
    title: 'nav.myTickets',
  },
  {
    path: 'bookings',
    loadComponent: () => import('./my-bookings').then((m) => m.MyBookings),
    title: 'nav.myBookings',
  },
  {
    path: 'bookings/:bookingId',
    loadComponent: () => import('./booking-detail').then((m) => m.BookingDetail),
    title: 'nav.myBookings',
  },
];
