import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';

/** Valutazione da 0 a 5 mostrata con stelle piene, mezze e vuote. */
@Component({
  selector: 'app-rating-stars',
  imports: [MatIconModule, TranslocoPipe],
  template: `
    <span class="stars" role="img" [attr.aria-label]="'reviews.ratingLabel' | transloco: { rating: label() }">
      @for (icon of icons(); track $index) {
        <mat-icon aria-hidden="true" [class.empty]="icon === 'star_border'" [class.filled]="icon !== 'star_border'">{{ icon === 'star_border' ? 'star' : icon }}</mat-icon>
      }
    </span>
  `,
  styles: `
    .stars { display: inline-flex; vertical-align: middle; color: #f5a623; }
    mat-icon { font-size: var(--star-size, 20px); width: var(--star-size, 20px); height: var(--star-size, 20px); }
    mat-icon.empty { color: var(--mat-sys-outline-variant); }
    /* Material Symbols: l'asse FILL riempie l'icona */
    mat-icon.filled { font-variation-settings: 'FILL' 1; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RatingStars {
  readonly rating = input<number | null>(0);

  protected readonly icons = computed(() => {
    // Arrotonda al mezzo punto: 3,7 -> 3,5
    const value = Math.round((this.rating() ?? 0) * 2) / 2;
    return Array.from({ length: 5 }, (_, i) =>
      value >= i + 1 ? 'star' : value >= i + 0.5 ? 'star_half' : 'star_border',
    );
  });

  protected readonly label = computed(() => (this.rating() ?? 0).toFixed(1));
}
