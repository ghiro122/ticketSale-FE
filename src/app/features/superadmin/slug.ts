/** Stesso formato richiesto dal backend: minuscole, cifre e trattini, senza trattini ai bordi. */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const SLUG_MAX_LENGTH = 80;

/**
 * Ricava lo slug (la parte dell'indirizzo /t/<slug>) dal nome del teatro:
 * "Teatro dell'Opera di Città" → "teatro-dell-opera-di-citta".
 */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // toglie gli accenti
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, '');
}
