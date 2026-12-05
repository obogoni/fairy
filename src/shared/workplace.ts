import * as z from 'zod/mini';
import { problemSchema } from './problem.js';
import { normaliseTypedName } from './text.js';

/** The longest workplace name, after normalising. */
export const WORKPLACE_NAME_MAX = 60;

/**
 * The form a workplace name is stored and compared in (`normaliseTypedName`): NFC, invisible
 * format characters removed, trimmed, inner whitespace collapsed.
 */
export const normaliseWorkplaceName = normaliseTypedName;

export const workplaceNameSchema = z.pipe(
  z.pipe(z.string(), z.transform(normaliseWorkplaceName)),
  z.string().check(z.minLength(1), z.maxLength(WORKPLACE_NAME_MAX)),
);

/** `POST /workplaces`. */
export const createWorkplaceRequestSchema = z.strictObject({ name: workplaceNameSchema });

export type CreateWorkplaceRequest = z.input<typeof createWorkplaceRequestSchema>;

/**
 * A workplace; `position` is its creation order over every workplace, archived ones included, 1
 * for the first, and sets its colour. `archivedAt` is null while it is active (door 2).
 */
export const workplaceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  position: z.int().check(z.minimum(1)),
  archivedAt: z.nullable(z.string()),
});

export type Workplace = z.infer<typeof workplaceSchema>;

/** `GET /workplaces`: the active workplaces in creation order; every one with `archived=include`. */
export const workplacesQuerySchema = z.strictObject({
  archived: z.optional(z.literal('include')),
});

export type WorkplacesQuery = z.infer<typeof workplacesQuerySchema>;

export const workplacesResponseSchema = z.object({ workplaces: z.array(workplaceSchema) });

export type WorkplacesResponse = z.infer<typeof workplacesResponseSchema>;

/** `POST /workplaces/{id}/archive`: unconfirmed, it only counts the future appointments. */
export const archiveWorkplaceRequestSchema = z.strictObject({ confirmed: z.boolean() });

export type ArchiveWorkplaceRequest = z.infer<typeof archiveWorkplaceRequestSchema>;

/** `409 archive_unconfirmed`: nothing was archived; the place has this many future appointments. */
export const archiveUnconfirmedProblemSchema = z.extend(problemSchema, {
  type: z.literal('archive_unconfirmed'),
  futureAppointments: z.int().check(z.minimum(0)),
});

export type ArchiveUnconfirmedProblem = z.infer<typeof archiveUnconfirmedProblemSchema>;

/**
 * The fixed palette (agenda-screens README, Look): the n-th workplace created takes the n-th
 * colour, archived ones included, so a colour never moves; the sixth starts over.
 */
export const WORKPLACE_PALETTE = ['#7C5CFF', '#C98A00', '#138A82', '#C2417A', '#2F6FD6'] as const;

export function workplaceColor(position: number): string {
  return WORKPLACE_PALETTE[(position - 1) % WORKPLACE_PALETTE.length] ?? WORKPLACE_PALETTE[0];
}
