import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { ShowResponse } from '../../core/api/models';
import { DateTimePipe } from '../../shared/pipes/date-time';
import { MoneyPipe } from '../../shared/pipes/money';
import { PluralKeyPipe } from '../../shared/pipes/plural-key';
import { ShowImage } from './show-image';

/** Scheda di uno spettacolo nel catalogo: prossima replica, numero di date e prezzo minimo. */
@Component({
  selector: 'app-show-card',
  imports: [
    RouterLink,
    MatCardModule,
    MatChipsModule,
    MatIconModule,
    TranslocoPipe,
    DateTimePipe,
    MoneyPipe,
    ShowImage,
    PluralKeyPipe,
  ],
  template: `
    <a class="card-link" [routerLink]="['/t', slug(), 'shows', show().id]">
      <mat-card appearance="outlined" class="show-card">
        <app-show-image [show]="show()" />
        <mat-card-content>
          <h3>{{ show().title }}</h3>
          <p class="meta muted">
            @if (show().genre) {
              <span>{{ show().genre }}</span> ·
            }
            <span>{{ 'show.duration' | transloco: { minutes: show().durationMinutes } }}</span>
          </p>
          @if (next(); as next) {
            <p class="next">
              <mat-icon inline aria-hidden="true">event</mat-icon>
              {{ next.startsAt | dateTime: 'date' }} · {{ next.startsAt | dateTime: 'time' }}
            </p>
          }
          <p class="footer">
            <span class="muted">{{ 'show.performancesCount' | pluralKey: count() | transloco: { count: count() } }}</span>
            @if (minPrice() !== null) {
              <strong>{{ 'show.fromPrice' | transloco: { price: (minPrice() | money) } }}</strong>
            }
          </p>
        </mat-card-content>
      </mat-card>
    </a>
  `,
  styleUrl: './show-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShowCard {
  readonly show = input.required<ShowResponse>();
  readonly slug = input.required<string>();

  private readonly performances = computed(() => this.show().performances ?? []);
  protected readonly next = computed(() => this.performances()[0] ?? null);
  protected readonly count = computed(() => this.performances().length);
  protected readonly minPrice = computed(() => {
    const prices = this.performances().map((p) => p.basePrice);
    return prices.length ? Math.min(...prices) : null;
  });
}
