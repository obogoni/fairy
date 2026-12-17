import type { Appointment } from '../../../shared/appointment.js';
import { addDays, daysBetween, parseDay, todayIn, weekday } from '../../../shared/local-date.js';
import {
  MONTHS_SHORT,
  shortDate,
  timeRange,
  WEEKDAYS,
  WEEKDAYS_SHORT,
} from '../../common/format.js';
import { agendaPath } from '../../common/paths.js';

/**
 * What the agenda shows, decided from the appointments read and "now" in the tenant's zone.
 * Appointments arrive in the order of `GET /appointments` (date, start, creation) and keep it.
 */

/** The date and the minutes since midnight in the tenant's zone. */
export interface Now {
  day: string;
  minutes: number;
}

/** One formatter per zone: building one is slow, and the clock asks every 15 s. */
const clockFormats = new Map<string, Intl.DateTimeFormat>();

function clockFormat(timeZone: string): Intl.DateTimeFormat {
  let format = clockFormats.get(timeZone);
  if (format === undefined) {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    clockFormats.set(timeZone, format);
  }
  return format;
}

export function nowIn(timeZone: string, at: Date = new Date()): Now {
  const parts = clockFormat(timeZone).formatToParts(at);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { day: todayIn(timeZone, at), minutes: part('hour') * 60 + part('minute') };
}

/** "07:42". */
export function clockTime(now: Now): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(Math.floor(now.minutes / 60))}:${pad(now.minutes % 60)}`;
}

export type Status = 'ended' | 'in-progress' | 'upcoming';

/** Minutes from today's midnight to the appointment's start; negative for yesterday. */
function startOf(appointment: Appointment, today: string): number {
  const [hours, minutes] = appointment.localStart.split(':').map(Number);
  return daysBetween(today, appointment.localDate) * 1440 + (hours ?? 0) * 60 + (minutes ?? 0);
}

/**
 * Ended at its end time, in progress from its start, upcoming before it. A missed appointment
 * counts as ended (AD-023): it never takes the card.
 */
export function statusOf(appointment: Appointment, now: Now): Status {
  const start = startOf(appointment, now.day);
  if (appointment.status === 'missed' || start + appointment.durationMinutes <= now.minutes) {
    return 'ended';
  }
  return start <= now.minutes ? 'in-progress' : 'upcoming';
}

/** Past from its start minute in the tenant's zone: "Faltou" can be used from then on. */
export function isPast(appointment: Appointment, now: Now): boolean {
  return startOf(appointment, now.day) <= now.minutes;
}

/** Hoje's link to Cancelados: "Cancelados (2)", and no count at zero. */
export function cancelledLabel(count: number): string {
  return count === 0 ? 'Cancelados' : `Cancelados (${String(count)})`;
}

/** Cancelados' address: one day, no patient data (D4). */
export function canceladosPath(day: string): string {
  return `/cancelados?dia=${day}`;
}

/** How far after today the "Próxima" line looks, in days. */
export const NEXT_WITHIN_DAYS = 40;

/** Hoje's one read: yesterday (for what is still running) to 40 days ahead, 42 days in all. */
export function hojeRange(today: string): { from: string; to: string } {
  return { from: addDays(today, -1), to: addDays(today, NEXT_WITHIN_DAYS) };
}

/** Monday to Sunday of the week that starts on `monday`. */
export function weekRange(monday: string): { from: string; to: string } {
  return { from: monday, to: addDays(monday, 6) };
}

export interface Card {
  appointment: Appointment;
  badge: 'Agora' | 'Próxima';
}

export interface HojeView {
  /** `free`: nothing today and nothing running; `over`: everything today has ended. */
  kind: 'free' | 'day' | 'over';
  cards: Card[];
  /** Upcoming today, after the card. */
  later: Appointment[];
  /** Dated today and ended. */
  earlier: Appointment[];
  /** The first appointment dated after today, within 40 days. */
  next: Appointment | undefined;
}

/** The first appointment dated 1 to 40 days after `day`, in the order read: the "Próxima" line. */
export function nextAfter(appointments: Appointment[], day: string): Appointment | undefined {
  return appointments.find((a) => {
    const ahead = daysBetween(day, a.localDate);
    return ahead >= 1 && ahead <= NEXT_WITHIN_DAYS;
  });
}

export function hojeView(appointments: Appointment[], now: Now): HojeView {
  const today = appointments.filter((a) => a.localDate === now.day);
  const running = appointments.filter(
    (a) =>
      (a.localDate === now.day || a.localDate === addDays(now.day, -1)) &&
      statusOf(a, now) === 'in-progress',
  );
  const upcoming = today.filter((a) => statusOf(a, now) === 'upcoming');
  const earlier = today.filter((a) => statusOf(a, now) === 'ended');
  const next = nextAfter(appointments, now.day);

  let cards: Card[] = running.map((appointment) => ({ appointment, badge: 'Agora' }));
  let later = upcoming;
  const first = upcoming[0];
  if (cards.length === 0 && first !== undefined) {
    cards = [{ appointment: first, badge: 'Próxima' }];
    later = upcoming.slice(1);
  }

  let kind: HojeView['kind'] = 'day';
  if (cards.length === 0) {
    kind = earlier.length === 0 ? 'free' : 'over';
  }
  return { kind, cards, later, earlier, next };
}

/** "Mais cedo: 08:30 Ana Souza" for one ended appointment, "Mais cedo: 3 consultas" for more. */
export function earlierLine(earlier: Appointment[]): string {
  const [only] = earlier;
  return earlier.length === 1 && only !== undefined
    ? `Mais cedo: ${only.localStart} ${only.patientName}`
    : `Mais cedo: ${String(earlier.length)} consultas`;
}

/** The parts of "Próxima: **amanhã, 08:00** · Tiago Nunes". */
export function nextLine(next: Appointment, today: string): { when: string; name: string } {
  const day = next.localDate === addDays(today, 1) ? 'amanhã' : shortDate(next.localDate);
  return { when: `${day}, ${next.localStart}`, name: next.patientName };
}

/** The week arrows: 7 days back and ahead of the week that starts on `monday`. */
export function weekSteps(monday: string): { previous: string; next: string } {
  return {
    previous: `/semana?de=${addDays(monday, -7)}`,
    next: `/semana?de=${addDays(monday, 7)}`,
  };
}

/** Where "Ligar" and "WhatsApp" lead for a stored Brazilian phone (digits with area code). */
export function contactLinks(digits: string): { tel: string; whatsapp: string } {
  return { tel: `tel:+55${digits}`, whatsapp: `https://wa.me/55${digits}` };
}

