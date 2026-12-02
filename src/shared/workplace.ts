import { z } from 'zod';
import { normaliseTypedName } from './text.js';

/** The longest workplace name, after normalising. */
export const WORKPLACE_NAME_MAX = 60;

/**
 * The form a workplace name is stored and compared in (`normaliseTypedName`): NFC, invisible
 * format characters removed, trimmed, inner whitespace collapsed.
 */
export const normaliseWorkplaceName = normaliseTypedName;

export const workplaceNameSchema = z
  .string()
  .transform(normaliseWorkplaceName)
  .pipe(z.string().min(1).max(WORKPLACE_NAME_MAX));

/** `POST /workplaces`. */
export const createWorkplaceRequestSchema = z.strictObject({ name: workplaceNameSchema });

export type CreateWorkplaceRequest = z.input<typeof createWorkplaceRequestSchema>;

/** A workplace; `position` is its creation order, 1 for the first, and sets its colour. */
export const workplaceSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  position: z.number().int().min(1),
});

export type Workplace = z.infer<typeof workplaceSchema>;

/** `GET /workplaces`: every workplace of the tenant, in creation order. */
export const workplacesResponseSchema = z.object({ workplaces: z.array(workplaceSchema) });

export type WorkplacesResponse = z.infer<typeof workplacesResponseSchema>;

/**
 * The fixed palette (agenda-screens README, Look): the n-th workplace created takes the n-th
 * colour, archived ones included, so a colour never moves; the sixth starts over.
 */
export const WORKPLACE_PALETTE = ['#7C5CFF', '#C98A00', '#138A82', '#C2417A', '#2F6FD6'] as const;

export function workplaceColor(position: number): string {
  return WORKPLACE_PALETTE[(position - 1) % WORKPLACE_PALETTE.length] ?? WORKPLACE_PALETTE[0];
}
