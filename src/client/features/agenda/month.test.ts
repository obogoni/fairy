import { expect, it } from 'vitest';
import type { Appointment } from '../../../shared/appointment.js';
import {
  addMonths,
  monthAsked,
  monthOnDesktop,
  monthRange,
  monthSteps,
  monthTitle,
  monthWeeks,
  shadeOf,
} from './month.js';

let serial = 0;

/** A scheduled appointment of 60 minutes at 09:00 on `localDate`. */
function on(localDate: string, overrides: Partial<Appointment> = {}): Appointment {
  serial += 1;
  return {
    id: `00000000-0000-7000-8000-${String(serial).padStart(12, '0')}`,
    workplaceId: '00000000-0000-7000-8000-00000000000a',
    patientName: `Paciente ${String(serial)}`,
    patientPhone: null,
    localDate,
    localStart: '09:00',
    durationMinutes: 60,
    status: 'scheduled',
    ...overrides,
  };
}

function many(localDate: string, count: number): Appointment[] {
  return Array.from({ length: count }, () => on(localDate));
}

/** The grid as dates, `.` where a cell is empty. */
function dates(weeks: ReturnType<typeof monthWeeks>): string[] {
  return weeks.map((week) =>
    week.map((cell) => (cell === null ? '.' : String(cell.date))).join(' '),
  );
}

it('monthAsked reads a month and falls back to the month of today (criterion 8)', () => {
  expect(monthAsked('2027-02', '2026-12-16')).toBe('2027-02');
  expect(monthAsked(null, '2026-12-16')).toBe('2026-12');
  expect(monthAsked(undefined, '2026-12-16')).toBe('2026-12');
  expect(monthAsked('2026-13', '2026-12-16')).toBe('2026-12');
  expect(monthAsked('2026-00', '2026-12-16')).toBe('2026-12');
  expect(monthAsked('2026-12-01', '2026-12-16')).toBe('2026-12');
  expect(monthAsked('abc', '2026-12-16')).toBe('2026-12');
});

it('addMonths crosses years both ways', () => {
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2027-01', -1)).toBe('2026-12');
  expect(addMonths('2026-06', -18)).toBe('2024-12');
});

it('monthRange reads the 1st to the last day, leap years included', () => {
  expect(monthRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  expect(monthRange('2027-02')).toEqual({ from: '2027-02-01', to: '2027-02-28' });
  expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  expect(monthRange('2026-11')).toEqual({ from: '2026-11-01', to: '2026-11-30' });
});

it('monthSteps moves one month at a time (criterion 6)', () => {
  expect(monthSteps('2026-12')).toEqual({ previous: '/mes?de=2026-11', next: '/mes?de=2027-01' });
});

it('monthTitle gives the year over the month name (criterion 6)', () => {
  expect(monthTitle('2026-12')).toEqual({ year: '2026', name: 'Dezembro' });
  expect(monthTitle('2027-01')).toEqual({ year: '2027', name: 'Janeiro' });
  expect(monthTitle('2027-03')).toEqual({ year: '2027', name: 'Março' });
});

it('monthWeeks lays the month out from Monday, other months left empty (criterion 2)', () => {
  expect(dates(monthWeeks([], '2026-12', '2026-12-16'))).toEqual([
    '. 1 2 3 4 5 6',
    '7 8 9 10 11 12 13',
    '14 15 16 17 18 19 20',
    '21 22 23 24 25 26 27',
    '28 29 30 31 . . .',
  ]);
  // Starts on a Monday, 28 days: four full weeks.
  expect(dates(monthWeeks([], '2027-02', '2026-12-16'))).toEqual([
    '1 2 3 4 5 6 7',
    '8 9 10 11 12 13 14',
    '15 16 17 18 19 20 21',
    '22 23 24 25 26 27 28',
  ]);
  // Starts on a Saturday, 31 days: six rows.
  const august = dates(monthWeeks([], '2026-08', '2026-12-16'));
  expect(august).toHaveLength(6);
  expect(august[0]).toBe('. . . . . 1 2');
  expect(august[5]).toBe('31 . . . . . .');
});

it('shadeOf: 0 free, 1–2 light, 3–4 busy, 5 or more full (criterion 3)', () => {
  expect([0, 1, 2, 3, 4, 5, 9].map(shadeOf)).toEqual([
    'free',
    'light',
    'light',
    'busy',
    'busy',
    'full',
    'full',
  ]);
});

it('monthWeeks counts scheduled and missed, never cancelled, nor another month (criterion 3)', () => {
  const appointments = [
    ...many('2026-12-03', 2),
    ...many('2026-12-04', 3),
    ...many('2026-12-05', 4),
    ...many('2026-12-11', 5),
    on('2026-12-15'),
    on('2026-12-15', { status: 'missed' }),
    on('2026-12-15', { status: 'cancelled' }),
    on('2026-12-15', { status: 'cancelled' }),
    on('2026-12-15', { status: 'cancelled' }),
    on('2026-11-30'),
    on('2027-01-01'),
  ];
  const cells = monthWeeks(appointments, '2026-12', '2026-12-16').flat();
  const cell = (date: number) => cells.find((c) => c?.date === date);
  expect(cell(2)).toMatchObject({ count: 0, shade: 'free' });
  expect(cell(3)).toMatchObject({ count: 2, shade: 'light' });
  expect(cell(4)).toMatchObject({ count: 3, shade: 'busy' });
  expect(cell(5)).toMatchObject({ count: 4, shade: 'busy' });
  expect(cell(11)).toMatchObject({ count: 5, shade: 'full' });
  expect(cell(15)).toMatchObject({ count: 2, shade: 'light' });
  expect(cell(1)).toMatchObject({ count: 0 });
  expect(cell(31)).toMatchObject({ count: 0 });
});

it('monthWeeks marks only today, and no day in another month (criterion 4)', () => {
  const december = monthWeeks([], '2026-12', '2026-12-16').flat();
  expect(december.filter((c) => c?.isToday).map((c) => c?.day)).toEqual(['2026-12-16']);
  const january = monthWeeks([], '2027-01', '2026-12-16').flat();
  expect(january.some((c) => c?.isToday)).toBe(false);
});

it('monthWeeks names each day with its count, never a patient (criteria 3, 5)', () => {
  const appointments = [...many('2026-12-18', 7), on('2026-12-29'), ...many('2026-12-14', 5)];
  const cells = monthWeeks(appointments, '2026-12', '2026-12-14').flat();
  const label = (date: number) => cells.find((c) => c?.date === date)?.label;
  expect(label(18)).toBe('Sex 18, 7 consultas');
  expect(label(23)).toBe('Qua 23, livre');
  expect(label(29)).toBe('Ter 29, 1 consulta');
  expect(label(14)).toBe('Seg 14, 5 consultas, hoje');
  const text = JSON.stringify(cells);
  expect(text).not.toContain('Paciente');
  expect(text).not.toContain('09:00');
});

it('monthOnDesktop opens this week for the current month, else the week of the 1st (criterion 9)', () => {
  expect(monthOnDesktop('2026-12', '2026-12-16')).toBe('/semana');
  expect(monthOnDesktop('2027-02', '2026-12-16')).toBe('/semana?de=2027-02-01');
  expect(monthOnDesktop('2026-11', '2026-12-16')).toBe('/semana?de=2026-11-01');
});
