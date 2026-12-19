import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { TheatreResponse } from '../../core/api/models';
import { SuperAdminApi } from '../../core/api/superadmin-api';
import { LOADING, LoadState, toLoadState } from '../../core/util/load-state';
import { EmptyState } from '../../shared/ui/empty-state';
import { LoadError } from '../../shared/ui/load-error';
import { Loading } from '../../shared/ui/loading';
import { TheatreLogo } from '../../shared/ui/theatre-logo';

/** Tutti i teatri della piattaforma, anche quelli disattivati. */
@Component({
  selector: 'app-theatre-admin-list',
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslocoPipe, Loading, LoadError, EmptyState, TheatreLogo],
  template: `
    <div class="page">
      <header class="page-header">
        <h1 class="page-title">{{ 'nav.manageTheatres' | transloco }}</h1>
        <a mat-flat-button routerLink="theatres/new">
          <mat-icon>add</mat-icon>
          {{ 'superadmin.newTheatre' | transloco }}
        </a>
      </header>

      @let s = state();
      @if (s.status === 'loading') {
        <app-loading />
      } @else if (s.status === 'error') {
        <app-load-error [error]="s.error" (retry)="retry()" />
      } @else if (s.data.length === 0) {
        <app-empty-state icon="domain" [message]="'superadmin.empty' | transloco" />
      } @else {
        <ul class="cards" role="list">
          @for (theatre of s.data; track theatre.id) {
            <li>
              <a class="card" [routerLink]="['theatres', theatre.id]" [class.inactive]="!theatre.active">
                <span class="band" [style.background]="theatre.primaryColor ?? 'var(--mat-sys-outline-variant)'"></span>
                <app-theatre-logo [theatre]="theatre" />
                <span class="text">
                  <span class="name">{{ theatre.name }}</span>
                  <span class="meta">{{ theatre.city ?? '–' }} · /t/{{ theatre.slug }}</span>
                </span>
                <span class="status-chip" [class.ok]="theatre.active">
                  {{ (theatre.active ? 'superadmin.active' : 'superadmin.inactive') | transloco }}
                </span>
              </a>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .cards { list-style: none; padding: 0; margin: 0; display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
    .card { position: relative; display: grid; grid-template-columns: auto 1fr auto; align-items: center;
      gap: 16px; padding: 20px 16px 16px; overflow: hidden; border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 16px; background: var(--mat-sys-surface-container-lowest); color: inherit; text-decoration: none;
      transition: border-color 120ms, background-color 120ms; }
    .card:hover { border-color: var(--mat-sys-outline); background: var(--mat-sys-surface-container-low); }
    .card:focus-visible { outline: 2px solid var(--mat-sys-primary); outline-offset: 2px; }
    .card.inactive app-theatre-logo, .card.inactive .text { opacity: 0.55; }
    .band { position: absolute; inset: 0 0 auto 0; height: 6px; }
    .text { display: flex; flex-direction: column; min-width: 0; }
    .name { font: var(--mat-sys-title-medium); }
    .meta { font: var(--mat-sys-body-small); color: var(--mat-sys-on-surface-variant);
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheatreAdminList {
  private readonly api = inject(SuperAdminApi);
  private readonly reload = signal(0);

  protected readonly state = toSignal(
    toObservable(this.reload).pipe(switchMap(() => this.api.listTheatres().pipe(toLoadState()))),
    { initialValue: LOADING as LoadState<TheatreResponse[]> },
  );

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }
}
