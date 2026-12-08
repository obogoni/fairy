import * as z from 'zod/mini';
import { type BookingProposal, bookingProposalSchema } from '../../shared/assistant.js';

/**
 * The assistant's proposal a booking draft started from, in the booking request's own fields:
 * the proposal mark. It holds the form's fields only, never the conversation (D2).
 */
const proposalMarkSchema = z.omit(bookingProposalSchema, { kind: true });

export type ProposalMark = z.infer<typeof proposalMarkSchema>;

export function isProposalMark(value: unknown): value is ProposalMark {
  return proposalMarkSchema.safeParse(value).success;
}

/** The proposal mark of an assistant's proposal: its six fields, as the turn answered them. */
export function markOf(proposal: BookingProposal): ProposalMark {
  return z.parse(proposalMarkSchema, proposal);
}

/** Whether two marks name the same proposal, field by field. */
export function sameProposal(a: ProposalMark | undefined, b: ProposalMark | undefined): boolean {
  return (
    a !== undefined &&
    b !== undefined &&
    a.patientName === b.patientName &&
    a.patientPhone === b.patientPhone &&
    a.workplaceId === b.workplaceId &&
    a.localDate === b.localDate &&
    a.localStart === b.localStart &&
    a.durationMinutes === b.durationMinutes
  );
}
