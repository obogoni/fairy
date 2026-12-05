import * as z from 'zod/mini';

/** `GET /session`: the signed-in tenant, or null when signed out. The id is opaque. */
export const sessionResponseSchema = z.object({ tenantId: z.nullable(z.uuid()) });

export type SessionResponse = z.infer<typeof sessionResponseSchema>;

/** Why a sign-in was refused. Nothing is created for any of them. */
export const refusalReasons = ['not_invited', 'unverified_address', 'invitation_taken'] as const;

export type RefusalReason = (typeof refusalReasons)[number];

/** `GET /auth/refusal`: the refused address, shown once and never stored (AD-003). */
export const refusalResponseSchema = z.object({
  reason: z.enum(refusalReasons),
  email: z.string(),
});

export type RefusalResponse = z.infer<typeof refusalResponseSchema>;
