import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, switchMap, tap } from 'rxjs';
import { AuthApi } from '../api/auth-api';
import { AuthResponse, LoginRequest, RegisterRequest, Role, UserResponse } from '../api/models';

/** Sessione salvata nel browser: il token JWT, la sua scadenza e i dati dell'utente. */
export interface Session {
  token: string;
  expiresAt: string;
  user: UserResponse;
}

const STORAGE_KEY = 'ticketsale.session';

/**
 * Stato di autenticazione dell'applicazione.
 *
 * La sessione vive in un signal: componenti, guard e interceptor leggono sempre lo stesso valore.
 * Viene salvata nel localStorage per sopravvivere al ricaricamento della pagina. Il backend non
 * offre un refresh token, quindi alla scadenza del JWT l'utente viene disconnesso.
 */
@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly authApi = inject(AuthApi);
  private readonly router = inject(Router);

  private readonly session = signal<Session | null>(null);
  private expiryTimer: ReturnType<typeof setTimeout> | undefined;

  readonly user = computed(() => this.session()?.user ?? null);
  readonly token = computed(() => this.session()?.token ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);
  readonly role = computed<Role | null>(() => this.session()?.user.role ?? null);

  constructor() {
    this.restore();
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.authApi.login(request).pipe(tap((response) => this.start(response)));
  }

  /** Il backend non restituisce un token alla registrazione: si fa subito il login. */
  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.authApi
      .register(request)
      .pipe(switchMap(() => this.login({ email: request.email, password: request.password })));
  }

  /**
   * Chiude la sessione. Con returnUrl l'utente viene mandato al login e, dopo l'accesso,
   * riportato alla pagina in cui si trovava (usato quando il token scade).
   */
  logout(options: { redirectToLogin?: boolean; returnUrl?: string; reason?: string } = {}): void {
    this.clear();
    if (options.redirectToLogin) {
      void this.router.navigate(['/login'], {
        queryParams: { returnUrl: options.returnUrl, reason: options.reason },
      });
    } else {
      void this.router.navigateByUrl('/');
    }
  }

  /** Aggiorna i dati dell'utente in sessione, per esempio dopo la modifica del profilo. */
  updateUser(user: UserResponse): void {
    const current = this.session();
    if (current) this.save({ ...current, user });
  }

  hasRole(...roles: Role[]): boolean {
    const role = this.role();
    return role !== null && roles.includes(role);
  }

  /** Pagina iniziale per ruolo: gli admin vanno direttamente nella loro area. */
  homeUrlFor(role: Role | null): string {
    switch (role) {
      case 'THEATRE_ADMIN':
        return '/admin';
      case 'SUPER_ADMIN':
        return '/superadmin';
      default:
        return '/';
    }
  }

  private start(response: AuthResponse): void {
    this.save({ token: response.token, expiresAt: response.expiresAt, user: response.user });
  }

  private save(session: Session): void {
    this.session.set(session);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.scheduleExpiry(session.expiresAt);
  }

  private clear(): void {
    clearTimeout(this.expiryTimer);
    this.session.set(null);
    localStorage.removeItem(STORAGE_KEY);
  }

  private restore(): void {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    try {
      const session = JSON.parse(raw) as Session;
      if (new Date(session.expiresAt).getTime() > Date.now()) {
        this.session.set(session);
        this.scheduleExpiry(session.expiresAt);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  /** Disconnette l'utente allo scadere del token, senza aspettare un 401 dal backend. */
  private scheduleExpiry(expiresAt: string): void {
    clearTimeout(this.expiryTimer);
    const delay = new Date(expiresAt).getTime() - Date.now();
    // setTimeout accetta al massimo circa 24 giorni: oltre non serve programmare nulla
    if (delay > 0 && delay < 2_147_483_647) {
      this.expiryTimer = setTimeout(
        () =>
          this.logout({
            redirectToLogin: true,
            returnUrl: this.router.url,
            reason: 'expired',
          }),
        delay,
      );
    }
  }
}
