import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import {
  BarController,
  BarElement,
  CategoryScale,
  ChartConfiguration,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { DailySalesResponse } from '../../../core/api/models';
import { LanguageService } from '../../../core/i18n/language';

/**
 * Biglietti venduti al giorno: una sola serie, quindi nessuna legenda; il colore è quello
 * del teatro (passato dal padre). Il tooltip mostra data completa e valore.
 * Si registrano solo i componenti di Chart.js usati, per contenere il peso del bundle.
 */
@Component({
  selector: 'app-sales-chart',
  imports: [BaseChartDirective],
  providers: [provideCharts({ registerables: [BarController, BarElement, CategoryScale, LinearScale, Tooltip] })],
  template: `<canvas baseChart type="bar" [data]="data()" [options]="options()" role="img" [attr.aria-label]="label()"></canvas>`,
  styles: `
    :host { display: block; position: relative; height: 260px; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalesChart {
  private readonly language = inject(LanguageService);
  private readonly transloco = inject(TranslocoService);

  readonly sales = input.required<DailySalesResponse[]>();
  readonly color = input.required<string>();
  /** Descrizione accessibile del grafico (la tabella equivalente è nel padre). */
  readonly label = input('');

  private readonly formatters = computed(() => {
    const locale = this.language.locale();
    // Le date del backend sono giorni del calendario: si formattano in UTC per non spostarle
    return {
      short: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      long: new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
    };
  });

  protected readonly data = computed<ChartConfiguration<'bar'>['data']>(() => ({
    labels: this.sales().map((d) => this.formatters().short.format(new Date(`${d.date}T00:00:00Z`))),
    datasets: [
      {
        data: this.sales().map((d) => d.ticketsSold),
        backgroundColor: this.color(),
        hoverBackgroundColor: this.color(),
        borderRadius: { topLeft: 4, topRight: 4 },
        borderSkipped: 'bottom',
        maxBarThickness: 18,
        categoryPercentage: 0.8,
        barPercentage: 0.9,
      },
    ],
  }));

  protected readonly options = computed<ChartConfiguration<'bar'>['options']>(() => {
    const sales = this.sales();
    const long = this.formatters().long;
    // Dipendenza dalla lingua attiva, per ritradurre il tooltip al cambio di lingua
    this.language.current();
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          displayColors: false,
          callbacks: {
            title: (items) => long.format(new Date(`${sales[items[0].dataIndex].date}T00:00:00Z`)),
            label: (item) =>
              this.transloco.translate(
                `admin.dashboard.ticketsTooltip.${item.parsed.y === 1 ? 'one' : 'other'}`,
                { count: item.parsed.y },
              ),
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { color: 'rgba(0,0,0,0.2)' },
          ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8, color: '#5f5f6b' },
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: 'rgba(0,0,0,0.06)' },
          ticks: { precision: 0, maxTicksLimit: 5, color: '#5f5f6b' },
        },
      },
    };
  });
}
