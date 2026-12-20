import { FormGroup } from '@angular/forms';
import { ApiError } from '../../core/errors/api-error';

/**
 * Riporta sui campi del form gli errori di validazione restituiti dal backend (400),
 * come errore "server" con il messaggio già tradotto dal backend (Accept-Language).
 * Restituisce true se almeno un errore è stato associato a un campo.
 */
export function applyServerErrors(form: FormGroup, error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status !== 400) return false;
  let applied = false;
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    const control = form.get(field);
    if (control) {
      control.setErrors({ ...control.errors, server: message });
      control.markAsTouched();
      applied = true;
    }
  }
  return applied;
}
