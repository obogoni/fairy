import { expect, it } from 'vitest';
import type { Appointment } from '../../../shared/appointment.js';
import {
  addMonths,
  chosenCount,
  chosenKicker,
  chosenOnDesktop,
  chosenTitle,
  countLabel,
  consultaBack,
  dayBack,
  dayCount,
  dayNextLine,
  dayRange,
  daySteps,
  dayTitle,
  dayView,
  freeDayText,
  monthAsked,
  monthBackDay,
  monthNav,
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

it("chosenOnDesktop picks the address's day, else today on this month and the 1st on another (FRY-69 criterion 7)", () => {
  const today = '2026-12-14';
  expect(chosenOnDesktop({ view: 'mes', de: null }, today)).toEqual({
    month: '2026-12',
    day: '2026-12-14',
  });
  expect(chosenOnDesktop({ view: 'mes', de: '2026-12' }, today)).toEqual({
    month: '2026-12',
    day: '2026-12-14',
  });
  expect(chosenOnDesktop({ view: 'mes', de: '2027-02' }, today)).toEqual({
    month: '2027-02',
    day: '2027-02-01',
  });
  expect(chosenOnDesktop({ view: 'mes', de: '2026-11' }, today)).toEqual({
    month: '2026-11',
    day: '2026-11-01',
  });
  expect(chosenOnDesktop({ view: 'mes', de: '2026-13' }, today)).toEqual({
    month: '2026-12',
    day: '2026-12-14',
  });
  expect(chosenOnDesktop({ view: 'dia', dia: '2027-01-06' }, today)).toEqual({
    month: '2027-01',
    day: '2027-01-06',
  });
  expect(chosenOnDesktop({ view: 'dia', dia: '2026-12-40' }, today)).toEqual({
    month: '2026-12',
    day: '2026-12-14',
  });
  expect(chosenOnDesktop({ view: 'dia', dia: null }, today)).toEqual({
    month: '2026-12',
    day: '2026-12-14',
  });
});

it('monthNav names the month with its year, steps a month, and knows the current one (FRY-69 criteria 5, 6)', () => {
  expect(monthNav('2026-12', '2026-12-14')).toEqual({
    label: 'Dezembro 2026',
    previous: '/mes?de=2026-11',
    next: '/mes?de=2027-01',
    current: true,
  });
  expect(monthNav('2027-01', '2026-12-31')).toEqual({
    label: 'Janeiro 2027',
    previous: '/mes?de=2026-12',
    next: '/mes?de=2027-02',
    current: false,
  });
  expect(monthNav('2026-12', '2027-12-14').current).toBe(false);
});

it('the left column reads its kicker, title and count (FRY-69 criteria 11, 14)', () => {
  expect(chosenKicker('2026-12-18', '2026-12-14')).toBe('Dia escolhido');
  expect(chosenKicker('2026-12-14', '2026-12-14')).toBe('Hoje');
  expect(chosenTitle('2026-12-18')).toBe('Sexta, 18 de dezembro');
  expect(chosenTitle('2026-12-23')).toBe('Quarta, 23 de dezembro');
  expect(chosenTitle('2027-03-01')).toBe('Segunda, 1 de março');
  expect(chosenCount(0)).toBe('Sem consultas');
  expect(chosenCount(1)).toBe('1 consulta');
  expect(chosenCount(7)).toBe('7 consultas');
  expect(countLabel(0)).toBe('livre');
  expect(countLabel(1)).toBe('1 consulta');
  expect(countLabel(5)).toBe('5 consultas');
});

const at = (day: string, time = '10:00') => {
  const [hours, minutes] = time.split(':').map(Number);
  return { day, minutes: (hours ?? 0) * 60 + (minutes ?? 0) };
};

it('dayTitle, daySteps and dayBack name the day and step one day, across months (criteria 11, 15)', () => {
  expect(dayTitle('2026-12-18')).toBe('Sexta, 18');
  expect(dayTitle('2027-01-01')).toBe('Sexta, 1');
  expect(daySteps('2026-12-31')).toEqual({
    previous: '/mes/dia?dia=2026-12-30',
    next: '/mes/dia?dia=2027-01-01',
  });
  expect(dayBack('2026-12-18')).toEqual({ label: 'Dezembro', to: '/mes?de=2026-12' });
  expect(dayBack('2027-01-01')).toEqual({ label: 'Janeiro', to: '/mes?de=2027-01' });
});

it('dayRange reads the day and the 40 after it, inside the 42-day limit (criterion 14)', () => {
  expect(dayRange('2026-12-23')).toEqual({ from: '2026-12-23', to: '2027-02-01' });
});

it('dayCount says "1 consulta" and "7 consultas" (criterion 11)', () => {
  expect(dayCount(1)).toBe('1 consulta');
  expect(dayCount(7)).toBe('7 consultas');
});

it('freeDayText says "nesta" on weekdays and "neste" on sábado and domingo (criterion 13)', () => {
  expect(freeDayText('2026-12-23')).toBe('Nenhuma consulta nesta quarta, em nenhum local.');
  expect(freeDayText('2026-12-21')).toBe('Nenhuma consulta nesta segunda, em nenhum local.');
  expect(freeDayText('2026-12-22')).toBe('Nenhuma consulta nesta terça, em nenhum local.');
  expect(freeDayText('2026-12-25')).toBe('Nenhuma consulta nesta sexta, em nenhum local.');
  expect(freeDayText('2026-12-26')).toBe('Nenhuma consulta neste sábado, em nenhum local.');
  expect(freeDayText('2026-12-27')).toBe('Nenhuma consulta neste domingo, em nenhum local.');
});

it('dayView keeps the day in order with each status, missed included, cancelled left out (criteria 11, 12)', () => {
  const list = [
    on('2026-12-14', { localStart: '08:00', patientName: 'Ana' }),
    on('2026-12-14', { localStart: '09:00', patientName: 'Bia', status: 'missed' }),
    on('2026-12-14', { localStart: '10:30', patientName: 'Caio', status: 'cancelled' }),
    on('2026-12-14', { localStart: '11:00', patientName: 'Duda' }),
    on('2026-12-15', { localStart: '08:00', patientName: 'Eva' }),
  ];
  const view = dayView(list, '2026-12-14', at('2026-12-14', '10:00'));
  expect(view.rows.map((r) => [r.appointment.patientName, r.status])).toEqual([
    ['Ana', 'ended'],
    ['Bia', 'ended'],
    ['Duda', 'upcoming'],
  ]);
  expect(view.next).toBeUndefined();
});

it('dayView finds the next after a free day within 40 days, never on a past day (criterion 14)', () => {
  const ana = on('2026-12-28', { localStart: '08:30', patientName: 'Ana Souza' });
  const cancelled = on('2026-12-24', { status: 'cancelled' });
  const now = at('2026-12-14');
  expect(dayView([cancelled, ana], '2026-12-23', now)).toEqual({ rows: [], next: ana });
  // Today, free: the next one tomorrow.
  const tomorrow = on('2026-12-15', { localStart: '08:00' });
  expect(dayView([tomorrow], '2026-12-14', now).next).toBe(tomorrow);
  // 40 days after is in; 41 is out.
  const forty = on('2027-02-01');
  expect(dayView([forty], '2026-12-23', now).next).toBe(forty);
  expect(dayView([on('2027-02-02')], '2026-12-23', now).next).toBeUndefined();
  // A day before today: no line, even with something after it.
  expect(dayView([ana], '2026-12-10', now).next).toBeUndefined();
});

it('dayNextLine reads "seg 28, 08:30", and "amanhã" for tomorrow (criterion 14)', () => {
  const ana = on('2026-12-28', { localStart: '08:30', patientName: 'Ana Souza' });
  expect(dayNextLine(ana, '2026-12-14')).toEqual({ when: 'seg 28, 08:30', name: 'Ana Souza' });
  const tiago = on('2026-12-15', { localStart: '08:00', patientName: 'Tiago Nunes' });
  expect(dayNextLine(tiago, '2026-12-14')).toEqual({ when: 'amanhã, 08:00', name: 'Tiago Nunes' });
  // Tomorrow is from today, not from the day shown.
  expect(dayNextLine(on('2026-12-24', { localStart: '09:00' }), '2026-12-14').when).toBe(
    'qui 24, 09:00',
  );
  expect(dayNextLine(on('2026-12-27', { localStart: '09:00' }), '2026-12-14').when).toBe(
    'dom 27, 09:00',
  );
});

it("consultaBack returns to the month's day it was opened from, else AD-042 (criterion 16)", () => {
  expect(consultaBack({ backDay: '2026-12-18' }, '2026-12-18', '2026-12-14')).toEqual({
    label: 'Sexta, 18',
    to: '/mes/dia?dia=2026-12-18',
  });
  expect(consultaBack(null, '2026-12-18', '2026-12-14')).toEqual({
    label: 'Semana',
    to: '/semana?de=2026-12-18',
  });
  expect(consultaBack(undefined, '2026-12-14', '2026-12-14')).toEqual({ label: 'Hoje', to: '/' });
  expect(consultaBack({ from: '/semana' }, '2026-12-14', '2026-12-14')).toEqual({
    label: 'Hoje',
    to: '/',
  });
  // Anything else in the state is not trusted as a way back.
  expect(consultaBack({ backDay: '//evil.example' }, '2026-12-14', '2026-12-14').to).toBe('/');
  expect(consultaBack({ backDay: '2026-02-31' }, '2026-12-14', '2026-12-14').to).toBe('/');
});

it('monthBackDay reads the day a row was opened from, and nothing else (FRY-69 criterion 13)', () => {
  expect(monthBackDay({ backDay: '2026-12-18' })).toBe('2026-12-18');
  expect(monthBackDay({ backDay: '2026-12-40' })).toBeUndefined();
  expect(monthBackDay({ backDay: 18 })).toBeUndefined();
  expect(monthBackDay({ from: '/mes' })).toBeUndefined();
  expect(monthBackDay(null)).toBeUndefined();
  expect(monthBackDay(undefined)).toBeUndefined();
});
