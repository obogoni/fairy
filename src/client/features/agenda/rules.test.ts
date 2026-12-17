import { expect, it, vi } from 'vitest';
import type { Appointment } from '../../../shared/appointment.js';
import {
  appointmentLine,
  backLink,
  cancelledLabel,
  clockTime,
  contactLinks,
  earlierLine,
  hojeRange,
  hojeView,
  isPast,
  nextLine,
  nowIn,
  statusOf,
  weekDays,
  weekLabel,
  weekOf,
  isThisWeek,
  weekRange,
  weekStart,
  weekSteps,
} from './rules.js';

let serial = 0;

/** An appointment of 60 minutes on Wednesday 2 December 2026 unless said otherwise. */
function appointment(
  patientName: string,
  localStart: string,
  overrides: Partial<Appointment> = {},
): Appointment {
  serial += 1;
  return {
    id: `00000000-0000-7000-8000-${String(serial).padStart(12, '0')}`,
    workplaceId: '00000000-0000-7000-8000-00000000000a',
    patientName,
    patientPhone: null,
    localDate: '2026-12-02',
    localStart,
    durationMinutes: 60,
    status: 'scheduled',
    ...overrides,
  };
}

const at = (day: string, time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return { day, minutes: (hours ?? 0) * 60 + (minutes ?? 0) };
};

const names = (list: Appointment[]) => list.map((a) => a.patientName);

it("nowIn reads the date and clock time in the tenant's zone", () => {
  // 01:30 UTC on the 3rd is still the 2nd in São Paulo (UTC-3) and in Noronha (UTC-2).
  const early = new Date('2026-12-03T01:30:00Z');
  expect(nowIn('America/Sao_Paulo', early)).toEqual({ day: '2026-12-02', minutes: 22 * 60 + 30 });
  expect(nowIn('America/Noronha', early)).toEqual({ day: '2026-12-02', minutes: 23 * 60 + 30 });
  const later = new Date('2026-12-03T03:30:00Z');
  expect(nowIn('America/Sao_Paulo', later)).toEqual({ day: '2026-12-03', minutes: 30 });
  // Midnight reads 00:00, not 24:00.
  expect(nowIn('America/Sao_Paulo', new Date('2026-12-03T03:00:00Z'))).toEqual({
    day: '2026-12-03',
    minutes: 0,
  });
  expect(clockTime({ day: '2026-12-02', minutes: 7 * 60 + 42 })).toBe('07:42');
  expect(clockTime({ day: '2026-12-02', minutes: 0 })).toBe('00:00');
});

it('statusOf is in progress from the start and ended at the end time', () => {
  const ten = appointment('Carlos Lima', '10:00');
  expect(statusOf(ten, at('2026-12-02', '09:59'))).toBe('upcoming');
  expect(statusOf(ten, at('2026-12-02', '10:00'))).toBe('in-progress');
  expect(statusOf(ten, at('2026-12-02', '10:59'))).toBe('in-progress');
  expect(statusOf(ten, at('2026-12-02', '11:00'))).toBe('ended');
  // Another day decides before the clock does.
  expect(statusOf(ten, at('2026-12-01', '23:59'))).toBe('upcoming');
  expect(statusOf(ten, at('2026-12-03', '00:00'))).toBe('ended');
  // Across midnight: 23:30 for 90 minutes ends at 01:00 the next day.
  const late = appointment('Rafael Gomes', '23:30', { durationMinutes: 90 });
  expect(statusOf(late, at('2026-12-02', '23:30'))).toBe('in-progress');
  expect(statusOf(late, at('2026-12-03', '00:59'))).toBe('in-progress');
  expect(statusOf(late, at('2026-12-03', '01:00'))).toBe('ended');
});

