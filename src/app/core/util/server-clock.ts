import { Injectable, signal } from '@angular/core';

/**
 * Stima la differenza tra l'orologio del server e quello del browser.
 *
 * La scadenza di un blocco (lockedUntil) è calcolata dal server: se l'orologio del PC
 * dell'utente è avanti o indietro di qualche minuto, un conto alla rovescia basato su
 * Date.now() sarebbe sbagliato. L'header HTTP "Date" di ogni risposta del backend dà
 * l'ora del server (con precisione al secondo), da cui si ricava lo scarto.
 */
@Injectable({ providedIn: 'root' })
export class ServerClock {
  /** Millisecondi da aggiungere a Date.now() per ottenere l'ora del server. */
  private readonly offset = signal(0);

  /** Aggiorna la stima a partire dall'header Date di una risposta appena ricevuta. */
  update(dateHeader: string | null): void {
    if (!dateHeader) return;
    const serverTime = Date.parse(dateHeader);
    if (Number.isNaN(serverTime)) return;
    // L'header ha precisione al secondo: si usa il punto medio del secondo
    const estimate = serverTime + 500 - Date.now();
    // Sotto i due secondi lo scarto non è significativo e si evitano oscillazioni
    this.offset.set(Math.abs(estimate) < 2000 ? 0 : estimate);
  }

  /** Ora corrente secondo il server, in millisecondi. */
  now(): number {
    return Date.now() + this.offset();
  }
}
