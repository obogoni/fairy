import { addDays, weekday } from '../../shared/local-date.js';

export const WEEKDAYS = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;
export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const MONTHS_SHORT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;
export const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const;

/** "Ontem", "Hoje" or "Amanhã" for those days relative to `today`, else null. */
export function dayLabel(day: string, today: string): 'Ontem' | 'Hoje' | 'Amanhã' | null {
  if (day === today) {
    return 'Hoje';
  }
  if (day === addDays(today, 1)) {
    return 'Amanhã';
  }
  if (day === addDays(today, -1)) {
    return 'Ontem';
  }
  return null;
}

/** "Quarta, 2 de dezembro": the date line over a day (capture 04). */
export function longDate(day: string): string {
  const [, month, date] = day.split('-').map(Number);
  return `${WEEKDAYS[weekday(day)] ?? ''}, ${String(date)} de ${MONTHS[(month ?? 1) - 1] ?? ''}`;
}

/** "Qui, 10/12": a date on a chip or in a summary. */
export function shortDate(day: string): string {
  const [, month, date] = day.split('-');
  return `${WEEKDAYS_SHORT[weekday(day)] ?? ''}, ${date ?? ''}/${month ?? ''}`;
}

/** "Hoje" or "Amanhã" for those days, else null: the forms name every other day by its date. */
export function nearDay(day: string, today: string): 'Hoje' | 'Amanhã' | null {
  const label = dayLabel(day, today);
  return label === 'Ontem' ? null : label;
}

/** "Hoje" or "Amanhã" when it is, else the short date: how the form names its day. */
export function formDay(day: string, today: string): string {
  return nearDay(day, today) ?? shortDate(day);
}

/** A day by weekday, date and month: "Ter, 1 dez" or "Terça, 1 dez" with the long names. */
function weekdayDate(day: string, weekdays: readonly string[]): string {
  const [, month, date] = day.split('-').map(Number);
  return `${weekdays[weekday(day)] ?? ''}, ${String(date)} ${MONTHS_SHORT[(month ?? 1) - 1] ?? ''}`;
}

/** The clock time `minutes` after `start` (`HH:MM`), past midnight wrapping round. */
export function endTime(start: string, minutes: number): string {
  const [hours, mins] = start.split(':').map(Number);
  const total = ((hours ?? 0) * 60 + (mins ?? 0) + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** "14:00 – 15:00". */
export function timeRange(start: string, minutes: number): string {
  return `${start} – ${endTime(start, minutes)}`;
}

/** "Quinta, 3 dez": the booking form's summary names a day that is neither today nor tomorrow. */
export function bookingDay(day: string): string {
  return weekdayDate(day, WEEKDAYS);
}

/**
 * When a booking is, as the booking form says it, in two parts: the day ("Hoje", "Quinta, 3 dez")
 * and the rest (", 14:30 – 15:30" or " · 15:00 – 16:00"), empty while no start is chosen.
 */
export function whenParts(
  day: string,
  today: string,
  start: string,
  minutes: number,
): { day: string; rest: string } {
  const near = nearDay(day, today);
  const name = near ?? bookingDay(day);
  if (start === '') {
    return { day: name, rest: '' };
  }
  return { day: name, rest: `${near === null ? ' ·' : ','} ${timeRange(start, minutes)}` };
}

/** "Hoje, 14:30 – 15:30" or "Quinta, 3 dez · 15:00 – 16:00"; the day alone with no start. */
export function whenLine(day: string, today: string, start: string, minutes: number): string {
  const parts = whenParts(day, today, start, minutes);
  return `${parts.day}${parts.rest}`;
}

/**
 * The line above "Salvar" in two parts, the day first, so the form can set it in bold (capture
 * 08); null until the start and the place are chosen.
 */
export function summaryParts(input: {
  day: string;
  today: string;
  start: string;
  minutes: number;
  workplace: string | undefined;
}): { day: string; rest: string } | null {
  if (input.start === '' || input.workplace === undefined) {
    return null;
  }
  const parts = whenParts(input.day, input.today, input.start, input.minutes);
  return { day: parts.day, rest: `${parts.rest} · ${input.workplace}` };
}

/**
 * The line above "Salvar": "Hoje, 14:30 – 15:30 · Clínica Bela Vista" or "Quinta, 3 dez · 15:00 –
 * 16:00 · Odonto Centro" (capture 08), or null until it can say it.
 */
export function summaryLine(input: Parameters<typeof summaryParts>[0]): string | null {
  const parts = summaryParts(input);
  return parts === null ? null : `${parts.day}${parts.rest}`;
}

/** A stored phone shown as typed in Brazil: (11) 98765-4321 or (11) 3456-7890. */
export function formatPhone(digits: string): string {
  const area = digits.slice(0, 2);
  const number = digits.slice(2);
  const split = number.length - 4;
  return `(${area}) ${number.slice(0, split)}-${number.slice(split)}`;
}

/**
 * "Ter, 1 dez": the booking and edit forms' chip for a day that is neither today nor tomorrow
 * (captures 08 and 14).
 */
export function editDay(day: string): string {
  return weekdayDate(day, WEEKDAYS_SHORT);
}

/** "seg 30": a day by its short weekday and date, in a line of text. */
export function weekdayDay(day: string): string {
  return `${(WEEKDAYS_SHORT[weekday(day)] ?? '').toLowerCase()} ${String(Number(day.slice(8)))}`;
}

/** "seg 30, 11:30". */
function changePoint(day: string, start: string): string {
  return `${weekdayDay(day)}, ${start}`;
}

/** Where an appointment is: its day, start and place. */
export interface Slot {
  day: string;
  start: string;
  workplaceId: string | null;
}

/**
 * The edit form's line above "Salvar alterações": "Era seg 30, 11:30 → agora ter 1, 11:30 · Odonto
 * Centro" while the day, the start or the place differs from the stored one; else null, and null
 * until the new start and place are chosen.
 */
export function changeLine(stored: Slot, chosen: Slot, place: string | undefined): string | null {
  if (chosen.start === '' || chosen.workplaceId === null || place === undefined) {
    return null;
  }
  if (
    stored.day === chosen.day &&
    stored.start === chosen.start &&
    stored.workplaceId === chosen.workplaceId
  ) {
    return null;
  }
  return `Era ${changePoint(stored.day, stored.start)} → agora ${changePoint(chosen.day, chosen.start)} · ${place}`;
}
