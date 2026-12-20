import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Riquadro per le liste vuote: icona, messaggio ed eventuali azioni (contenuto proiettato). */
@Component({
  selector: 'app-empty-state',
  imports: [MatIconModule],
  template: `
    <div class="empty">
      <mat-icon aria-hidden="true">{{ icon() }}</mat-icon>
      <p>{{ message() }}</p>
      <ng-content />
    </div>
  `,
  styles: `
    .empty { display: flex; flex-direction: column; align-items: center; gap: 8px;
      padding: 40px 16px; text-align: center; color: var(--mat-sys-on-surface-variant); }
    mat-icon { font-size: 48px; width: 48px; height: 48px; color: var(--mat-sys-outline); }
    p { margin: 0; max-width: 40ch; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyState {
  readonly icon = input('inbox');
  /** Testo già tradotto. */
  readonly message = input.required<string>();
}
