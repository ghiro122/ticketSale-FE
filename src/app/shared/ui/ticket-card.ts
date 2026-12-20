import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { QRCodeComponent } from 'angularx-qrcode';
import { TicketResponse } from '../../core/api/models';
import { DateTimePipe } from '../pipes/date-time';
import { MoneyPipe } from '../pipes/money';

/**
 * Biglietto: spettacolo, data, posto e QR code con il codice univoco (UUID) generato dal backend.
 * Il QR è prodotto nel browser: all'ingresso il personale lo legge e verifica il codice.
 * Eventuali azioni (es. "Annulla") si inseriscono con <div actions>...</div>.
 */
@Component({
  selector: 'app-ticket-card',
  imports: [MatIconModule, TranslocoPipe, DateTimePipe, MoneyPipe, QRCodeComponent],
  template: `
    <article class="ticket" [class.cancelled]="cancelled()">
      <div class="info">
        <p class="theatre">{{ ticket().theatreName }}</p>
        <h3>{{ ticket().showTitle }}</h3>
        <p class="when capitalize">
          <mat-icon inline aria-hidden="true">event</mat-icon>
          {{ ticket().startsAt | dateTime: 'longDate' }} · {{ ticket().startsAt | dateTime: 'time' }}
        </p>
        <dl class="details">
          <div><dt>{{ 'ticket.hall' | transloco }}</dt><dd>{{ ticket().hallName }}</dd></div>
          <div><dt>{{ 'ticket.row' | transloco }}</dt><dd>{{ ticket().row }}</dd></div>
          <div><dt>{{ 'ticket.seat' | transloco }}</dt><dd>{{ ticket().number }}</dd></div>
          <div><dt>{{ 'ticket.price' | transloco }}</dt><dd>{{ ticket().price | money }}</dd></div>
        </dl>
        @if (cancelled()) {
          <p class="status">{{ 'ticket.cancelled' | transloco }}</p>
        }
        <ng-content select="[actions]" />
      </div>
      <div class="qr">
        @if (!cancelled()) {
          <qrcode
            [qrdata]="ticket().code"
            [width]="140"
            [margin]="1"
            errorCorrectionLevel="M"
            elementType="svg"
            [ariaLabel]="'ticket.qrLabel' | transloco"
          />
        } @else {
          <mat-icon class="void" aria-hidden="true">block</mat-icon>
        }
        <code [title]="ticket().code">{{ shortCode() }}</code>
      </div>
    </article>
  `,
  styleUrl: './ticket-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketCard {
  readonly ticket = input.required<TicketResponse>();

  protected readonly cancelled = computed(() => this.ticket().status === 'CANCELLED');
  /** Le prime cifre del codice, leggibili a voce in caso di QR illeggibile. */
  protected readonly shortCode = computed(() => this.ticket().code.slice(0, 8).toUpperCase());
}
