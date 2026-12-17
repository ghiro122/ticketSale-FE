import { Observable, OperatorFunction, catchError, map, of, startWith } from 'rxjs';

/**
 * Stato di un caricamento asincrono, pensato per i template:
 * @switch (state().status) { @case ('loading') ... @case ('error') ... @case ('ok') ... }
 */
export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T }
  | { status: 'error'; error: unknown };

export const LOADING: LoadState<never> = { status: 'loading' };

/**
 * Trasforma una chiamata HTTP in un flusso di LoadState: emette subito "loading",
 * poi "ok" con i dati oppure "error". L'errore non interrompe il flusso esterno,
 * quindi lo si può usare dentro uno switchMap che ricarica al cambio dei parametri.
 */
export function toLoadState<T>(): OperatorFunction<T, LoadState<T>> {
  return (source: Observable<T>) =>
    source.pipe(
      map((data): LoadState<T> => ({ status: 'ok', data })),
      catchError((error: unknown) => of<LoadState<T>>({ status: 'error', error })),
      startWith<LoadState<T>>(LOADING),
    );
}
