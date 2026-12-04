import { z } from 'zod';

/**
 * Stable problem codes (RFC 9457 `type`). Clients branch on these, never on `title`.
 * `validation_error` is a 400: the request's content is invalid. `bad_request` is any other 4xx
 * Fairy doesn't handle on purpose, such as a body over the size limit (413). `unauthorized` is a
 * request with no live session (401); `too_many_requests` is over a route's rate limit (429).
 * `workplace_name_taken` is a workplace name the tenant already has (409, AD-008). `overlap` is a
 * booking whose time intersects others at any workplace (409, D7): nothing was saved, and its
 * `collisions` member lists them (`overlapProblemSchema` in appointment.ts). A change to an
 * appointment can also be refused with `not_past` ("Faltou" before its start), `not_scheduled`
 * (moving a cancelled or missed one), `invalid_transition` (between cancelled and missed) or
 * `workplace_archived` (a place no longer in use); archiving a workplace answers
 * `archive_unconfirmed` with `futureAppointments` until it is confirmed. All are 409.
 */
export const problemTypes = [
  'validation_error',
  'bad_request',
  'unauthorized',
  'not_found',
  'too_many_requests',
  'workplace_name_taken',
  'overlap',
  'not_past',
  'not_scheduled',
  'invalid_transition',
  'workplace_archived',
  'archive_unconfirmed',
  'service_unavailable',
  'internal_error',
] as const;

export type ProblemType = (typeof problemTypes)[number];

export const problemSchema = z.object({
  type: z.enum(problemTypes),
  title: z.string(),
  status: z.number().int(),
  errors: z.array(z.object({ path: z.string(), code: z.string() })).optional(),
});

export type Problem = z.infer<typeof problemSchema>;
