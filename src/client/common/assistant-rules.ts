import {
  type AssistantField,
  type AssistantTurnResponse,
  assistantTurnResponseSchema,
  TEXT_MAX,
} from '../../shared/assistant.js';
import { dayLabel, editDay } from './format.js';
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
    case 'localDate': {
      const label = dayLabel(value, context.today);
      return { text: label === 'Hoje' || label === 'Amanhã' ? label : editDay(value) };
    }
    case 'durationMinutes':
      return { text: `${value} min` };
    default:
      return { text: value };
  }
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
