import { safeReturnUrl } from './return-url';

describe('safeReturnUrl', () => {
  it('accetta un percorso interno', () => {
    expect(safeReturnUrl('/account/tickets', '/')).toBe('/account/tickets');
  });

  it('usa il fallback se manca', () => {
    expect(safeReturnUrl(undefined, '/admin')).toBe('/admin');
  });

  it('rifiuta URL esterni e protocol-relative (open redirect)', () => {
    expect(safeReturnUrl('https://evil.example', '/')).toBe('/');
    expect(safeReturnUrl('//evil.example', '/')).toBe('/');
  });

  it('non torna alle pagine di login o registrazione', () => {
    expect(safeReturnUrl('/login?x=1', '/')).toBe('/');
    expect(safeReturnUrl('/register', '/')).toBe('/');
  });
});
