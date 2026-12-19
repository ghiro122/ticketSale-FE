import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { contrastRatio, themeColors } from '../../core/theme/theme';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const FALLBACK = '#6750a4';
/** Soglia WCAG AA per il testo normale. */
const AA = 4.5;

/**
 * Anteprima del tema di un teatro mentre il super admin sceglie il colore: barra in alto,
 * un titolo e un pulsante con gli stessi colori che userà l'app (vedi themeColors),
 * più il controllo del contrasto.
 */
@Component({
  selector: 'app-theme-preview',
  imports: [MatIconModule, TranslocoPipe, DecimalPipe],
  template: `
    @let c = colors();
    <div class="preview" aria-hidden="true">
      <div class="bar" [style.background]="c.brand" [style.color]="c.onBrand">
        <mat-icon>local_activity</mat-icon>
        <strong>TicketSale</strong>
        <span>· {{ name() || ('superadmin.preview.theatreName' | transloco) }}</span>
      </div>
      <div class="body">
        <p class="overline" [style.color]="c.primary">{{ 'superadmin.preview.overline' | transloco }}</p>
        <p class="title">{{ 'superadmin.preview.showTitle' | transloco }}</p>
        <span class="button" [style.background]="c.primary" [style.color]="c.onPrimary">
          {{ 'show.chooseSeats' | transloco }}
        </span>
      </div>
    </div>
    <ul class="checks" role="list">
      <li [class.ok]="barContrast() >= aa">
        <mat-icon aria-hidden="true">{{ barContrast() >= aa ? 'check_circle' : 'warning' }}</mat-icon>
        {{ 'superadmin.preview.barContrast' | transloco: { ratio: (barContrast() | number: '1.1-1') } }}
      </li>
      <li [class.ok]="primaryContrast() >= aa">
        <mat-icon aria-hidden="true">{{ primaryContrast() >= aa ? 'check_circle' : 'warning' }}</mat-icon>
        {{ 'superadmin.preview.primaryContrast' | transloco: { ratio: (primaryContrast() | number: '1.1-1') } }}
      </li>
      @if (darkened()) {
        <li class="info">
          <mat-icon aria-hidden="true">info</mat-icon>
          {{ 'superadmin.preview.darkened' | transloco }}
        </li>
      }
    </ul>
  `,
  styles: `
    .preview { border: 1px solid var(--mat-sys-outline-variant); border-radius: 16px; overflow: hidden;
      background: var(--mat-sys-surface); }
    .bar { display: flex; align-items: center; gap: 8px; padding: 12px 16px; font: var(--mat-sys-title-small); }
    .body { padding: 16px; }
    .overline { margin: 0; font: var(--mat-sys-label-large); text-transform: uppercase; letter-spacing: 0.05em; }
    .title { margin: 4px 0 12px; font: var(--mat-sys-title-large); }
    .button { display: inline-block; padding: 10px 24px; border-radius: 999px; font: var(--mat-sys-label-large); }
    .checks { list-style: none; padding: 0; margin: 12px 0 0; display: flex; flex-direction: column; gap: 6px;
      font: var(--mat-sys-body-small); }
    .checks li { display: flex; align-items: center; gap: 6px; color: #8a4b00; }
    .checks li.ok { color: #1b5e20; }
    .checks li.info { color: var(--mat-sys-on-surface-variant); }
    .checks mat-icon { font-size: 18px; width: 18px; height: 18px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemePreview {
  readonly color = input<string | null>(null);
  readonly name = input('');

  protected readonly aa = AA;
  private readonly validColor = computed(() => {
    const color = this.color();
    return color && HEX_COLOR.test(color) ? color : FALLBACK;
  });
  protected readonly colors = computed(() => themeColors(this.validColor()));
  protected readonly barContrast = computed(() => contrastRatio(this.colors().brand, this.colors().onBrand));
  /** Contrasto del colore dei testi evidenziati sullo sfondo bianco della pagina. */
  protected readonly primaryContrast = computed(() => contrastRatio(this.colors().primary, '#ffffff'));
  protected readonly darkened = computed(() => this.colors().primary.toLowerCase() !== this.colors().brand.toLowerCase());
}
