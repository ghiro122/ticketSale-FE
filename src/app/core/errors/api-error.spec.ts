import { HttpErrorResponse } from '@angular/common/http';
import { ApiError } from './api-error';

describe('ApiError.from', () => {
  it('legge codice, dettaglio ed errori di campo dal ProblemDetail', () => {
    const response = new HttpErrorResponse({
      status: 400,
      error: {
        status: 400,
        detail: 'Validation failed',
        code: 'VALIDATION_FAILED',
        errors: { email: 'must be a well-formed email address' },
      },
    });
    const error = ApiError.from(response);
    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(error.fieldErrors).toEqual({ email: 'must be a well-formed email address' });
  });

  it('gestisce una risposta senza corpo (backend irraggiungibile)', () => {
    const error = ApiError.from(new HttpErrorResponse({ status: 0 }));
    expect(error.status).toBe(0);
    expect(error.code).toBeNull();
    expect(error.fieldErrors).toEqual({});
  });
});
