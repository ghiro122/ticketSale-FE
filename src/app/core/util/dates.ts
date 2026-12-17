/**
 * I teatri sono in Italia: date e orari si mostrano sempre nel fuso di Roma,
 * qualunque sia il fuso del browser. Il backend lavora in UTC (Instant).
 */
export const THEATRE_TIME_ZONE = 'Europe/Rome';

/** Converte una data del calendario (yyyy-mm-dd) nell'istante di inizio giornata, in ISO UTC. */
export function startOfDayIso(date: Date): string {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0).toISOString();
}

/** Come startOfDayIso ma per la fine della giornata (23:59:59.999). */
export function endOfDayIso(date: Date): string {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999).toISOString();
}

/** Data del calendario nel formato yyyy-mm-dd (per i query param), senza conversioni di fuso. */
export function toDateParam(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Interpreta un query param yyyy-mm-dd come data locale; null se non valido. */
export function fromDateParam(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getMonth() === m - 1 ? date : null;
}

/** Parti della data e dell'ora "da muro" in un fuso orario. */
function wallClockIn(timeZone: string, instant: number) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

/** Scarto in millisecondi tra l'ora del fuso e UTC in un dato istante (Roma: +1h o +2h). */
function zoneOffset(timeZone: string, instant: number): number {
  const w = wallClockIn(timeZone, instant);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/**
 * Istante (ISO UTC) corrispondente a un giorno del calendario e a un orario "HH:mm" nel fuso
 * del teatro, qualunque sia il fuso del browser. Esempio: 25/12/2026 alle 20:30 a Roma
 * → "2026-12-25T19:30:00.000Z". Gestisce il cambio dell'ora legale.
 */
export function zonedDateTimeToIso(
  date: Date,
  time: string,
  timeZone: string = THEATRE_TIME_ZONE,
): string {
  const [hour, minute] = time.split(':').map(Number);
  const wall = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute);
  // Primo tentativo con lo scarto di quel momento, poi correzione se cade a cavallo del cambio d'ora
  let instant = wall - zoneOffset(timeZone, wall);
  instant = wall - zoneOffset(timeZone, instant);
  return new Date(instant).toISOString();
}

/**
 * Operazione inversa: dall'istante ISO al giorno del calendario (come Date locale a mezzanotte,
 * adatto al datepicker) e all'orario "HH:mm" nel fuso del teatro.
 */
export function isoToZonedParts(
  iso: string,
  timeZone: string = THEATRE_TIME_ZONE,
): { date: Date; time: string } {
  const w = wallClockIn(timeZone, Date.parse(iso));
  const pad = (n: number) => String(n).padStart(2, '0');
  return { date: new Date(w.year, w.month - 1, w.day), time: `${pad(w.hour)}:${pad(w.minute)}` };
}
