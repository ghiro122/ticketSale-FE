import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { combineLatest, map, shareReplay, switchMap } from 'rxjs';
import { CatalogueApi } from '../../core/api/catalogue-api';
import { ShowFilters, ShowResponse, TheatreResponse } from '../../core/api/models';
import { endOfDayIso, fromDateParam, startOfDayIso, toDateParam } from '../../core/util/dates';
import { LOADING, LoadState, toLoadState } from '../../core/util/load-state';
import { PluralKeyPipe } from '../../shared/pipes/plural-key';
import { LoadError } from '../../shared/ui/load-error';
import { Loading } from '../../shared/ui/loading';
import { TheatreLogo } from '../../shared/ui/theatre-logo';
import { ShowCard } from './show-card';

/**
 * Pagina del teatro: intestazione e catalogo degli spettacoli in programma.
 * I filtri (genere e intervallo di date) stanno nei query param dell'URL: la ricerca si può
 * condividere con un link e il tasto "indietro" del browser ripristina i filtri precedenti.
 */
@Component({
  selector: 'app-theatre-catalogue',
  imports: [
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslocoPipe,
    Loading,
    LoadError,
    TheatreLogo,
    ShowCard,
    PluralKeyPipe,
  ],
  templateUrl: './theatre-catalogue.html',
  styleUrl: './theatre-catalogue.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TheatreCatalogue {
  private readonly api = inject(CatalogueApi);
  private readonly router = inject(Router);

  /** Dal resolver della rotta padre. */
  readonly theatre = input.required<TheatreResponse>();
  /** Query param. */
  readonly genre = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();

  protected readonly fromDate = computed(() => fromDateParam(this.from()));
  protected readonly toDate = computed(() => fromDateParam(this.to()));
  protected readonly hasFilters = computed(() => !!(this.genre() || this.fromDate() || this.toDate()));
  protected readonly today = new Date();

  private readonly reload = signal(0);

  /** Tutti gli spettacoli in programma: servono per l'elenco dei generi del filtro. */
  private readonly allShows$ = combineLatest([
    toObservable(computed(() => this.theatre().slug)),
    toObservable(this.reload),
  ]).pipe(
    switchMap(([slug]) => this.api.listShows(slug).pipe(toLoadState())),
    shareReplay({ bufferSize: 1, refCount: true }),
  );

  /** Parametri della ricerca: teatro e filtri convertiti nel formato del backend. */
  private readonly query = computed(() => {
    const from = this.fromDate();
    const to = this.toDate();
    const filters: ShowFilters = {
      genre: this.genre() || undefined,
      from: from ? startOfDayIso(from) : undefined,
      to: to ? endOfDayIso(to) : undefined,
    };
    return { slug: this.theatre().slug, filters, filtered: this.hasFilters() };
  });

  /** Spettacoli filtrati dal backend; senza filtri si riusa l'elenco completo. */
  protected readonly state = toSignal(
    combineLatest([toObservable(this.query), toObservable(this.reload)]).pipe(
      switchMap(([query]) =>
        query.filtered
          ? this.api.listShows(query.slug, query.filters).pipe(toLoadState())
          : this.allShows$,
      ),
    ),
    { initialValue: LOADING as LoadState<ShowResponse[]> },
  );

  protected readonly genres = toSignal(
    this.allShows$.pipe(
      map((state) =>
        state.status === 'ok'
          ? [...new Set(state.data.map((s) => s.genre).filter((g): g is string => !!g))].sort()
          : [],
      ),
    ),
    { initialValue: [] as string[] },
  );

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`TicketSale · ${this.theatre().name}`));
  }

  protected setGenre(genre: string | null): void {
    this.updateQuery({ genre: genre || null });
  }

  protected setFrom(date: Date | null): void {
    this.updateQuery({ from: date ? toDateParam(date) : null });
  }

  protected setTo(date: Date | null): void {
    this.updateQuery({ to: date ? toDateParam(date) : null });
  }

  protected clearFilters(): void {
    this.updateQuery({ genre: null, from: null, to: null });
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }

  private updateQuery(params: Record<string, string | null>): void {
    void this.router.navigate([], {
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
