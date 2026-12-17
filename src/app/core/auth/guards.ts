import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Role } from '../api/models';
import { AuthStore } from './auth-store';

/** Richiede un utente autenticato; altrimenti manda al login ricordando la pagina richiesta. */
export const authGuard: CanActivateFn = (_route, state) => {
  const authStore = inject(AuthStore);
  if (authStore.isLoggedIn()) return true;
  return inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Richiede uno dei ruoli indicati. Chi è autenticato con un altro ruolo vede la pagina 403. */
export function roleGuard(...roles: Role[]): CanActivateFn {
  return (_route, state) => {
    const authStore = inject(AuthStore);
    const router = inject(Router);
    if (!authStore.isLoggedIn()) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }
    return authStore.hasRole(...roles) ? true : router.createUrlTree(['/forbidden']);
  };
}

/** Login e registrazione non servono a chi è già autenticato. */
export const guestGuard: CanActivateFn = () => {
  const authStore = inject(AuthStore);
  if (!authStore.isLoggedIn()) return true;
  return inject(Router).parseUrl(authStore.homeUrlFor(authStore.role()));
};
