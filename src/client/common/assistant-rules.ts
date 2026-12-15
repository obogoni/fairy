import {
  type AppointmentChoice,
  type AssistantField,
  type AssistantTurnResponse,
  assistantTurnResponseSchema,
  TEXT_MAX,
} from '../../shared/assistant.js';
import { bookingDay, editDay, nearDay } from './format.js';
import { type Workplace, workplaceColor } from '../../shared/workplace.js';

/** Whether "Enviar" may send `text`: 1 to 4,000 characters after trimming, as the turn takes. */
export function sendable(text: string): { ok: boolean; tooLong: boolean } {
  const length = text.trim().length;
  return { ok: length >= 1 && length <= TEXT_MAX, tooLong: length > TEXT_MAX };
}

const QUESTIONS: Record<AssistantField, string> = {
  workplaceId: 'Em qual local?',
  patientName: 'Qual o nome do paciente?',
  localDate: 'Em qual dia?',
  localStart: 'Em qual horário?',
  durationMinutes: 'Quanto tempo de consulta?',
  appointmentId: 'Qual consulta?',
};

/** A question about one field, in fixed words (AC 10). */
export function questionText(field: AssistantField): string {
  return QUESTIONS[field];
}

/** A choice as a tap shows it: a workplace with its colour dot, the rest as text. */
export interface ChoiceLabel {
  text: string;
  /** The workplace's colour, for a workplace choice. */
  dot?: string;
}

/**
 * A choice named from the form's own values: a workplace id by its name, a date as the day pill
 * names it ("Hoje", "Amanhã", "Seg, 14 dez"), a time as `HH:MM`, a length as "60 min".
 */
export function choiceLabel(
  field: AssistantField,
  value: string,
  context: { today: string; workplaces: ReadonlyMap<string, Workplace> },
): ChoiceLabel {
  switch (field) {
    case 'workplaceId': {
      const workplace = context.workplaces.get(value);
      return workplace === undefined
        ? { text: value }
        : { text: workplace.name, dot: workplaceColor(workplace.position) };
    }
    case 'localDate':
      return { text: nearDay(value, context.today) ?? editDay(value) };
    case 'durationMinutes':
      return { text: `${value} min` };
    default:
      return { text: value };
  }
}

const COUNT_WORDS = ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis'];

/** "Encontrei duas com esse nome.": the matches the cards show, counted in words (MC-23). */
export function countLine(count: number): string {
  return `Encontrei ${COUNT_WORDS[count] ?? String(count)} com esse nome.`;
}

/** "Quinta, 3 dez · 11:30": a card's day and start (capture 10). */
export function cardLine(appointment: AppointmentChoice): string {
  return `${bookingDay(appointment.localDate)} · ${appointment.localStart}`;
}

/** "Juliana Rocha · Qui, 3 dez · 11:30": a tapped card, on the dentist's side (MC-24). */
export function tappedLabel(appointment: AppointmentChoice): string {
  return `${appointment.patientName} · ${editDay(appointment.localDate)} · ${appointment.localStart}`;
}

/** What a turn's answer leads to on screen (AC 32, 34, 35). */
export type TurnResult =
  | { kind: 'answer'; response: AssistantTurnResponse }
  | { kind: 'capped' }
  | { kind: 'signed-out' }
  | { kind: 'unavailable' };

/**
 * `200` with a turn is the answer; `429` is the daily cap; `401` signs out; any other status,
 * a `200` that is not a turn, a failed connection and no answer in time are "unavailable".
 */
export function turnResult(
  answer: { status: number; body: unknown } | 'failed' | 'timeout',
): TurnResult {
  if (answer === 'failed' || answer === 'timeout') {
    return { kind: 'unavailable' };
  }
  if (answer.status === 200) {
    const parsed = assistantTurnResponseSchema.safeParse(answer.body);
    return parsed.success ? { kind: 'answer', response: parsed.data } : { kind: 'unavailable' };
  }
  if (answer.status === 429) {
    return { kind: 'capped' };
  }
  if (answer.status === 401) {
    return { kind: 'signed-out' };
  }
  return { kind: 'unavailable' };
}
