import { expect, it } from 'vitest';
import {
  bookingDay,
  changeLine,
  dayLabel,
  editDay,
  formatPhone,
  formDay,
  longDate,
  shortDate,
  summaryLine,
  summaryParts,
  weekdayDay,
} from './format.js';

it('dayLabel names yesterday, today, tomorrow and other dates', () => {
  const today = '2026-12-02';
  expect(dayLabel('2026-12-01', today)).toBe('Ontem');
  expect(dayLabel('2026-12-02', today)).toBe('Hoje');
  expect(dayLabel('2026-12-03', today)).toBe('Amanhã');
  expect(dayLabel('2026-12-10', today)).toBeNull();
  expect(dayLabel('2027-01-01', '2026-12-31')).toBe('Amanhã');
  expect(longDate('2026-12-02')).toBe('Quarta, 2 de dezembro');
  expect(longDate('2026-11-30')).toBe('Segunda, 30 de novembro');
  expect(shortDate('2026-12-10')).toBe('Qui, 10/12');
  expect(formDay('2026-12-10', today)).toBe('Qui, 10/12');
  expect(formDay('2026-12-03', today)).toBe('Amanhã');
  // The form names yesterday by its date: only the day list says "Ontem".
  expect(formDay('2026-12-01', today)).toBe('Ter, 01/12');
});

it('summaryLine shows day, time range and place', () => {
  const base = { day: '2026-12-02', today: '2026-12-02', workplace: 'Clínica Bela Vista' };
  expect(summaryLine({ ...base, start: '14:30', minutes: 60 })).toBe(
    'Hoje, 14:30 – 15:30 · Clínica Bela Vista',
  );
  expect(summaryLine({ ...base, start: '23:30', minutes: 90 })).toBe(
    'Hoje, 23:30 – 01:00 · Clínica Bela Vista',
  );
  expect(summaryLine({ ...base, day: '2026-12-10', start: '14:30', minutes: 60 })).toBe(
    'Quinta, 10 dez · 14:30 – 15:30 · Clínica Bela Vista',
  );
  expect(summaryLine({ ...base, start: '', minutes: 60 })).toBeNull();
  expect(summaryLine({ ...base, start: '14:30', minutes: 60, workplace: undefined })).toBeNull();
});

it('formatPhone shows stored digits the Brazilian way', () => {
  expect(formatPhone('11987654321')).toBe('(11) 98765-4321');
  expect(formatPhone('1134567890')).toBe('(11) 3456-7890');
});

it('editDay names another day by weekday, date and month', () => {
  expect(editDay('2026-12-01')).toBe('Ter, 1 dez');
  expect(editDay('2026-11-30')).toBe('Seg, 30 nov');
  expect(editDay('2027-01-09')).toBe('Sáb, 9 jan');
  expect(editDay('2026-05-17')).toBe('Dom, 17 mai');
});

it('changeLine says what moved, and nothing when only the name or the length changed', () => {
  const odonto = 'odonto';
  const stored = { day: '2026-11-30', start: '11:30', workplaceId: odonto };
  // Moved to Tuesday at the same time and place.
  expect(changeLine(stored, { ...stored, day: '2026-12-01' }, 'Odonto Centro')).toBe(
    'Era seg 30, 11:30 → agora ter 1, 11:30 · Odonto Centro',
  );
  // Only the start.
  expect(changeLine(stored, { ...stored, start: '14:00' }, 'Odonto Centro')).toBe(
    'Era seg 30, 11:30 → agora seg 30, 14:00 · Odonto Centro',
  );
  // Only the place: the same day and time on both sides, with the new place.
  expect(changeLine(stored, { ...stored, workplaceId: 'bela' }, 'Clínica Bela Vista')).toBe(
    'Era seg 30, 11:30 → agora seg 30, 11:30 · Clínica Bela Vista',
  );
  // A name or a length leaves the day, the start and the place as stored: no line.
  expect(changeLine(stored, { ...stored }, 'Odonto Centro')).toBeNull();
  // Not yet chosen: no line until it can say it.
  expect(
    changeLine(stored, { ...stored, start: '', day: '2026-12-01' }, 'Odonto Centro'),
  ).toBeNull();
  expect(changeLine(stored, { ...stored, workplaceId: null }, undefined)).toBeNull();
});

it('the booking form names other days by weekday, date and month', () => {
  const today = '2026-11-30';
  const line = (day: string) =>
    summaryLine({ day, today, start: '15:00', minutes: 60, workplace: 'Odonto Centro' });
  // The day pill: AppointmentFields shows "Hoje" and "Amanhã" itself, and editDay for the rest.
  expect(editDay('2026-12-03')).toBe('Qui, 3 dez');
  expect(editDay('2027-01-01')).toBe('Sex, 1 jan');
  expect(bookingDay('2026-12-03')).toBe('Quinta, 3 dez');
  expect(bookingDay('2027-01-01')).toBe('Sexta, 1 jan');
  expect(line('2026-12-03')).toBe('Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro');
  expect(line('2026-11-30')).toBe('Hoje, 15:00 – 16:00 · Odonto Centro');
  expect(line('2026-12-01')).toBe('Amanhã, 15:00 – 16:00 · Odonto Centro');
  expect(line('2027-01-01')).toBe('Sexta, 1 jan · 15:00 – 16:00 · Odonto Centro');
  // The day, set in bold, and the rest.
  expect(
    summaryParts({
      day: '2026-12-03',
      today,
      start: '15:00',
      minutes: 60,
      workplace: 'Odonto Centro',
    }),
  ).toEqual({ day: 'Quinta, 3 dez', rest: ' · 15:00 – 16:00 · Odonto Centro' });
});

it('weekdayDay names a day by its short weekday and date, in lower case', () => {
  expect(weekdayDay('2026-11-30')).toBe('seg 30');
  expect(weekdayDay('2026-12-27')).toBe('dom 27');
  expect(weekdayDay('2027-01-02')).toBe('sáb 2');
});
