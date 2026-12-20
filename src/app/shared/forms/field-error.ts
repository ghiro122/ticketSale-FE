import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * Mostra il primo errore di un campo del form, tradotto.
 * Uso: <mat-error><app-field-error [control]="form.controls.email" /></mat-error>
 */
@Component({
  selector: 'app-field-error',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    @let err = firstError();
    @if (err) {
      @if (err.key === 'server') {
        {{ err.value }}
      } @else {
        {{ 'validation.' + err.key | transloco: err.params }}
      }
    }
  `,
})
export class FieldError {
  readonly control = input.required<AbstractControl>();

  firstError(): { key: string; value: unknown; params: Record<string, unknown> } | null {
    const errors = this.control().errors;
    if (!errors) return null;
    const key = Object.keys(errors)[0];
    const value: unknown = errors[key];
    return { key, value, params: typeof value === 'object' && value !== null ? { ...value } : {} };
  }
}
