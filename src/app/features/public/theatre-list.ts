import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { switchMap } from 'rxjs';
import { CatalogueApi } from '../../core/api/catalogue-api';
import { TheatreResponse } from '../../core/api/models';
import { LOADING, LoadState, toLoadState } from '../../core/util/load-state';
import { LoadError } from '../../shared/ui/load-error';
import { Loading } from '../../shared/ui/loading';
import { TheatreLogo } from '../../shared/ui/theatre-logo';

/** Home pubblica: i teatri attivi sulla piattaforma, con ricerca per nome o città. */
@Component({
  selector: 'app-theatre-list',
  imports: [
    RouterLink,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    TranslocoPipe,
    Loading,
    LoadError,
    TheatreLogo,
  ],
  templateUrl: './theatre-list.html',
  styleUrl: './theatre-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheatreList {
  private readonly api = inject(CatalogueApi);

  private readonly reload = signal(0);
  protected readonly state = toSignal(
    toObservable(this.reload).pipe(switchMap(() => this.api.listTheatres().pipe(toLoadState()))),
    { initialValue: LOADING as LoadState<TheatreResponse[]> },
  );

  protected readonly query = signal('');

  /** Filtro locale: i teatri sono pochi, non serve interrogare il backend. */
  protected readonly filtered = computed(() => {
    const state = this.state();
    if (state.status !== 'ok') return [];
    const q = normalize(this.query());
    if (!q) return state.data;
    return state.data.filter((t) => normalize(`${t.name} ${t.city ?? ''}`).includes(q));
  });

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }
}

/** Minuscolo e senza accenti, per una ricerca tollerante ("Citta" trova "Città"). */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
