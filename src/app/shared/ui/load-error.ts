import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { ErrorMessages } from '../../core/errors/error-messages';

/** Messaggio di errore di caricamento con pulsante "Riprova". */
@Component({
  selector: 'app-load-error',
  imports: [MatButtonModule, MatIconModule, TranslocoPipe],
  template: `
    <div class="load-error" role="alert">
      <mat-icon aria-hidden="true">error_outline</mat-icon>
      <p>{{ message() }}</p>
      <button mat-stroked-button type="button" (click)="retry.emit()">
        {{ 'common.retry' | transloco }}
      </button>
    </div>
  `,
  styles: `
    .load-error { display: flex; flex-direction: column; align-items: center; gap: 8px;
      padding: 32px 16px; text-align: center; color: var(--mat-sys-on-surface-variant); }
    mat-icon { font-size: 40px; width: 40px; height: 40px; color: var(--mat-sys-error); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadError {
  private readonly errorMessages = inject(ErrorMessages);

  readonly error = input<unknown>();
  readonly retry = output<void>();

  protected readonly message = computed(() => this.errorMessages.messageFor(this.error()));
}
