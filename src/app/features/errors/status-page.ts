import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../core/auth/auth-store';

/** Pagina 403 / 404: il tipo arriva dai dati della rotta. */
@Component({
  selector: 'app-status-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslocoPipe],
  template: `
    <section class="page status">
      <mat-icon class="icon" aria-hidden="true">{{ kind() === 'forbidden' ? 'block' : 'travel_explore' }}</mat-icon>
      <h1 class="page-title">{{ 'statusPages.' + kind() + '.title' | transloco }}</h1>
      <p class="muted">{{ 'statusPages.' + kind() + '.text' | transloco }}</p>
      <a mat-flat-button [routerLink]="auth.homeUrlFor(auth.role())">
        {{ 'statusPages.backHome' | transloco }}
      </a>
    </section>
  `,
  styles: `
    .status { text-align: center; padding-top: 64px; }
    .icon { font-size: 64px; width: 64px; height: 64px; color: var(--mat-sys-primary); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusPage {
  protected readonly auth = inject(AuthStore);
  /** Dato di rotta: 'forbidden' oppure 'notFound'. */
  readonly kind = input<'forbidden' | 'notFound'>('notFound');
}
