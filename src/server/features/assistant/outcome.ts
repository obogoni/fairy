import * as z from 'zod/mini';
import { bookingDurations, fieldsShape, normalisePhone } from '../../../shared/appointment.js';
import {
  type AssistantField,
  type AssistantOutcome,
  CHOICES_MAX,
} from '../../../shared/assistant.js';
import { addDays, daysBetween, parseDay, weekday } from '../../../shared/local-date.js';
import type { Found } from './agenda.js';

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
      kind?: 'book' | 'move' | 'cancel' | undefined;
      appointmentId?: string | null | undefined;
      keepStart?: boolean | null | undefined;
      patientName?: string | null | undefined;
      patientPhone?: string | null | undefined;
      workplaceId?: string | null | undefined;
      localDate?: string | null | undefined;
      localStart?: string | null | undefined;
      durationMinutes?: number | null | undefined;
      dateFrom?: DateSource | null | undefined;
      /** The screenshots' chat as the model transcribed it: the word checks read it (AD-043). */
      screenshotText?: string | null | undefined;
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
    case 'appointmentId':
      return [];
  }
}

/** A date the dentist may be offered: valid, not before today, today's weekday asked (AD-028). */
function dateQuestion(
  raw: { localDate?: string | null | undefined; dateFrom?: DateSource | null | undefined },
  context: TurnContext,
): AssistantOutcome | undefined {
  const localDate = raw.localDate ?? '';
  if (!passes(fieldsShape.localDate, localDate) || daysBetween(context.today, localDate) < 0) {
    return question('localDate');
  }
  if (raw.dateFrom === 'weekday' && weekday(localDate) === weekday(context.today)) {
    return question('localDate', [context.today, addDays(context.today, 7)]);
  }
  return undefined;
}

/**
 * A move of `stored`, read again under the tenant (D5): the new date passes the booking's date
 * rules, the start is the new one or the stored one when the dentist keeps it, and the place and
 * length are the stored ones unless the conversation changes them. Name and phone stay stored.
 */
export function checkMove(
  raw: Extract<RawOutcome, { type: 'proposal' }>,
  context: TurnContext,
  stored: Found | undefined,
): AssistantOutcome {
  if (stored === undefined) {
    return question('appointmentId');
  }
  const asked = dateQuestion(raw, context);
  if (asked !== undefined) {
    return asked;
  }
  const localStart = raw.keepStart === true ? stored.localStart : (raw.localStart ?? '');
  if (!passes(fieldsShape.localStart, localStart)) {
    return question('localStart');
  }
  let workplaceId = stored.workplaceId;
  if (raw.workplaceId != null && raw.workplaceId !== stored.workplaceId) {
    const place = context.workplaces.find((each) => each.id === raw.workplaceId);
    if (place === undefined) {
      return question('workplaceId', placeChoices(context, []));
    }
    workplaceId = place.id;
  }
  const durationMinutes = raw.durationMinutes ?? stored.durationMinutes;
  if (!passes(fieldsShape.durationMinutes, durationMinutes)) {
    return question('durationMinutes', durationChoices);
  }
  return {
    type: 'proposal',
    proposal: {
      kind: 'move',
      appointmentId: stored.id,
      fromDate: stored.localDate,
      patientName: stored.patientName,
      patientPhone: stored.patientPhone,
      workplaceId,
      localDate: raw.localDate ?? '',
      localStart,
      durationMinutes,
    },
  };
}

/**
 * The question on `appointmentId` for the turn's last search: its rows as choices, soonest first,
 * at most 6, with the cards' data read under the tenant (MC-11); none found, no choices (MC-12).
 * The model's own choices for this field are never offered.
 */
export function appointmentQuestion(found: readonly Found[] | undefined): AssistantOutcome {
  const offered = (found ?? []).slice(0, CHOICES_MAX);
  if (offered.length === 0) {
    return question('appointmentId');
  }
  return {
    type: 'question',
    field: 'appointmentId',
    choices: offered.map((row) => row.id),
    appointments: offered.map(({ id, patientName, localDate, localStart, workplaceId }) => ({
      id,
      patientName,
      localDate,
      localStart,
      workplaceId,
    })),
  };
}

/** A cancel of `stored`, read again under the tenant; the model's own date is not read. */
export function checkCancel(stored: Found | undefined): AssistantOutcome {
  return stored === undefined
    ? question('appointmentId')
    : {
        type: 'proposal',
        proposal: { kind: 'cancel', appointmentId: stored.id, localDate: stored.localDate },
      };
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
  const asked = dateQuestion(raw, context);
  if (asked !== undefined) {
    return asked;
  }
  const localDate = raw.localDate ?? '';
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
