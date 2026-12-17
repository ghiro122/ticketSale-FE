import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from './api-url';
import {
  BookingResponse,
  FeedbackRequest,
  FeedbackResponse,
  LockResponse,
  TicketResponse,
} from './models';

/** Endpoint dello spettatore: blocchi, acquisto, biglietti e recensioni. */
@Injectable({ providedIn: 'root' })
export class BookingApi {
  private readonly http = inject(HttpClient);

  lockSeats(performanceId: number, seatIds: number[]): Observable<LockResponse> {
    return this.http.post<LockResponse>(`${API_URL}/performances/${performanceId}/locks`, {
      seatIds,
    });
  }

  /** Libera tutti i posti bloccati dall'utente per la replica. */
  releaseSeats(performanceId: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/performances/${performanceId}/locks`);
  }

  /**
   * Acquisto dei posti bloccati. La stessa idempotencyKey va riusata se si ritenta
   * la stessa richiesta: il backend restituisce la prenotazione già creata.
   */
  checkout(
    performanceId: number,
    seatIds: number[],
    idempotencyKey: string,
  ): Observable<BookingResponse> {
    const headers = new HttpHeaders({ 'Idempotency-Key': idempotencyKey });
    return this.http.post<BookingResponse>(
      `${API_URL}/performances/${performanceId}/bookings`,
      { seatIds },
      { headers },
    );
  }

  listBookings(): Observable<BookingResponse[]> {
    return this.http.get<BookingResponse[]>(`${API_URL}/me/bookings`);
  }

  listTickets(): Observable<TicketResponse[]> {
    return this.http.get<TicketResponse[]>(`${API_URL}/me/tickets`);
  }

  cancelTicket(ticketId: number): Observable<TicketResponse> {
    return this.http.post<TicketResponse>(`${API_URL}/tickets/${ticketId}/cancel`, {});
  }

  /** Recensioni scritte dall'utente: servono a sapere quali spettacoli ha già recensito. */
  listMyFeedback(): Observable<FeedbackResponse[]> {
    return this.http.get<FeedbackResponse[]>(`${API_URL}/me/feedback`);
  }

  createFeedback(showId: number, request: FeedbackRequest): Observable<FeedbackResponse> {
    return this.http.post<FeedbackResponse>(`${API_URL}/shows/${showId}/feedback`, request);
  }
}
