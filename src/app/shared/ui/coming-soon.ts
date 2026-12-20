import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';

/** Segnaposto per le pagine delle fasi successive. Il titolo arriva dai dati della rotta. */
@Component({
  selector: 'app-coming-soon',
  imports: [MatIconModule, TranslocoPipe],
  template: `
    <section class="page">
      <h1 class="page-title">{{ title() | transloco }}</h1>
      <p class="muted"><mat-icon inline>construction</mat-icon> {{ 'common.comingSoon' | transloco }}</p>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ComingSoon {
  readonly title = input('common.comingSoon');
}
