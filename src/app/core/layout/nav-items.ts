import { Role } from '../api/models';

export interface NavItem {
  /** Chiave di traduzione dell'etichetta. */
  label: string;
  icon: string;
  link: string;
  /** Match esatto del link per evidenziare la voce attiva. */
  exact?: boolean;
}

/** Voci di navigazione per ruolo (null = visitatore non autenticato). */
export function navItemsFor(role: Role | null): NavItem[] {
  switch (role) {
    case 'THEATRE_ADMIN':
      return [
        { label: 'nav.dashboard', icon: 'monitoring', link: '/admin', exact: true },
        { label: 'nav.halls', icon: 'event_seat', link: '/admin/halls' },
        { label: 'nav.shows', icon: 'theater_comedy', link: '/admin/shows' },
        { label: 'nav.performances', icon: 'calendar_month', link: '/admin/performances' },
      ];
    case 'SUPER_ADMIN':
      return [{ label: 'nav.manageTheatres', icon: 'domain', link: '/superadmin', exact: true }];
    case 'USER':
      return [
        { label: 'nav.theatres', icon: 'theaters', link: '/', exact: true },
        { label: 'nav.myTickets', icon: 'confirmation_number', link: '/account/tickets' },
        { label: 'nav.myBookings', icon: 'receipt_long', link: '/account/bookings' },
      ];
    default:
      return [{ label: 'nav.theatres', icon: 'theaters', link: '/', exact: true }];
  }
}
