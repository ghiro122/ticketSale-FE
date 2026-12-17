// Tipi che rispecchiano i DTO del backend (package dto.request e dto.response).
// Gli istanti (java.time.Instant) arrivano come stringhe ISO-8601 in UTC,
// i BigDecimal come numeri JSON.

export type Role = 'USER' | 'THEATRE_ADMIN' | 'SUPER_ADMIN';
export type SeatStatus = 'FREE' | 'LOCKED' | 'SOLD';
export type BookingStatus = 'PENDING' | 'PAID' | 'CANCELLED';
export type TicketStatus = 'VALID' | 'CANCELLED';
export type PerformanceStatus = 'SCHEDULED' | 'CANCELLED';

/** Istante ISO-8601, per esempio "2026-12-10T20:30:00Z". */
export type IsoInstant = string;
/** Data ISO-8601 senza ora, per esempio "2026-12-10". */
export type IsoDate = string;

// ---------- Autenticazione e account ----------

export interface UserResponse {
  id: number;
  email: string;
  fullName: string;
  role: Role;
  /** Valorizzato solo per THEATRE_ADMIN. */
  theatreId: number | null;
}

export interface AuthResponse {
  token: string;
  expiresAt: IsoInstant;
  user: UserResponse;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
}

export interface UpdateProfileRequest {
  fullName: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// ---------- Catalogo ----------

export interface TheatreResponse {
  id: number;
  name: string;
  slug: string;
  city: string | null;
  description: string | null;
  logoUrl: string | null;
  /** Colore nel formato #RRGGBB. */
  primaryColor: string | null;
  active: boolean;
}

export interface PerformanceResponse {
  id: number;
  showId: number;
  showTitle: string;
  hallId: number;
  hallName: string;
  startsAt: IsoInstant;
  basePrice: number;
  status: PerformanceStatus;
}

export interface ShowResponse {
  id: number;
  theatreId: number;
  title: string;
  description: string | null;
  genre: string | null;
  imageUrl: string | null;
  durationMinutes: number;
  active: boolean;
  /** Repliche future; assente se l'endpoint non le include. */
  performances?: PerformanceResponse[];
}

export interface ShowFilters {
  genre?: string;
  from?: IsoInstant;
  to?: IsoInstant;
}

// ---------- Posti, blocchi e acquisto ----------

export interface SeatResponse {
  /** Id del posto fisico: è quello da inviare in seatIds. */
  seatId: number;
  row: string;
  number: number;
  accessible: boolean;
  status: SeatStatus;
  /** True se il posto è bloccato dall'utente autenticato che fa la richiesta. */
  lockedByMe: boolean;
  /** Scadenza del blocco, presente solo se lockedByMe. */
  lockedUntil?: IsoInstant;
}

export interface SeatSelectionRequest {
  seatIds: number[];
}

export interface LockResponse {
  seats: SeatResponse[];
  lockedUntil: IsoInstant;
}

export interface TicketResponse {
  id: number;
  /** UUID del biglietto: è il contenuto del QR code. */
  code: string;
  bookingId: number;
  performanceId: number;
  showId: number;
  theatreName: string;
  theatreSlug: string;
  showTitle: string;
  hallName: string;
  startsAt: IsoInstant;
  row: string;
  number: number;
  price: number;
  status: TicketStatus;
}

export interface BookingResponse {
  id: number;
  status: BookingStatus;
  totalAmount: number;
  createdAt: IsoInstant;
  tickets: TicketResponse[];
}

// ---------- Recensioni ----------

export interface FeedbackRequest {
  rating: number;
  comment?: string;
}

export interface FeedbackResponse {
  id: number;
  showId: number;
  rating: number;
  comment: string | null;
  authorName: string;
  createdAt: IsoInstant;
}

export interface ShowFeedbackResponse {
  /** Null se lo spettacolo non ha ancora recensioni. */
  averageRating: number | null;
  totalCount: number;
  feedbacks: FeedbackResponse[];
}

// ---------- Admin teatro ----------

export interface HallRequest {
  name: string;
}

export interface HallResponse {
  id: number;
  theatreId: number;
  name: string;
}

export interface HallSeatResponse {
  id: number;
  row: string;
  number: number;
  accessible: boolean;
  enabled: boolean;
}

export interface GenerateSeatsRequest {
  rows: number;
  seatsPerRow: number;
}

export interface UpdateSeatsRequest {
  seatIds: number[];
  accessible?: boolean;
  enabled?: boolean;
}

export interface ShowRequest {
  title: string;
  description?: string | null;
  genre?: string | null;
  imageUrl?: string | null;
  durationMinutes: number;
  active?: boolean;
}

export interface PerformanceRequest {
  showId: number;
  hallId: number;
  startsAt: IsoInstant;
  basePrice: number;
}

export interface PerformanceOccupancyResponse {
  performanceId: number;
  showTitle: string;
  startsAt: IsoInstant;
  totalSeats: number;
  soldSeats: number;
  occupancyPercent: number;
}

export interface DailySalesResponse {
  date: IsoDate;
  ticketsSold: number;
}

export interface ShowRatingResponse {
  showId: number;
  title: string;
  averageRating: number;
  ratingsCount: number;
}

export interface DashboardResponse {
  revenue: number;
  occupancy: PerformanceOccupancyResponse[];
  dailySales: DailySalesResponse[];
  showRatings: ShowRatingResponse[];
}

// ---------- Super admin ----------

export interface TheatreRequest {
  name: string;
  slug: string;
  city?: string | null;
  description?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  active?: boolean;
}

// ---------- Errori ----------

/** Corpo di errore RFC 7807 restituito dal backend, con il campo "code" aggiunto. */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status: number;
  detail?: string;
  instance?: string;
  code?: string;
  /** Solo per gli errori di validazione (400): campo -> messaggio. */
  errors?: Record<string, string>;
}
