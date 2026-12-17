import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { take } from 'rxjs';

/**
 * Il titolo delle rotte è una chiave di traduzione: qui diventa "TicketSale · <titolo tradotto>".
 * Le pagine con un titolo dinamico (per esempio il nome di uno spettacolo) lo impostano da sé.
 */
@Injectable({ providedIn: 'root' })
export class TranslatedTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly transloco = inject(TranslocoService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const key = this.buildTitle(snapshot);
    if (!key) {
      this.title.setTitle('TicketSale');
      return;
    }
    // selectTranslate aspetta il caricamento del file di traduzione al primo avvio
    this.transloco
      .selectTranslate(key)
      .pipe(take(1))
      .subscribe((text) => this.title.setTitle(`TicketSale · ${text}`));
  }
}
