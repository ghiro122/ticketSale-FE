import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { DateAdapter } from '@angular/material/core';
import { TranslocoService } from '@jsverse/transloco';

export const AVAILABLE_LANGS = ['it', 'en'] as const;
export type Lang = (typeof AVAILABLE_LANGS)[number];

const STORAGE_KEY = 'ticketsale.lang';
const LOCALES: Record<Lang, string> = { it: 'it-IT', en: 'en-GB' };

/**
 * Lingua dell'interfaccia: italiano di default, la scelta dell'utente viene ricordata.
 * Cambiando lingua si aggiornano traduzioni, formato di date e importi e il calendario Material.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);
  private readonly dateAdapter = inject(DateAdapter);

  readonly current = signal<Lang>('it');

  init(): void {
    const saved = localStorage.getItem(STORAGE_KEY);
    this.use(isLang(saved) ? saved : 'it');
  }

  use(lang: Lang): void {
    this.current.set(lang);
    this.transloco.setActiveLang(lang);
    this.dateAdapter.setLocale(LOCALES[lang]);
    this.document.documentElement.lang = lang;
    localStorage.setItem(STORAGE_KEY, lang);
  }

  /** Locale BCP 47 per Intl (date, numeri, valute). */
  locale(): string {
    return LOCALES[this.current()];
  }
}

function isLang(value: string | null): value is Lang {
  return value !== null && (AVAILABLE_LANGS as readonly string[]).includes(value);
}
