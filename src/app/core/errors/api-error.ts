import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetail } from '../api/models';

/**
 * Errore applicativo normalizzato. L'interceptor converte ogni HttpErrorResponse in un ApiError,
 * così i componenti non devono conoscere il formato della risposta del backend.
 */
export class ApiError extends Error {
  constructor(
    /** Status HTTP; 0 se il backend non è raggiungibile. */
    readonly status: number,
    /** Codice stabile del backend (ErrorCode), usato come chiave di traduzione. */
    readonly code: string | null,
    /** Messaggio tecnico del backend, in inglese: solo per log e debug. */
    readonly detail: string | null,
    /** Errori di validazione per campo (solo per 400). */
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(detail ?? `HTTP ${status}`);
    this.name = 'ApiError';
  }

  static from(response: HttpErrorResponse): ApiError {
    const body = isProblemDetail(response.error) ? response.error : null;
    return new ApiError(
      response.status,
      body?.code ?? null,
      body?.detail ?? (response.status === 0 ? 'Network error' : response.message),
      body?.errors ?? {},
    );
  }

  is(code: string): boolean {
    return this.code === code;
  }
}

function isProblemDetail(value: unknown): value is ProblemDetail {
  return typeof value === 'object' && value !== null && 'status' in value;
}
