import { SLUG_PATTERN, slugify } from './slug';

describe('slugify', () => {
  it('produce uno slug valido per il backend', () => {
    expect(slugify("Teatro dell'Opera di Città")).toBe('teatro-dell-opera-di-citta');
    expect(slugify('  --Piccolo   Teatro!! ')).toBe('piccolo-teatro');
    expect(SLUG_PATTERN.test(slugify('Àrea 51 – Spazio Scenico'))).toBe(true);
  });

  it('rispetta la lunghezza massima senza lasciare trattini finali', () => {
    const slug = slugify('a'.repeat(79) + ' b');
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith('-')).toBe(false);
  });
});
