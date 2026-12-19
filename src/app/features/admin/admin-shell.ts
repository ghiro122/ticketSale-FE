import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TheatreResponse } from '../../core/api/models';
import { ThemeService } from '../../core/theme/theme';

/**
 * Rotta padre dell'area admin: l'amministratore lavora con i colori del proprio teatro,
 * come li vedranno gli spettatori, e il nome del teatro compare nella barra in alto.
 */
@Component({
  selector: 'app-admin-shell',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminShell {
  /** Dal resolver. */
  readonly theatre = input.required<TheatreResponse>();

  constructor() {
    const theme = inject(ThemeService);
    effect(() => theme.apply(this.theatre()));
    inject(DestroyRef).onDestroy(() => theme.reset());
  }
}
