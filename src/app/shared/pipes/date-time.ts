import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '../../core/i18n/language';
import { THEATRE_TIME_ZONE } from '../../core/util/dates';

export type DateTimeFormat =
  | 'date'
  | 'longDate'
  | 'shortDate'
  | 'time'
  | 'dateTime'
  | 'weekday'
  | 'day'
  | 'month';

const OPTIONS: Record<DateTimeFormat, Intl.DateTimeFormatOptions> = {
  date: { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
  longDate: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
  shortDate: { day: '2-digit', month: '2-digit', year: 'numeric' },
  time: { hour: '2-digit', minute: '2-digit' },
  dateTime: { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' },
  weekday: { weekday: 'long' },
  day: { day: 'numeric' },
  month: { month: 'short' },
};

const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * Formatta un istante ISO nella lingua corrente e nel fuso dei teatri (Europe/Rome).
 * Usa Intl.DateTimeFormat perché DatePipe di Angular non supporta i fusi IANA.
 * Non è pura: deve aggiornarsi quando l'utente cambia lingua.
 */
@Pipe({ name: 'dateTime', pure: false })
export class DateTimePipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(value: string | Date | null | undefined, format: DateTimeFormat = 'dateTime'): string {
    if (value === null || value === undefined || value === '') return '';
    const date = typeof value === 'string' ? new Date(value) : value;
    if (Number.isNaN(date.getTime())) return '';
    const locale = this.language.locale();
    const key = `${locale}|${format}`;
    let formatter = formatters.get(key);
    if (!formatter) {
      formatter = new Intl.DateTimeFormat(locale, { ...OPTIONS[format], timeZone: THEATRE_TIME_ZONE });
      formatters.set(key, formatter);
    }
    return formatter.format(date);
  }
}