it("hojeView lists today plus yesterday's appointments still in progress", () => {
  const rows = [
    appointment('Paulo Mendes', '22:00', { localDate: '2026-12-01' }),
    appointment('Rafael Gomes', '23:30', { localDate: '2026-12-01', durationMinutes: 90 }),
    appointment('Ana Souza', '08:30'),
    appointment('Tiago Nunes', '08:00', { localDate: '2026-12-03' }),
  ];
  const justAfterMidnight = hojeView(rows, at('2026-12-02', '00:15'));
  expect(justAfterMidnight.cards.map((c) => [c.appointment.patientName, c.badge])).toEqual([
    ['Rafael Gomes', 'Agora'],
  ]);
  expect(names(justAfterMidnight.later)).toEqual(['Ana Souza']);
  expect(names(justAfterMidnight.earlier)).toEqual([]);

  // At 01:00 it has ended, and an ended appointment of yesterday is not on Hoje at all.
  const atOne = hojeView(rows, at('2026-12-02', '01:00'));
  expect(atOne.cards.map((c) => [c.appointment.patientName, c.badge])).toEqual([
    ['Ana Souza', 'Próxima'],
  ]);
  expect(names(atOne.later)).toEqual([]);
  expect(names(atOne.earlier)).toEqual([]);

  // Yesterday 22:00 for 60 minutes ended at 23:00: never listed, at any time today.
  for (const time of ['00:00', '00:15', '12:00']) {
    const view = hojeView(rows, at('2026-12-02', time));
    const listed = [...view.cards.map((c) => c.appointment), ...view.later, ...view.earlier];
    expect(names(listed), time).not.toContain('Paulo Mendes');
    expect(names(listed), time).not.toContain('Tiago Nunes');
  }
});

it('hojeView makes a card of every appointment in progress, in start order', () => {
  const rows = [
    appointment('Ana Souza', '08:30'),
    appointment('Carlos Lima', '10:00'),
    appointment('Juliana Rocha', '10:30'),
    appointment('Marcos Pereira', '14:00'),
  ];
  const one = hojeView(rows, at('2026-12-02', '10:20'));
  expect(one.kind).toBe('day');
  expect(one.cards.map((c) => [c.appointment.patientName, c.badge])).toEqual([
    ['Carlos Lima', 'Agora'],
  ]);
  expect(names(one.later)).toEqual(['Juliana Rocha', 'Marcos Pereira']);
  expect(names(one.earlier)).toEqual(['Ana Souza']);

  const two = hojeView(rows, at('2026-12-02', '10:45'));
  expect(two.cards.map((c) => [c.appointment.patientName, c.badge])).toEqual([
    ['Carlos Lima', 'Agora'],
    ['Juliana Rocha', 'Agora'],
  ]);
  expect(names(two.later)).toEqual(['Marcos Pereira']);

  // At 11:00 the 10:00 has ended and only the 10:30 is a card.
  const after = hojeView(rows, at('2026-12-02', '11:00'));
  expect(after.cards.map((c) => c.appointment.patientName)).toEqual(['Juliana Rocha']);
  expect(names(after.earlier)).toEqual(['Ana Souza', 'Carlos Lima']);
});

it('hojeView gives the card to the first upcoming appointment when nothing is in progress', () => {
  const rows = [
    appointment('Ana Souza', '08:30'),
    appointment('Juliana Rocha', '11:30'),
    appointment('Marcos Pereira', '14:00'),
  ];
  const view = hojeView(rows, at('2026-12-02', '09:45'));
  expect(view.kind).toBe('day');
  expect(view.cards.map((c) => [c.appointment.patientName, c.badge])).toEqual([
    ['Juliana Rocha', 'Próxima'],
  ]);
  expect(names(view.later)).toEqual(['Marcos Pereira']);
  expect(names(view.earlier)).toEqual(['Ana Souza']);

  // Two at the same start: the first in the order read takes the card, either way round.
  const tie = [appointment('Segunda Lida', '11:30'), appointment('Primeira Lida', '11:30')];
  const tied = hojeView(tie, at('2026-12-02', '09:45'));
  expect(tied.cards.map((c) => c.appointment.patientName)).toEqual(['Segunda Lida']);
  expect(names(tied.later)).toEqual(['Primeira Lida']);
  const reversed = hojeView([...tie].reverse(), at('2026-12-02', '09:45'));
  expect(reversed.cards.map((c) => c.appointment.patientName)).toEqual(['Primeira Lida']);
  expect(names(reversed.later)).toEqual(['Segunda Lida']);
});

