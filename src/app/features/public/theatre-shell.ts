import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TheatreResponse } from '../../core/api/models';
import { ThemeService } from '../../core/theme/theme';

/**
 * Rotta padre delle pagine di un teatro: finché l'utente è "dentro" il teatro
 * l'interfaccia usa il suo colore; uscendo si torna al tema della piattaforma.
 */
@Component({
  selector: 'app-theatre-shell',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheatreShell {
  /** Dal resolver. */
  readonly theatre = input.required<TheatreResponse>();

  constructor() {
    const theme = inject(ThemeService);
    // Si riapplica anche passando da un teatro all'altro senza distruggere il componente
    effect(() => theme.apply(this.theatre()));
    inject(DestroyRef).onDestroy(() => theme.reset());
  }
}
