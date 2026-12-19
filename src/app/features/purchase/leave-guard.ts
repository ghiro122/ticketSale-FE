import { CanDeactivateFn } from '@angular/router';
import { SeatSelectionPage } from './seat-selection-page';

/** Chiede conferma prima di lasciare la pagina con dei posti bloccati. */
export const seatSelectionLeaveGuard: CanDeactivateFn<SeatSelectionPage> = (component) =>
  component.canLeave();
