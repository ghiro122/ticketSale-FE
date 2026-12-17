import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthResponse } from '../api/models';
import { AuthStore } from './auth-store';

const STORAGE_KEY = 'ticketsale.session';

function authResponse(minutesValid: number): AuthResponse {
  return {
    token: 'jwt-token',
    expiresAt: new Date(Date.now() + minutesValid * 60_000).toISOString(),
    user: { id: 1, email: 'mario@example.com', fullName: 'Mario Rossi', role: 'USER', theatreId: null },
  };
}

describe('AuthStore', () => {
  let http: HttpTestingController;

  function setup(): AuthStore {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(withInterceptors([])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthStore);
  }

  beforeEach(() => localStorage.clear());
  afterEach(() => http.verify());

  it('dopo il login salva la sessione e ne espone ruolo e utente', () => {
    const store = setup();
    store.login({ email: 'mario@example.com', password: 'password' }).subscribe();
    http.expectOne('/api/v1/auth/login').flush(authResponse(60));

    expect(store.isLoggedIn()).toBe(true);
    expect(store.role()).toBe('USER');
    expect(store.token()).toBe('jwt-token');
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('la registrazione esegue subito il login con le stesse credenziali', () => {
    const store = setup();
    store
      .register({ email: 'mario@example.com', password: 'password1', fullName: 'Mario Rossi' })
      .subscribe();
    http.expectOne('/api/v1/auth/register').flush(authResponse(60).user);
    const login = http.expectOne('/api/v1/auth/login');
    expect(login.request.body).toEqual({ email: 'mario@example.com', password: 'password1' });
    login.flush(authResponse(60));

    expect(store.isLoggedIn()).toBe(true);
  });

  it('ripristina una sessione valida dal localStorage', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(authResponse(30)));
    expect(setup().isLoggedIn()).toBe(true);
  });

  it('scarta una sessione salvata ma scaduta', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(authResponse(-1)));
    const store = setup();
    expect(store.isLoggedIn()).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('il logout cancella la sessione', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(authResponse(30)));
    const store = setup();
    store.logout();
    expect(store.isLoggedIn()).toBe(false);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('indica la pagina iniziale per ruolo', () => {
    const store = setup();
    expect(store.homeUrlFor('THEATRE_ADMIN')).toBe('/admin');
    expect(store.homeUrlFor('SUPER_ADMIN')).toBe('/superadmin');
    expect(store.homeUrlFor('USER')).toBe('/');
    expect(store.homeUrlFor(null)).toBe('/');
  });
});
