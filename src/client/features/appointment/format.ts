import { addDays, weekday } from '../../../shared/local-date.js';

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
const MONTHS = [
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

/** "Hoje" or "Amanhã" when it is, else the short date: how the form names its day. */
export function formDay(day: string, today: string): string {
  const label = dayLabel(day, today);
  return label === 'Hoje' || label === 'Amanhã' ? label : shortDate(day);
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

/** The line above "Salvar": "Hoje, 14:30 – 15:30 · Clínica Bela Vista", or null until it can say it. */
export function summaryLine(input: {
  day: string;
  today: string;
  start: string;
  minutes: number;
  workplace: string | undefined;
}): string | null {
  if (input.start === '' || input.workplace === undefined) {
    return null;
  }
  return `${formDay(input.day, input.today)}, ${timeRange(input.start, input.minutes)} · ${input.workplace}`;
}

/** A stored phone shown as typed in Brazil: (11) 98765-4321 or (11) 3456-7890. */
export function formatPhone(digits: string): string {
  const area = digits.slice(0, 2);
  const number = digits.slice(2);
  const split = number.length - 4;
  return `(${area}) ${number.slice(0, split)}-${number.slice(split)}`;
}
