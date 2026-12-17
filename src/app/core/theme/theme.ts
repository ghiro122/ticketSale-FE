import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { TheatreResponse } from '../api/models';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/**
 * Applica il tema grafico di un teatro tramite variabili CSS (vedi .theatre-theme in styles.scss).
 *
 * Il colore del teatro ha due usi:
 * - "brand": sfondo della barra e dell'intestazione, sempre il colore originale;
 * - "primary": il colore dei componenti Material (pulsanti, link, testi evidenziati) su sfondo
 *   chiaro. Se il colore del teatro è chiaro (es. giallo) non sarebbe leggibile sul bianco,
 *   quindi se ne usa una versione scurita.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  /** Teatro di cui è attivo il tema; null per il tema di base della piattaforma. */
  readonly theatre = signal<TheatreResponse | null>(null);

  apply(theatre: TheatreResponse): void {
    this.theatre.set(theatre);
    const color = theatre.primaryColor;
    if (!color || !HEX_COLOR.test(color)) {
      this.clearColors();
      return;
    }
    const colors = themeColors(color);
    const style = this.document.body.style;
    style.setProperty('--theatre-brand', colors.brand);
    style.setProperty('--theatre-on-brand', colors.onBrand);
    style.setProperty('--theatre-primary', colors.primary);
    style.setProperty('--theatre-on-primary', colors.onPrimary);
    this.document.body.classList.add('theatre-theme');
  }

  reset(): void {
    this.theatre.set(null);
    this.clearColors();
  }

  private clearColors(): void {
    const body = this.document.body;
    body.classList.remove('theatre-theme');
    for (const name of ['brand', 'on-brand', 'primary', 'on-primary']) {
      body.style.removeProperty(`--theatre-${name}`);
    }
  }
}

/**
 * Sceglie testo bianco o nero sul colore dato, in base al contrasto WCAG
 * calcolato sulla luminanza relativa.
 */
export function textColorOn(hex: string): '#000000' | '#ffffff' {
  const luminance = relativeLuminance(hex);
  const contrastWithWhite = 1.05 / (luminance + 0.05);
  const contrastWithBlack = (luminance + 0.05) / 0.05;
  return contrastWithWhite >= contrastWithBlack ? '#ffffff' : '#000000';
}

export interface ThemeColors {
  /** Colore del teatro così com'è: barra in alto e intestazioni. */
  brand: string;
  onBrand: string;
  /** Colore per pulsanti e testi evidenziati: scurito se il colore del teatro è chiaro. */
  primary: string;
  onPrimary: string;
}

/**
 * Colori del tema derivati dal colore del teatro. Un colore chiaro (es. giallo) va bene come
 * sfondo della barra con testo nero, ma non come colore di testi e pulsanti su fondo bianco:
 * per quelli si usa una versione scurita.
 */
export function themeColors(color: string): ThemeColors {
  const onBrand = textColorOn(color);
  const primary = onBrand === '#000000' ? mixWithBlack(color, 0.45) : color;
  return { brand: color, onBrand, primary, onPrimary: textColorOn(primary) };
}

/** Rapporto di contrasto WCAG tra due colori (da 1 a 21; 4,5 è la soglia AA per il testo). */
export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Scurisce un colore mescolandolo con il nero nella proporzione indicata (0-1). */
export function mixWithBlack(hex: string, amount: number): string {
  const channels = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount)));
  return '#' + channels.map((c) => c.toString(16).padStart(2, '0')).join('');
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
