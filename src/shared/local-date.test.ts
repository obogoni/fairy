import { expect, it } from 'vitest';
import { addDays, daysBetween, parseDay, todayIn } from './local-date.js';

it("todayIn picks the calendar date in the tenant's zone", () => {
  const early = new Date('2026-12-03T01:30:00Z');
  expect(todayIn('America/Sao_Paulo', early)).toBe('2026-12-02');
  expect(todayIn('America/Noronha', early)).toBe('2026-12-02');
  expect(todayIn('America/Sao_Paulo', new Date('2026-12-03T03:30:00Z'))).toBe('2026-12-03');
  expect(todayIn('America/Rio_Branco', new Date('2026-12-03T04:59:00Z'))).toBe('2026-12-02');
  // Tomorrow and yesterday step one calendar day across month and year ends.
  expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(daysBetween('2026-12-01', '2027-01-11')).toBe(41);
  expect(daysBetween('2026-12-03', '2026-12-02')).toBe(-1);
});

it('parseDay accepts only real calendar dates', () => {
  expect(parseDay('2026-12-10')).toBe('2026-12-10');
  expect(parseDay('2028-02-29')).toBe('2028-02-29');
  for (const value of ['2026-02-30', 'ontem', '2026-13-01', '2026-12-1', '', null, undefined]) {
    expect(parseDay(value), String(value)).toBeUndefined();
  }
});
