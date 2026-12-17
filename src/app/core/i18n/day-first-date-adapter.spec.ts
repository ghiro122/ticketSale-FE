import { TestBed } from '@angular/core/testing';
import { MAT_DATE_LOCALE } from '@angular/material/core';
import { DayFirstDateAdapter } from './day-first-date-adapter';

describe('DayFirstDateAdapter', () => {
  let adapter: DayFirstDateAdapter;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [DayFirstDateAdapter, { provide: MAT_DATE_LOCALE, useValue: 'it-IT' }],
    });
    adapter = TestBed.inject(DayFirstDateAdapter);
  });

  it('legge le date scritte con il giorno prima del mese', () => {
    const date = adapter.parse('25/12/2026', null)!;
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 11, 25]);
    const short = adapter.parse('3.4.27', null)!;
    expect([short.getFullYear(), short.getMonth(), short.getDate()]).toEqual([2027, 3, 3]);
  });

  it('rifiuta le date impossibili', () => {
    expect(adapter.isValid(adapter.parse('31/02/2026', null)!)).toBe(false);
  });
});