it('hojeView lists the other upcoming appointments under Depois in the order read', () => {
  // Same start for three: ids and names sort differently from the order read.
  const rows = [
    appointment('Carlos Lima', '10:00'),
    appointment('Zélia Prado', '14:00'),
    appointment('Marcos Pereira', '14:00'),
    appointment('Beatriz Alves', '14:00'),
    appointment('Tiago Nunes', '08:00', { localDate: '2026-12-03' }),
  ];
  const view = hojeView(rows, at('2026-12-02', '10:20'));
  expect(names(view.later)).toEqual(['Zélia Prado', 'Marcos Pereira', 'Beatriz Alves']);
  // Tomorrow's is never under Depois.
  expect(names(view.later)).not.toContain('Tiago Nunes');

  // Once they have ended they keep that order in "Mais cedo".
  const evening = hojeView(
    [...rows, appointment('Igor Matos', '20:00')],
    at('2026-12-02', '19:00'),
  );
  expect(names(evening.earlier)).toEqual([
    'Carlos Lima',
    'Zélia Prado',
    'Marcos Pereira',
    'Beatriz Alves',
  ]);

  // With no other upcoming one there is nothing under Depois.
  const alone = hojeView([appointment('Carlos Lima', '10:00')], at('2026-12-02', '10:20'));
  expect(alone.later).toEqual([]);
});

it('contactLinks builds the tel and wa.me addresses from the stored digits', () => {
  expect(contactLinks('11900000002')).toEqual({
    tel: 'tel:+5511900000002',
    whatsapp: 'https://wa.me/5511900000002',
  });
  expect(contactLinks('1134567890')).toEqual({
    tel: 'tel:+551134567890',
    whatsapp: 'https://wa.me/551134567890',
  });
  expect(contactLinks('11900000002').whatsapp).not.toContain('?');
});

it('earlierLine names one ended appointment and counts several', () => {
  expect(earlierLine([appointment('Ana Souza', '08:30')])).toBe('Mais cedo: 08:30 Ana Souza');
  expect(
    earlierLine([
      appointment('Ana Souza', '08:30'),
      appointment('Carlos Lima', '10:00'),
      appointment('Juliana Rocha', '11:30'),
    ]),
  ).toBe('Mais cedo: 3 consultas');
  expect(
    earlierLine([appointment('Ana Souza', '08:30'), appointment('Carlos Lima', '10:00')]),
  ).toBe('Mais cedo: 2 consultas');
});

it('hojeView says the day is free only with nothing today and nothing running from yesterday', () => {
  const tomorrow = appointment('Tiago Nunes', '08:00', { localDate: '2026-12-03' });
  const free = hojeView([tomorrow], at('2026-12-02', '07:42'));
  expect(free.kind).toBe('free');
  expect(free.cards).toEqual([]);
  expect(free.next?.patientName).toBe('Tiago Nunes');
  expect(hojeView([], at('2026-12-02', '07:42')).kind).toBe('free');

  // Yesterday's still running: not free until it ends.
  const late = appointment('Rafael Gomes', '23:30', {
    localDate: '2026-12-01',
    durationMinutes: 90,
  });
  expect(hojeView([late, tomorrow], at('2026-12-02', '00:59')).kind).toBe('day');
  expect(hojeView([late, tomorrow], at('2026-12-02', '01:00')).kind).toBe('free');

  // One appointment today, upcoming or ended, is not a free day.
  const today = appointment('Ana Souza', '08:30');
  expect(hojeView([today], at('2026-12-02', '07:42')).kind).toBe('day');
  expect(hojeView([today], at('2026-12-02', '09:30')).kind).toBe('over');
});

it('nextLine names the first appointment after today within 40 days', () => {
  const today = '2026-12-02';
  const now = at(today, '07:42');
  const tomorrow = appointment('Tiago Nunes', '08:00', { localDate: '2026-12-03' });
  const tenth = appointment('Lúcia Freitas', '08:00', { localDate: '2026-12-10' });

  const first = hojeView([tenth, tomorrow].reverse(), now).next;
  expect(first && nextLine(first, today)).toEqual({ when: 'amanhã, 08:00', name: 'Tiago Nunes' });
  const other = hojeView([tenth], now).next;
  expect(other && nextLine(other, today)).toEqual({
    when: 'Qui, 10/12, 08:00',
    name: 'Lúcia Freitas',
  });

  // The 40th day counts; the 41st does not; today's and yesterday's never do.
  const fortieth = appointment('Helena Duarte', '09:00', { localDate: '2027-01-11' });
  const fortyFirst = appointment('Clara Ribeiro', '09:00', { localDate: '2027-01-12' });
  expect(hojeView([fortieth, fortyFirst], now).next?.patientName).toBe('Helena Duarte');
  expect(hojeView([fortyFirst], now).next).toBeUndefined();
  expect(hojeView([], now).next).toBeUndefined();
  expect(
    hojeView(
      [
        appointment('Ana Souza', '08:30'),
        appointment('Paulo', '10:00', { localDate: '2026-12-01' }),
      ],
      now,
    ).next,
  ).toBeUndefined();

  // With appointments today it is still the first one after today.
  const busy = hojeView([appointment('Ana Souza', '08:30'), tomorrow], at(today, '10:00'));
  expect(busy.kind).toBe('over');
  expect(busy.next?.patientName).toBe('Tiago Nunes');
});

