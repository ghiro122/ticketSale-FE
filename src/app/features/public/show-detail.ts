import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { combineLatest, map, switchMap } from 'rxjs';
import { CatalogueApi } from '../../core/api/catalogue-api';
import { ShowFeedbackResponse, ShowResponse, TheatreResponse } from '../../core/api/models';
import { ApiError } from '../../core/errors/api-error';
import { LOADING, LoadState, toLoadState } from '../../core/util/load-state';
import { DateTimePipe } from '../../shared/pipes/date-time';
import { MoneyPipe } from '../../shared/pipes/money';
import { PluralKeyPipe } from '../../shared/pipes/plural-key';
import { LoadError } from '../../shared/ui/load-error';
import { Loading } from '../../shared/ui/loading';
import { RatingStars } from '../../shared/ui/rating-stars';
import { ShowImage } from './show-image';

const REVIEWS_PAGE_SIZE = 5;

/** Dettaglio di uno spettacolo: descrizione, repliche acquistabili e recensioni. */
@Component({
  selector: 'app-show-detail',
  imports: [
    RouterLink,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    TranslocoPipe,
    DateTimePipe,
    MoneyPipe,
    Loading,
    LoadError,
    RatingStars,
    ShowImage,
    PluralKeyPipe,
  ],
  templateUrl: './show-detail.html',
  styleUrl: './show-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShowDetail {
  private readonly api = inject(CatalogueApi);

  /** Dal resolver della rotta padre. */
  readonly theatre = input.required<TheatreResponse>();
  /** Parametro di rotta. */
  readonly showId = input.required<string>();

  private readonly reload = signal(0);
  private readonly id = computed(() => Number(this.showId()));

  protected readonly showState = toSignal(
    combineLatest([toObservable(this.id), toObservable(this.reload)]).pipe(
      switchMap(([id]) =>
        this.api.getShow(id).pipe(
          // Lo spettacolo deve appartenere al teatro dell'URL: altrimenti è "non trovato"
          map((show) => {
            if (show.theatreId !== this.theatre().id) throw notFound();
            return show;
          }),
          toLoadState(),
        ),
      ),
    ),
    { initialValue: LOADING as LoadState<ShowResponse> },
  );

  protected readonly feedbackState = toSignal(
    combineLatest([toObservable(this.id), toObservable(this.reload)]).pipe(
      switchMap(([id]) => this.api.getShowFeedback(id).pipe(toLoadState())),
    ),
    { initialValue: LOADING as LoadState<ShowFeedbackResponse> },
  );

  protected readonly reviewsShown = signal(REVIEWS_PAGE_SIZE);

  protected readonly isNotFound = computed(() => {
    const s = this.showState();
    return s.status === 'error' && s.error instanceof ApiError && s.error.status === 404;
  });

  constructor() {
    const title = inject(Title);
    effect(() => {
      const s = this.showState();
      if (s.status === 'ok') title.setTitle(`${s.data.title} · ${this.theatre().name}`);
    });
  }

  protected showMoreReviews(): void {
    this.reviewsShown.update((n) => n + REVIEWS_PAGE_SIZE);
  }

  protected retry(): void {
    this.reload.update((n) => n + 1);
  }
}

function notFound(): ApiError {
  return new ApiError(404, 'NOT_FOUND', 'Show not found in this theatre');
}
