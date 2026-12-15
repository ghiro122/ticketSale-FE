import { BreakpointObserver, Breakpoints } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';
import { AuthStore } from './core/auth/auth-store';
import { AVAILABLE_LANGS, LanguageService } from './core/i18n/language';
import { navItemsFor } from './core/layout/nav-items';
import { ThemeService } from './core/theme/theme';

/**
 * Guscio dell'applicazione: barra superiore, menu laterale su schermi piccoli e contenuto
 * della rotta. Le voci di menu dipendono dal ruolo dell'utente.
 */
@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatSidenavModule,
    MatListModule,
    MatDividerModule,
    MatTooltipModule,
    TranslocoPipe,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly auth = inject(AuthStore);
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  protected readonly langs = AVAILABLE_LANGS;

  private readonly sidenav = viewChild.required(MatSidenav);

  /** True su smartphone e tablet in verticale: il menu va nel pannello laterale. */
  protected readonly isHandset = toSignal(
    inject(BreakpointObserver)
      .observe([Breakpoints.XSmall, Breakpoints.Small])
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  protected readonly navItems = computed(() => navItemsFor(this.auth.role()));
  protected readonly homeLink = computed(() => this.auth.homeUrlFor(this.auth.role()));

  constructor() {
    this.language.init();
  }

  protected closeSidenavOnHandset(): void {
    if (this.isHandset()) void this.sidenav().close();
  }

  protected logout(): void {
    this.closeSidenavOnHandset();
    this.auth.logout();
  }
}
