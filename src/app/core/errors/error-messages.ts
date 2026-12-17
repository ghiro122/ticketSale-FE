import { Injectable, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { ApiError } from './api-error';

/**
 * Traduce un errore in un messaggio per l'utente. Cerca prima il codice del backend
 * (errors.code.SEAT_UNAVAILABLE), poi lo status HTTP (errors.status.409), infine un messaggio generico.
 */
@Injectable({ providedIn: 'root' })
export class ErrorMessages {
  private readonly transloco = inject(TranslocoService);

  messageFor(error: unknown): string {
    return this.transloco.translate(this.keyFor(error));
  }

  /** Chiave di traduzione dell'errore (sempre esistente). */
  keyFor(error: unknown): string {
    if (error instanceof ApiError) {
      const keys = [`errors.code.${error.code}`, `errors.status.${error.status}`];
      const key = keys.find((candidate) => this.exists(candidate));
      if (key) return key;
    }
    return 'errors.unknown';
  }

  // Transloco tiene le traduzioni "appiattite": la chiave completa è una proprietà dell'oggetto
  private exists(key: string): boolean {
    const lang = this.transloco.getActiveLang();
    return key in this.transloco.getTranslation(lang);
  }
}
