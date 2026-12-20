import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language';

const formatters = new Map<string, Intl.NumberFormat>();

/** Importo in euro nel formato della lingua corrente (12,50 € / €12.50). */
@Pipe({ name: 'money', pure: false })
export class MoneyPipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(value: number | null | undefined): string {
    if (value === null || value === undefined) return '';
    const locale = this.language.locale();
    let formatter = formatters.get(locale);
    if (!formatter) {
      formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });
      formatters.set(locale, formatter);
    }
    return formatter.format(value);
  }
}
