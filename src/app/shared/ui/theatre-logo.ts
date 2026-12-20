import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TheatreResponse } from '../../core/api/models';
import { textColorOn } from '../../core/theme/theme';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** Logo del teatro; se manca o non si carica, un cerchio con l'iniziale nel colore del teatro. */
@Component({
  selector: 'app-theatre-logo',
  template: `
    @if (theatre().logoUrl && !broken()) {
      <img [src]="theatre().logoUrl" [alt]="theatre().name" (error)="broken.set(true)" />
    } @else {
      <span class="initial" aria-hidden="true" [style.background]="color()" [style.color]="textColor()">
        {{ theatre().name.charAt(0).toUpperCase() }}
      </span>
    }
  `,
  styles: `
    :host { display: inline-block; width: var(--logo-size, 56px); height: var(--logo-size, 56px); flex: none; }
    img { width: 100%; height: 100%; object-fit: contain; border-radius: 12px; background: #fff; }
    .initial { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%;
      border-radius: 50%; font: var(--mat-sys-title-large); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheatreLogo {
  readonly theatre = input.required<TheatreResponse>();
  protected readonly broken = signal(false);

  protected readonly color = computed(() => {
    const color = this.theatre().primaryColor;
    return color && HEX_COLOR.test(color) ? color : '#6750a4';
  });
  protected readonly textColor = computed(() => textColorOn(this.color()));
}
