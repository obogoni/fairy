import { expect, it } from 'vitest';
import { dayLabel, formatPhone, formDay, longDate, shortDate, summaryLine } from './format.js';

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
    'Qui, 10/12, 14:30 – 15:30 · Clínica Bela Vista',
  );
  expect(summaryLine({ ...base, start: '', minutes: 60 })).toBeNull();
  expect(summaryLine({ ...base, start: '14:30', minutes: 60, workplace: undefined })).toBeNull();
});

it('formatPhone shows stored digits the Brazilian way', () => {
  expect(formatPhone('11987654321')).toBe('(11) 98765-4321');
  expect(formatPhone('1134567890')).toBe('(11) 3456-7890');
});
