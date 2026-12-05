import * as z from 'zod/mini';

/** The default lengths Ajustes offers, in minutes. */
export const durationOptions = [30, 45, 60, 90] as const;

/** The time zones Ajustes offers, as IANA ids. */
export const timeZoneOptions = [
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Rio_Branco',
  'America/Noronha',
] as const;

export type DefaultDuration = (typeof durationOptions)[number];
export type TimeZone = (typeof timeZoneOptions)[number];

const durationSchema = z.union(durationOptions.map((value) => z.literal(value)));
const timeZoneSchema = z.enum(timeZoneOptions);

/** `GET /settings` and the answer to `PATCH /settings`. */
export const settingsSchema = z.object({
  defaultDurationMinutes: durationSchema,
  timeZone: timeZoneSchema,
});

export type Settings = z.infer<typeof settingsSchema>;

/** `PATCH /settings`: one field or both, nothing else. */
export const updateSettingsRequestSchema = z
  .strictObject({
    defaultDurationMinutes: z.optional(durationSchema),
    timeZone: z.optional(timeZoneSchema),
  })
  .check(
    z.refine((body) => body.defaultDurationMinutes !== undefined || body.timeZone !== undefined, {
      error: 'At least one setting',
    }),
  );

export type UpdateSettingsRequest = z.infer<typeof updateSettingsRequestSchema>;
