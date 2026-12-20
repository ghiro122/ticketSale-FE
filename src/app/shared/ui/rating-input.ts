import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  forwardRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { PluralKeyPipe } from '../pipes/plural-key';

/**
 * Scelta di un voto da 1 a 5 stelle, utilizzabile nei reactive form (formControlName).
 *
 * Accessibilità: segue il pattern ARIA "radio group". Le stelle sono radio, solo quella
 * selezionata (o la prima) è raggiungibile con Tab e le frecce cambiano il voto.
 */
@Component({
  selector: 'app-rating-input',
  imports: [MatIconModule, TranslocoPipe, PluralKeyPipe],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => RatingInput), multi: true },
  ],
  template: `
    <div
      class="stars"
      role="radiogroup"
      [attr.aria-label]="label()"
      (mouseleave)="hover.set(0)"
      (keydown)="onKeydown($event)"
    >
      @for (star of stars; track star) {
        <button
          type="button"
          role="radio"
          [attr.aria-checked]="value() === star"
          [attr.aria-label]="'reviews.stars' | pluralKey: star | transloco: { count: star }"
          [tabindex]="star === (value() || 1) ? 0 : -1"
          [disabled]="disabled()"
          [class.on]="star <= (hover() || value())"
          (mouseenter)="hover.set(star)"
          (click)="select(star)"
          (blur)="onTouched()"
        >
          <mat-icon aria-hidden="true">star</mat-icon>
        </button>
      }
      <span class="caption" aria-hidden="true">
        @if (hover() || value(); as shown) {
          {{ 'reviews.ratingCaptions.' + shown | transloco }}
        }
      </span>
    </div>
  `,
  styles: `
    .stars { display: inline-flex; align-items: center; gap: 2px; }
    button {
      border: 0; background: none; padding: 4px; cursor: pointer; border-radius: 50%;
      color: var(--mat-sys-outline-variant); line-height: 0;
    }
    button:focus-visible { outline: 2px solid var(--mat-sys-primary); outline-offset: 1px; }
    button.on { color: #f5a623; }
    button.on mat-icon { font-variation-settings: 'FILL' 1; }
    button:disabled { cursor: default; }
    mat-icon { font-size: 36px; width: 36px; height: 36px; }
    .caption { margin-left: 12px; font: var(--mat-sys-body-medium); color: var(--mat-sys-on-surface-variant); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RatingInput implements ControlValueAccessor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Etichetta accessibile del gruppo. */
  readonly label = input<string>('');

  protected readonly stars = [1, 2, 3, 4, 5];
  protected readonly value = signal(0);
  protected readonly hover = signal(0);
  protected readonly disabled = signal(false);

  private onChange: (value: number | null) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  writeValue(value: number | null): void {
    this.value.set(value ?? 0);
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }

  protected select(star: number): void {
    this.value.set(star);
    this.onChange(star);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const delta = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    const target = event.key === 'Home' ? 1 : event.key === 'End' ? 5 : undefined;
    if (delta === undefined && target === undefined) return;
    event.preventDefault();
    const next = target ?? Math.min(5, Math.max(1, (this.value() || 0) + (delta ?? 0)));
    this.select(next);
    // Il focus segue la selezione, come nei radio nativi
    this.host.nativeElement.querySelectorAll('button')[next - 1]?.focus();
  }
}
