import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslocoService } from '@jsverse/transloco';
import { ErrorMessages } from '../errors/error-messages';

/** Messaggi brevi all'utente (snackbar Material). */
@Injectable({ providedIn: 'root' })
export class Notifier {
  private readonly snackBar = inject(MatSnackBar);
  private readonly transloco = inject(TranslocoService);
  private readonly errorMessages = inject(ErrorMessages);

  /** Messaggio di successo; key è una chiave di traduzione. */
  success(key: string, params?: Record<string, unknown>): void {
    this.snackBar.open(this.transloco.translate(key, params), this.close(), {
      duration: 4000,
      panelClass: 'snack-success',
    });
  }

  info(key: string, params?: Record<string, unknown>): void {
    this.snackBar.open(this.transloco.translate(key, params), this.close(), { duration: 5000 });
  }

  /** Mostra l'errore tradotto (vedi ErrorMessages). */
  error(error: unknown): void {
    this.snackBar.open(this.errorMessages.messageFor(error), this.close(), {
      duration: 6000,
      panelClass: 'snack-error',
    });
  }

  private close(): string {
    return this.transloco.translate('common.close');
  }
}
