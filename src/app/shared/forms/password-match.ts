import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** Validatore di gruppo: i due campi indicati devono coincidere (errore sul secondo). */
export function matchFields(field: string, confirmField: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const value = group.get(field)?.value;
    const confirm = group.get(confirmField);
    if (!confirm) return null;
    const mismatch = confirm.value && value !== confirm.value;
    const { mismatch: _ignored, ...others } = confirm.errors ?? {};
    const rest = Object.keys(others).length ? others : null;
    confirm.setErrors(mismatch ? { ...others, mismatch: true } : rest);
    return null;
  };
}
