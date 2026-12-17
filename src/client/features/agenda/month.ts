import type { Appointment } from '../../../shared/appointment.js';
import { addDays, parseDay, weekday } from '../../../shared/local-date.js';
import { MONTHS, WEEKDAYS, WEEKDAYS_SHORT, weekdayDay } from '../../common/format.js';
import { backLink, NEXT_WITHIN_DAYS, nextAfter, type Now, type Status, statusOf } from './rules.js';

/**
 * The month view on the phone (month-screens 01): each day's count and shade, never a patient
 * (D4). A month is written `YYYY-MM`.
 */

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** The month `de` asks for; the month of today when `de` is no month. */
export function monthAsked(de: string | null | undefined, today: string): string {
  return de !== null && de !== undefined && MONTH_PATTERN.test(de) ? de : today.slice(0, 7);
}

/** The month a day is in. */
export function monthOfDay(day: string): string {
  return day.slice(0, 7);
}

/** The month `count` months after `month` (before, when negative). */
export function addMonths(month: string, count: number): string {
  const [year, number] = month.split('-').map(Number);
  const index = (year ?? 0) * 12 + (number ?? 1) - 1 + count;
  return `${String(Math.floor(index / 12))}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** The first and last day of the month: its one read, at most 31 days. */
export function monthRange(month: string): { from: string; to: string } {
  return { from: `${month}-01`, to: addDays(`${addMonths(month, 1)}-01`, -1) };
}

/** "/mes?de=2026-12": a month, no patient data (D4). */
export function monthPath(month: string): string {
  return `/mes?de=${month}`;
}

/** "Mês anterior" and "Próximo mês". */
export function monthSteps(month: string): { previous: string; next: string } {
  return { previous: monthPath(addMonths(month, -1)), next: monthPath(addMonths(month, 1)) };
}

/** The year over the month's name: "2026" and "Dezembro". */
export function monthTitle(month: string): { year: string; name: string } {
  const name = MONTHS[Number(month.slice(5, 7)) - 1] ?? '';
  return { year: month.slice(0, 4), name: name.charAt(0).toUpperCase() + name.slice(1) };
}

/** How busy a day is: its shade in the grid and in the legend. */
export type Shade = 'free' | 'light' | 'busy' | 'full';

/** 0 is free, 1–2 light, 3–4 busy, 5 or more full. */
export function shadeOf(count: number): Shade {
  if (count === 0) {
    return 'free';
  }
  if (count <= 2) {
    return 'light';
  }
  return count <= 4 ? 'busy' : 'full';
}

export interface MonthDay {
  day: string;
  date: number;
  count: number;
  shade: Shade;
  isToday: boolean;
  /** "Sex 18, 7 consultas", "Qua 23, livre", "Seg 14, 5 consultas, hoje". */
  label: string;
}

/** A week of the grid, Monday to Sunday; `null` where the day belongs to another month. */
export type MonthWeek = (MonthDay | null)[];

/** "livre", "1 consulta", "7 consultas": a day's count, in its name and on the desktop's cell. */
export function countLabel(count: number): string {
  if (count === 0) {
    return 'livre';
  }
  return count === 1 ? '1 consulta' : `${String(count)} consultas`;
}

/**
 * The month in weeks from Monday, each day with its number of appointments that are not
 * cancelled: scheduled and missed alike (Q6).
 */
export function monthWeeks(appointments: Appointment[], month: string, today: string): MonthWeek[] {
  const counts = new Map<string, number>();
  for (const appointment of appointments) {
    if (appointment.status !== 'cancelled') {
      counts.set(appointment.localDate, (counts.get(appointment.localDate) ?? 0) + 1);
    }
  }
  const { from, to } = monthRange(month);
  const weeks: MonthWeek[] = [];
  let week: MonthWeek = new Array<null>((weekday(from) + 6) % 7).fill(null);
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const count = counts.get(day) ?? 0;
    const isToday = day === today;
    const date = Number(day.slice(8));
    const name = WEEKDAYS_SHORT[weekday(day)] ?? '';
    week.push({
      day,
      date,
      count,
      shade: shadeOf(count),
      isToday,
      label: `${name} ${String(date)}, ${countLabel(count)}${isToday ? ', hoje' : ''}`,
    });
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    weeks.push([...week, ...new Array<null>(7 - week.length).fill(null)]);
  }
  return weeks;
}

/**
 * The desktop month's chosen day (FRY-69 Q2): the address's day; else today on the current
 * month and the 1st on any other. A `dia` that is no day falls to today.
 */
export function chosenOnDesktop(
  target: { view: 'mes'; de: string | null } | { view: 'dia'; dia: string | null },
  today: string,
): { month: string; day: string } {
  if (target.view === 'dia') {
    const day = parseDay(target.dia) ?? today;
    return { month: monthOfDay(day), day };
  }
  const month = monthAsked(target.de, today);
  return { month, day: month === monthOfDay(today) ? today : `${month}-01` };
}

/** The desktop header over the month: "Dezembro 2026", its arrows, and "Hoje" off this month. */
export function monthNav(
  month: string,
  today: string,
): { label: string; previous: string; next: string; current: boolean } {
  const title = monthTitle(month);
  return {
    label: `${title.name} ${title.year}`,
    ...monthSteps(month),
    current: month === monthOfDay(today),
  };
}

/** The left column's kicker: "Hoje" for today, else "Dia escolhido". */
export function chosenKicker(day: string, today: string): string {
  return day === today ? 'Hoje' : 'Dia escolhido';
}

/** "Sexta, 18 de dezembro". */
export function chosenTitle(day: string): string {
  return `${dayTitle(day)} de ${MONTHS[Number(day.slice(5, 7)) - 1] ?? ''}`;
}

/** "7 consultas", "1 consulta", "Sem consultas". */
export function chosenCount(count: number): string {
  return count === 0 ? 'Sem consultas' : dayCount(count);
}

/** "/mes/dia?dia=2026-12-18": a day opened from the month, a date and no patient data (D4). */
export function monthDayPath(day: string): string {
  return `/mes/dia?dia=${day}`;
}

/** "Sexta, 18": the day's title. */
export function dayTitle(day: string): string {
  return `${WEEKDAYS[weekday(day)] ?? ''}, ${String(Number(day.slice(8)))}`;
}

/** "Dia anterior" and "Próximo dia". */
export function daySteps(day: string): { previous: string; next: string } {
  return { previous: monthDayPath(addDays(day, -1)), next: monthDayPath(addDays(day, 1)) };
}

/** The day's way back to its month: "Dezembro" and `/mes?de=2026-12`. */
export function dayBack(day: string): { label: string; to: string } {
  const month = monthOfDay(day);
  return { label: monthTitle(month).name, to: monthPath(month) };
}

/** The day's one read: the day and the 40 after it, for its "Próxima" (Q4). */
export function dayRange(day: string): { from: string; to: string } {
  return { from: day, to: addDays(day, NEXT_WITHIN_DAYS) };
}

/** "7 consultas", "1 consulta". */
export function dayCount(count: number): string {
  return count === 1 ? '1 consulta' : `${String(count)} consultas`;
}

/** "Nenhuma consulta nesta quarta, em nenhum local.": "neste" for sábado and domingo. */
export function freeDayText(day: string): string {
  const index = weekday(day);
  const name = (WEEKDAYS[index] ?? '').toLowerCase();
  const article = index === 0 || index === 6 ? 'neste' : 'nesta';
  return `Nenhuma consulta ${article} ${name}, em nenhum local.`;
}

export interface OpenedDay {
  rows: { appointment: Appointment; status: Status }[];
  /**
   * On a free day dated today or later, the first appointment after it within 40 days (Q4);
   * undefined otherwise.
   */
  next: Appointment | undefined;
}

/** The day's appointments in the order read (start, then creation), cancelled ones left out. */
export function dayView(appointments: Appointment[], day: string, now: Now): OpenedDay {
  const kept = appointments.filter((a) => a.status !== 'cancelled');
  const rows = kept
    .filter((a) => a.localDate === day)
    .map((appointment) => ({ appointment, status: statusOf(appointment, now) }));
  const next = rows.length > 0 || day < now.day ? undefined : nextAfter(kept, day);
  return { rows, next };
}

/** The parts of "Próxima: **seg 28, 08:30** · Ana Souza", "amanhã" for tomorrow (capture 03). */
export function dayNextLine(next: Appointment, today: string): { when: string; name: string } {
  const date = next.localDate === addDays(today, 1) ? 'amanhã' : weekdayDay(next.localDate);
  return { when: `${date}, ${next.localStart}`, name: next.patientName };
}

/**
 * The appointment screen's way back (Q2): to the month's day it was opened from, named by its
 * title; otherwise AD-042's "Hoje" or "Semana" by the appointment's date.
 */
export function consultaBack(
  from: unknown,
  appointmentDay: string,
  today: string,
): { label: string; to: string } {
  const day = monthBackDay(from);
  return day === undefined
    ? backLink(appointmentDay, today)
    : { label: dayTitle(day), to: monthDayPath(day) };
}

/**
 * The month's day an appointment was opened from (a row of the phone's day or of the desktop's
 * left column), when its link said so; undefined otherwise.
 */
export function monthBackDay(state: unknown): string | undefined {
  const backDay = (state as { backDay?: unknown } | null)?.backDay;
  return typeof backDay === 'string' ? parseDay(backDay) : undefined;
}