it('hojeRange reads from yesterday to 40 days after today', () => {
  expect(hojeRange('2026-12-02')).toEqual({ from: '2026-12-01', to: '2027-01-11' });
  expect(hojeRange('2026-03-01')).toEqual({ from: '2026-02-28', to: '2026-04-10' });
  expect(weekRange('2026-11-30')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
});

it('hojeView says the day is over once every appointment has ended', () => {
  const rows = [
    appointment('Ana Souza', '08:30'),
    appointment('Carlos Lima', '10:00'),
    appointment('Tiago Nunes', '08:00', { localDate: '2026-12-03' }),
  ];
  expect(hojeView(rows, at('2026-12-02', '10:59')).kind).toBe('day');
  const over = hojeView(rows, at('2026-12-02', '11:00'));
  expect(over.kind).toBe('over');
  expect(over.cards).toEqual([]);
  expect(over.later).toEqual([]);
  expect(names(over.earlier)).toEqual(['Ana Souza', 'Carlos Lima']);
  expect(over.next?.patientName).toBe('Tiago Nunes');
});

it('weekDays shows Monday to Saturday, and Sunday only with an appointment', () => {
  const monday = '2026-11-30';
  const now = at('2026-11-30', '10:20');
  const sunday = appointment('Helena Duarte', '10:00', { localDate: '2026-12-06' });

  const onlySunday = weekDays([sunday], monday, now);
  expect(onlySunday.map((d) => d.label)).toEqual([
    'Seg 30',
    'Ter 1',
    'Qua 2',
    'Qui 3',
    'Sex 4',
    'Sáb 5',
    'Dom 6',
  ]);
  expect(onlySunday.slice(0, 6).every((d) => d.rows.length === 0)).toBe(true);
  expect(onlySunday[6]?.rows.map((r) => r.appointment.patientName)).toEqual(['Helena Duarte']);
  expect(onlySunday.map((d) => d.isToday)).toEqual([
    true,
    false,
    false,
    false,
    false,
    false,
    false,
  ]);

  const emptySunday = weekDays(
    [appointment('Clara Ribeiro', '09:00', { localDate: '2026-12-05' })],
    monday,
    now,
  );
  expect(emptySunday.map((d) => d.label)).toEqual([
    'Seg 30',
    'Ter 1',
    'Qua 2',
    'Qui 3',
    'Sex 4',
    'Sáb 5',
  ]);
  // Today in another week: no day is marked.
  expect(weekDays([], '2026-12-07', now).some((d) => d.isToday)).toBe(false);
});

it('weekDays puts each appointment under its own date in the order read', () => {
  const rows = [
    appointment('Zélia Prado', '09:00', { localDate: '2026-12-01' }),
    appointment('Paulo Mendes', '09:00', { localDate: '2026-12-01' }),
    appointment('Renata Costa', '16:00', { localDate: '2026-12-01' }),
    appointment('Noite Longa', '23:30', { localDate: '2026-12-05', durationMinutes: 90 }),
    appointment('Outra Semana', '08:00', { localDate: '2026-12-07' }),
  ];
  const days = weekDays(rows, '2026-11-30', at('2026-11-30', '10:20'));
  const byLabel = Object.fromEntries(
    days.map((d) => [d.label, d.rows.map((r) => r.appointment.patientName)]),
  );
  expect(byLabel).toEqual({
    'Seg 30': [],
    'Ter 1': ['Zélia Prado', 'Paulo Mendes', 'Renata Costa'],
    'Qua 2': [],
    'Qui 3': [],
    'Sex 4': [],
    // Ends on Sunday at 01:00, shown under Saturday only: Sunday has no section.
    'Sáb 5': ['Noite Longa'],
  });
});

it('weekDays marks the appointment in progress and the ended ones', () => {
  const rows = [
    appointment('Ana Souza', '08:30', { localDate: '2026-11-30' }),
    appointment('Carlos Lima', '10:00', { localDate: '2026-11-30' }),
    appointment('Juliana Rocha', '11:30', { localDate: '2026-11-30' }),
    appointment('Paulo Mendes', '09:00', { localDate: '2026-12-01' }),
  ];
  const days = weekDays(rows, '2026-11-30', at('2026-11-30', '10:20'));
  expect(days[0]?.rows.map((r) => r.status)).toEqual(['ended', 'in-progress', 'upcoming']);
  expect(days[1]?.rows.map((r) => r.status)).toEqual(['upcoming']);
  // Seen from Wednesday, Monday's and Tuesday's have all ended.
  const later = weekDays(rows, '2026-11-30', at('2026-12-02', '07:42'));
  expect(later.flatMap((d) => d.rows.map((r) => r.status))).toEqual([
    'ended',
    'ended',
    'ended',
    'ended',
  ]);
});

it('weekLabel gives Monday and Saturday, naming a shared month once', () => {
  expect(weekLabel('2026-11-30')).toBe('30 nov – 5 dez');
  expect(weekLabel('2026-12-07')).toBe('7 – 12 dez');
  expect(weekLabel('2026-12-28')).toBe('28 dez – 2 jan');
});

it('weekStart finds the Monday of a date and refuses what is not a date', () => {
  expect(weekStart('2026-12-10')).toBe('2026-12-07');
  expect(weekStart('2026-12-07')).toBe('2026-12-07');
  expect(weekStart('2026-12-13')).toBe('2026-12-07');
  expect(weekStart('2027-01-01')).toBe('2026-12-28');
  const today = '2026-12-02';
  expect(weekOf('2026-12-10', today)).toBe('2026-12-07');
  expect(weekOf('2026-12-13', today)).toBe('2026-12-07');
  expect(weekOf('2026-02-30', today)).toBe('2026-11-30');
  expect(weekOf('amanha', today)).toBe('2026-11-30');
  expect(weekOf(null, today)).toBe('2026-11-30');
  expect(weekOf(undefined, today)).toBe('2026-11-30');
});

it('isThisWeek holds only for the week of today, Monday to Sunday (FRY-67, AD-043)', () => {
  expect(isThisWeek('2026-11-30', '2026-12-02')).toBe(true);
  expect(isThisWeek('2026-11-30', '2026-11-30')).toBe(true);
  expect(isThisWeek('2026-11-30', '2026-12-06')).toBe(true);
  expect(isThisWeek('2026-12-07', '2026-12-06')).toBe(false);
  expect(isThisWeek('2026-11-23', '2026-12-02')).toBe(false);
  expect(isThisWeek('2026-12-28', '2027-01-01')).toBe(true);
});

it('appointmentLine reads the weekday, the date, the range and the length', () => {
  expect(
    appointmentLine(appointment('Juliana Rocha', '11:30', { localDate: '2026-11-30' })),
  ).toEqual({ day: 'Segunda, 30 nov', range: '11:30 – 12:30', length: '60 min' });
  expect(
    appointmentLine(
      appointment('Noite Longa', '23:30', { localDate: '2026-12-05', durationMinutes: 90 }),
    ),
  ).toEqual({ day: 'Sábado, 5 dez', range: '23:30 – 01:00', length: '90 min' });
});

it("backLink leads to Hoje for today and to the appointment's week otherwise", () => {
  expect(backLink('2026-12-02', '2026-12-02')).toEqual({ label: 'Hoje', to: '/' });
  expect(backLink('2026-12-03', '2026-12-02')).toEqual({
    label: 'Semana',
    to: '/semana?de=2026-12-03',
  });
  expect(backLink('2026-12-01', '2026-12-02')).toEqual({
    label: 'Semana',
    to: '/semana?de=2026-12-01',
  });
});

it("cancelledLabel counts today's cancelled appointments and drops the count at zero", () => {
  expect(cancelledLabel(2)).toBe('Cancelados (2)');
  expect(cancelledLabel(1)).toBe('Cancelados (1)');
  expect(cancelledLabel(12)).toBe('Cancelados (12)');
  expect(cancelledLabel(0)).toBe('Cancelados');
});

it("isPast is true from the start minute in the tenant's zone", () => {
  const juliana = appointment('Juliana Rocha', '11:30', { localDate: '2026-11-30' });
  const saoPaulo = (instant: string) => nowIn('America/Sao_Paulo', new Date(instant));
  expect(isPast(juliana, saoPaulo('2026-11-30T11:29:59-03:00'))).toBe(false);
  expect(isPast(juliana, saoPaulo('2026-11-30T11:30:00-03:00'))).toBe(true);
  expect(isPast(juliana, saoPaulo('2026-11-30T11:30:15-03:00'))).toBe(true);
  // Another day decides: yesterday 23:30 is past at 00:10, tomorrow's 08:00 is not at 23:59.
  const late = appointment('Rafael Gomes', '23:30', { localDate: '2026-11-29' });
  expect(isPast(late, saoPaulo('2026-11-30T00:10:00-03:00'))).toBe(true);
  const tomorrow = appointment('Tiago Nunes', '08:00', { localDate: '2026-12-01' });
  expect(isPast(tomorrow, saoPaulo('2026-11-30T23:59:00-03:00'))).toBe(false);
  // 10:30 in São Paulo is 09:30 in Manaus: a 10:00 there has not started.
  const ten = appointment('Carlos Lima', '10:00', { localDate: '2026-11-30' });
  expect(isPast(ten, nowIn('America/Manaus', new Date('2026-11-30T10:30:00-03:00')))).toBe(false);
  expect(isPast(ten, saoPaulo('2026-11-30T10:30:00-03:00'))).toBe(true);
});

it('statusOf counts a missed appointment as ended', () => {
  const missed = appointment('Carlos Lima', '10:00', { status: 'missed' });
  // Marked at 10:20, while it would still be in progress.
  expect(statusOf(missed, at('2026-12-02', '10:20'))).toBe('ended');
  expect(statusOf(missed, at('2026-12-02', '11:00'))).toBe('ended');
  const scheduled = appointment('Carlos Lima', '10:00');
  expect(statusOf(scheduled, at('2026-12-02', '10:20'))).toBe('in-progress');
});

it('hojeView never gives the card to a missed appointment', () => {
  const ana = appointment('Ana Souza', '08:30');
  const carlos = appointment('Carlos Lima', '10:00', { status: 'missed' });
  const juliana = appointment('Juliana Rocha', '11:30');
  // 10:00–11:00 marked missed at 10:20: the card goes to the next one.
  const next = hojeView([ana, carlos, juliana], at('2026-12-02', '10:20'));
  expect(next.kind).toBe('day');
  expect(next.cards.map((c) => [c.appointment.patientName, c.badge])).toEqual([
    ['Juliana Rocha', 'Próxima'],
  ]);
  expect(names(next.later)).toEqual([]);
  expect(names(next.earlier)).toEqual(['Ana Souza', 'Carlos Lima']);

  // With none after it, the day is over (AD-017).
  const over = hojeView([ana, carlos], at('2026-12-02', '10:20'));
  expect(over.kind).toBe('over');
  expect(over.cards).toEqual([]);
  expect(names(over.earlier)).toEqual(['Ana Souza', 'Carlos Lima']);

  // Only missed, nothing ended otherwise: still over, never free.
  const alone = hojeView([carlos], at('2026-12-02', '10:20'));
  expect(alone.kind).toBe('over');
});

it('weekSteps leads seven days back and ahead', () => {
  expect(weekSteps('2026-11-30')).toEqual({
    previous: '/semana?de=2026-11-23',
    next: '/semana?de=2026-12-07',
  });
});

it('nowIn and todayIn build one formatter per time zone', async () => {
  vi.resetModules();
  const fresh = await import('./rules.js');
  const dates = await import('../../../shared/local-date.js');
  const built = vi.spyOn(Intl, 'DateTimeFormat');
  try {
    const at = new Date('2026-12-02T13:05:00Z');
    for (let i = 0; i < 3; i++) {
      expect(fresh.nowIn('America/Sao_Paulo', at)).toEqual({ day: '2026-12-02', minutes: 605 });
      expect(dates.todayIn('America/Sao_Paulo', at)).toBe('2026-12-02');
    }
    expect(fresh.nowIn('America/Manaus', at)).toEqual({ day: '2026-12-02', minutes: 545 });
    expect(dates.todayIn('America/Manaus', at)).toBe('2026-12-02');
    // One clock formatter and one date formatter for each of the two zones.
    expect(built).toHaveBeenCalledTimes(4);
  } finally {
    built.mockRestore();
  }
});
