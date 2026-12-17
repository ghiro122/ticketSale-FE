import { isoToZonedParts, zonedDateTimeToIso } from './dates';

describe('date nel fuso del teatro', () => {
  it('converte l’ora di Roma in UTC con l’ora solare e con quella legale', () => {
    expect(zonedDateTimeToIso(new Date(2026, 11, 25), '20:30')).toBe('2026-12-25T19:30:00.000Z');
    expect(zonedDateTimeToIso(new Date(2026, 6, 10), '21:00')).toBe('2026-07-10T19:00:00.000Z');
  });

  it('gestisce il giorno del passaggio all’ora legale', () => {
    // 29 marzo 2026: alle 02:00 gli orologi passano alle 03:00
    expect(zonedDateTimeToIso(new Date(2026, 2, 29), '01:30')).toBe('2026-03-29T00:30:00.000Z');
    expect(zonedDateTimeToIso(new Date(2026, 2, 29), '20:00')).toBe('2026-03-29T18:00:00.000Z');
  });

  it('ricava giorno e ora di Roma da un istante', () => {
    const { date, time } = isoToZonedParts('2026-12-31T23:30:00Z');
    // A Roma è già il 1° gennaio
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2027, 0, 1]);
    expect(time).toBe('00:30');
  });

  it('andata e ritorno restituiscono lo stesso istante', () => {
    const iso = '2026-10-25T18:45:00.000Z';
    const { date, time } = isoToZonedParts(iso);
    expect(zonedDateTimeToIso(date, time)).toBe(iso);
  });
});
