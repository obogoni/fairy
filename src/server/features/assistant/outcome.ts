import * as z from 'zod/mini';
import { bookingDurations, fieldsShape, normalisePhone } from '../../../shared/appointment.js';
import {
  type AssistantField,
  type AssistantOutcome,
  CHOICES_MAX,
} from '../../../shared/assistant.js';
import { addDays, daysBetween, parseDay, weekday } from '../../../shared/local-date.js';

/** What a turn knows of the agenda: read under the tenant each turn, or fixed by an eval case. */
export interface TurnContext {
  /** Today in the tenant's zone, `YYYY-MM-DD`. */
  today: string;
  timeZone: string;
  defaultDurationMinutes: number;
  /** The tenant's active workplaces, in creation order. */
  workplaces: { id: string; name: string }[];
}

/**
 * Where the model read a proposal's date from. `weekday` is a bare weekday name ("quinta"),
 * `next_weekday` one said to be next week's ("quinta que vem").
 */
export const dateSources = [
  'today',
  'tomorrow',
  'weekday',
  'next_weekday',
  'date',
  'other',
] as const;

export type DateSource = (typeof dateSources)[number];

/** The outcome as the model's tool call gives it, before any of Fairy's checks. */
export type RawOutcome =
  | {
      type: 'proposal';
      patientName?: string | null | undefined;
      patientPhone?: string | null | undefined;
      workplaceId?: string | null | undefined;
      localDate?: string | null | undefined;
      localStart?: string | null | undefined;
      durationMinutes?: number | null | undefined;
      dateFrom?: DateSource | null | undefined;
    }
  | { type: 'question'; field: AssistantField; choices: string[] }
  | { type: 'nothing' };

const durationChoices = bookingDurations.map(String);

function question(field: AssistantField, choices: string[] = []): AssistantOutcome {
  return { type: 'question', field, choices: [...new Set(choices)].slice(0, CHOICES_MAX) };
}

function passes(schema: z.core.$ZodType, value: unknown): boolean {
  return z.safeParse(schema, value).success;
}

/**
 * Every active place, in creation order; none past `CHOICES_MAX`, so the dentist types the place
 * rather than miss one that was cut (AD-031).
 */
function placeChoices(context: TurnContext, offered: string[]): string[] {
  if (context.workplaces.length > CHOICES_MAX) {
    return [];
  }
  const kept = context.workplaces.filter((place) => offered.includes(place.id));
  return (kept.length > 0 ? kept : context.workplaces).map((place) => place.id);
}

/** The choices that are valid values for `field`, as form values; never words (door 3). */
function validChoices(field: AssistantField, choices: string[], context: TurnContext): string[] {
  switch (field) {
    case 'patientName':
      return [];
    case 'workplaceId':
      return placeChoices(context, choices);
    case 'localDate':
      return choices.filter(
        (choice) => parseDay(choice) !== undefined && daysBetween(context.today, choice) >= 0,
      );
    case 'localStart':
      return choices.filter((choice) => passes(fieldsShape.localStart, choice));
    case 'durationMinutes':
      return choices.filter((choice) => durationChoices.includes(choice));
  }
}

/**
 * Fairy's checks on the model's outcome (D5, AD-028): a proposal passes the booking form's field
 * schemas and names an active workplace of the tenant, its date is not before today, and a bare
 * weekday name that is today's is asked; a question keeps only valid choices. Anything that fails
 * becomes a question on the first field that failed.
 */
export function checkOutcome(raw: RawOutcome, context: TurnContext): AssistantOutcome {
  if (raw.type === 'nothing') {
    return { type: 'nothing' };
  }
  if (raw.type === 'question') {
    return question(raw.field, validChoices(raw.field, raw.choices, context));
  }

  const name = z.safeParse(fieldsShape.patientName, raw.patientName ?? '');
  if (!name.success) {
    return question('patientName');
  }
  const workplace = context.workplaces.find((place) => place.id === raw.workplaceId);
  if (workplace === undefined) {
    return question('workplaceId', placeChoices(context, []));
  }
  const localDate = raw.localDate ?? '';
  if (!passes(fieldsShape.localDate, localDate) || daysBetween(context.today, localDate) < 0) {
    return question('localDate');
  }
  if (raw.dateFrom === 'weekday' && weekday(localDate) === weekday(context.today)) {
    return question('localDate', [context.today, addDays(context.today, 7)]);
  }
  const localStart = raw.localStart ?? '';
  if (!passes(fieldsShape.localStart, localStart)) {
    return question('localStart');
  }
  const durationMinutes = raw.durationMinutes ?? context.defaultDurationMinutes;
  if (!passes(fieldsShape.durationMinutes, durationMinutes)) {
    return question('durationMinutes', durationChoices);
  }
  return {
    type: 'proposal',
    proposal: {
      kind: 'book',
      patientName: name.data,
      // The phone is optional and never asked: one that is not a phone is left out.
      patientPhone: normalisePhone(raw.patientPhone ?? '') ?? null,
      workplaceId: workplace.id,
      localDate,
      localStart,
      durationMinutes,
    },
  };
}