/** The Monday of the week that holds `day`. */
export function weekStart(day: string): string {
  return addDays(day, -((weekday(day) + 6) % 7));
}

/** The Monday of the week `de` asks for; of the week that holds today when `de` is no date. */
export function weekOf(de: string | null | undefined, today: string): string {
  return weekStart(parseDay(de) ?? today);
}

/** Whether the week starting on `monday` holds today: the desktop shows "Hoje" on any other. */
export function isThisWeek(monday: string, today: string): boolean {
  return monday === weekStart(today);
}

function dateOf(day: string): number {
  return Number(day.slice(8));
}

function monthOf(day: string): string {
  return MONTHS_SHORT[Number(day.slice(5, 7)) - 1] ?? '';
}

export interface WeekDay {
  day: string;
  /** "Seg 30". */
  label: string;
  isToday: boolean;
  rows: { appointment: Appointment; status: Status }[];
}

/** Monday to Saturday always, Sunday only when it has an appointment. */
export function weekDays(appointments: Appointment[], monday: string, now: Now): WeekDay[] {
  const days: WeekDay[] = [];
  for (let offset = 0; offset < 7; offset++) {
    const day = addDays(monday, offset);
    const rows = appointments
      .filter((a) => a.localDate === day)
      .map((appointment) => ({ appointment, status: statusOf(appointment, now) }));
    if (offset === 6 && rows.length === 0) {
      continue;
    }
    days.push({
      day,
      label: `${WEEKDAYS_SHORT[weekday(day)] ?? ''} ${String(dateOf(day))}`,
      isToday: day === now.day,
      rows,
    });
  }
  return days;
}

/** "30 nov – 5 dez": the week's Monday and Saturday, the month once when they share it. */
export function weekLabel(monday: string): string {
  const saturday = addDays(monday, 5);
  const from =
    monthOf(monday) === monthOf(saturday)
      ? String(dateOf(monday))
      : `${String(dateOf(monday))} ${monthOf(monday)}`;
  return `${from} – ${String(dateOf(saturday))} ${monthOf(saturday)}`;
}

/** The parts of "Segunda, 30 nov · **11:30 – 12:30** · 60 min". */
export function appointmentLine(appointment: Appointment): {
  day: string;
  range: string;
  length: string;
} {
  const day = appointment.localDate;
  return {
    day: `${WEEKDAYS[weekday(day)] ?? ''}, ${String(dateOf(day))} ${monthOf(day)}`,
    range: timeRange(appointment.localStart, appointment.durationMinutes),
    length: `${String(appointment.durationMinutes)} min`,
  };
}

/** The appointment screen's way back, by the appointment's date. */
export function backLink(day: string, today: string): { label: 'Hoje' | 'Semana'; to: string } {
  return { label: day === today ? 'Hoje' : 'Semana', to: agendaPath(day, today) };
}
