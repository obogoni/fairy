import { CHOICES_MAX } from '../../../shared/assistant.js';
import { addDays, weekday } from '../../../shared/local-date.js';
import { plain } from './dentist-words.js';

/** A scheduled appointment as a turn reads it. Only `foundLines` decides what the model sees. */
export interface Found {
  id: string;
  patientName: string;
  patientPhone: string | null;
  workplaceId: string;
  localDate: string;
  localStart: string;
  durationMinutes: number;
}

/**
 * What the model searches by: the patient's name as written, and the appointment's current day,
 * start and place when the conversation says them (MC-01).
 */
export interface FindQuery {
  name: string;
  day?: string | undefined;
  start?: string | undefined;
  workplaceId?: string | undefined;
}

/**
 * The appointments a turn may read: the endpoint backs it with Postgres under the session's
 * tenant, one short transaction per call (D4); the eval with fixed rows. Nothing here writes.
 */
export interface TurnAgenda {
  /** Scheduled appointments in the search range that match, soonest first. */
  find(query: FindQuery): Promise<Found[]>;
  /** The scheduled appointment with this id in the search range, read again. */
  get(id: string): Promise<Found | undefined>;
}

/** Today to 41 days after: 42 days, the agenda's longest read (MC-01). */
export const SEARCH_DAYS = 42;

export function searchRange(today: string): { from: string; to: string } {
  return { from: today, to: addDays(today, SEARCH_DAYS - 1) };
}

function words(text: string): string[] {
  return plain(text)
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '');
}

/**
 * Each word of the query begins a word of the patient's name, case and accents aside; a word of
 * fewer than 2 letters matches nothing, so one letter never lists the agenda (MC-04).
 */
export function matchesName(query: string, patientName: string): boolean {
  const asked = words(query);
  const have = words(patientName);
  return (
    asked.length > 0 &&
    asked.every((word) => word.length >= 2 && have.some((own) => own.startsWith(word)))
  );
}

/** The rows on the query's day, at its start and at its place, each only when given (MC-01). */
export function narrow(found: Found[], query: FindQuery): Found[] {
  return found.filter(
    (row) =>
      (query.day === undefined || row.localDate === query.day) &&
      (query.start === undefined || row.localStart === query.start) &&
      (query.workplaceId === undefined || row.workplaceId === query.workplaceId),
  );
}

/** Every matching row of `rows`, which are the range's scheduled appointments, soonest first. */
export function search(rows: Found[], query: FindQuery): Found[] {
  return narrow(
    rows.filter((row) => matchesName(query.name, row.patientName)),
    query,
  );
}

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** The most rows a search sends the model, as many as a question offers (MC-05). */
export const FOUND_MAX = CHOICES_MAX;

/**
 * The search's answer to the model: id, patient name, date with its weekday, start and place of
 * the 6 soonest, then how many more there are. Never the phone or the length (MC-05).
 */
export function foundLines(found: Found[], workplaces: { id: string; name: string }[]): string {
  if (found.length === 0) {
    return 'No scheduled appointment matches.';
  }
  const more = found.length - FOUND_MAX;
  const lines = found.slice(0, FOUND_MAX).map((row) => {
    const place =
      workplaces.find((each) => each.id === row.workplaceId)?.name ?? 'an archived place';
    const day = `${row.localDate} ${WEEKDAYS[weekday(row.localDate)] ?? ''}`;
    return `${row.id} | ${row.patientName} | ${day} | ${row.localStart} | ${place}`;
  });
  return [...lines, ...(more > 0 ? [`and ${String(more)} more`] : [])].join('\n');
}

/**
 * An agenda of fixed rows, for the eval: the same range, name matching and narrowing as the
 * endpoint's, with no database. `rows` are scheduled appointments.
 */
export function fixedAgenda(rows: readonly Found[], today: string): TurnAgenda {
  const { from, to } = searchRange(today);
  const inRange = rows
    .filter((row) => row.localDate >= from && row.localDate <= to)
    .toSorted((a, b) =>
      a.localDate === b.localDate
        ? a.localStart.localeCompare(b.localStart)
        : a.localDate.localeCompare(b.localDate),
    );
  return {
    find: (query) => Promise.resolve(search(inRange, query)),
    get: (id) => Promise.resolve(inRange.find((row) => row.id === id)),
  };
}
