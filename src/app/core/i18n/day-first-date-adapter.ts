import { Injectable } from '@angular/core';
import { NativeDateAdapter } from '@angular/material/core';

const DAY_FIRST = /^\s*(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\s*$/;

/**
 * L'adattatore nativo di Material interpreta il testo digitato con Date.parse, che non capisce
 * "25/12/2026" (lo legge come mese/giorno o lo rifiuta). Le lingue dell'app (italiano e
 * inglese britannico) scrivono il giorno prima del mese: qui si riconosce quel formato,
 * con / . o - come separatore e l'anno a due o quattro cifre.
 */
@Injectable()
export class DayFirstDateAdapter extends NativeDateAdapter {
  override parse(value: unknown, parseFormat?: unknown): Date | null {
    if (typeof value === 'string') {
      const match = DAY_FIRST.exec(value);
      if (match) {
        const day = Number(match[1]);
        const month = Number(match[2]) - 1;
        const year = match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
        const date = new Date(year, month, day);
        // Scarta date impossibili come 31/02, che Date sposterebbe al mese dopo
        return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
          ? date
          : this.invalid();
      }
    }
    return super.parse(value, parseFormat);
  }
}
