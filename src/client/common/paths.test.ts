import { expect, it } from 'vitest';
import { agendaPath, bookingDayOf } from './paths.js';

it('agendaPath is Hoje for today and the week of the date otherwise', () => {
  expect(agendaPath('2026-12-02', '2026-12-02')).toBe('/');
  expect(agendaPath('2026-12-03', '2026-12-02')).toBe('/semana?de=2026-12-03');
  expect(agendaPath('2026-12-17', '2026-12-02')).toBe('/semana?de=2026-12-17');
  expect(agendaPath('2025-03-04', '2026-12-02')).toBe('/semana?de=2025-03-04');
});

it('bookingDayOf reads a real date from the opener, and nothing else (criterion 19)', () => {
  expect(bookingDayOf({ from: '/mes/dia?dia=2026-12-23', day: '2026-12-23' })).toBe('2026-12-23');
  expect(bookingDayOf({ from: '/' })).toBeUndefined();
  expect(bookingDayOf(null)).toBeUndefined();
  expect(bookingDayOf(undefined)).toBeUndefined();
  expect(bookingDayOf({ day: '2026-02-30' })).toBeUndefined();
  expect(bookingDayOf({ day: 20261223 })).toBeUndefined();
});
