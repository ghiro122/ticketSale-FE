import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ShowResponse } from '../../core/api/models';

/** Locandina dello spettacolo; se manca o non si carica, uno sfondo nel colore del teatro. */
@Component({
  selector: 'app-show-image',
  imports: [MatIconModule],
  template: `
    @if (show().imageUrl && !broken()) {
      <img [src]="show().imageUrl" [alt]="show().title" loading="lazy" (error)="broken.set(true)" />
    } @else {
      <div class="placeholder" aria-hidden="true"><mat-icon>theater_comedy</mat-icon></div>
    }
  `,
  styles: `
    :host { display: block; overflow: hidden; }
    img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .placeholder { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
      background: linear-gradient(135deg, var(--mat-sys-primary), var(--mat-sys-primary-container));
      color: var(--mat-sys-on-primary); }
    .placeholder mat-icon { font-size: 56px; width: 56px; height: 56px; opacity: 0.8; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShowImage {
  readonly show = input.required<ShowResponse>();
  protected readonly broken = signal(false);
}
