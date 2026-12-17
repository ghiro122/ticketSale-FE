import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthStore } from '../auth/auth-store';
import { ApiError } from './api-error';
import { errorInterceptor } from './error-interceptor';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let store: AuthStore;
  let router: Router;

  beforeEach(() => {
    localStorage.setItem(
      'ticketsale.session',
      JSON.stringify({
        token: 't',
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        user: { id: 1, email: 'a@b.it', fullName: 'A', role: 'USER', theatreId: null },
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    store = TestBed.inject(AuthStore);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    controller.verify();
    localStorage.clear();
  });

  it('converte l\'errore in ApiError con il codice del backend', () => {
    let received: unknown;
    http.post('/api/v1/performances/1/locks', {}).subscribe({ error: (e) => (received = e) });
    controller
      .expectOne('/api/v1/performances/1/locks')
      .flush({ status: 409, code: 'SEAT_UNAVAILABLE' }, { status: 409, statusText: 'Conflict' });

    expect(received).toBeInstanceOf(ApiError);
    expect((received as ApiError).code).toBe('SEAT_UNAVAILABLE');
    expect(store.isLoggedIn()).toBe(true);
  });

  it('su 401 di una chiamata autenticata disconnette e manda al login', () => {
    http.get('/api/v1/me/tickets').subscribe({ error: () => undefined });
    controller
      .expectOne('/api/v1/me/tickets')
      .flush({ status: 401, code: 'AUTHENTICATION_REQUIRED' }, { status: 401, statusText: 'Unauthorized' });

    expect(store.isLoggedIn()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], expect.anything());
  });

  it('non disconnette sul 401 del login (credenziali errate)', () => {
    http.post('/api/v1/auth/login', {}).subscribe({ error: () => undefined });
    controller
      .expectOne('/api/v1/auth/login')
      .flush({ status: 401, code: 'INVALID_CREDENTIALS' }, { status: 401, statusText: 'Unauthorized' });

    expect(store.isLoggedIn()).toBe(true);
  });
});
