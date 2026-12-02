import { z } from 'zod';

/** The longest workplace name, after normalising. */
export const WORKPLACE_NAME_MAX = 60;

/**
 * The form a name is stored and compared in: Unicode NFC (an accent typed as one character or as
 * two compares equal), invisible format characters such as zero-width spaces removed, trimmed, and
 * inner whitespace collapsed to one space.
 */
export function normaliseWorkplaceName(name: string): string {
  return name
    .normalize('NFC')
    .replace(/\p{Cf}/gu, '')
    .trim()
    .replace(/\s+/g, ' ');
}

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
