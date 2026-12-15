import * as z from 'zod/mini';
import {
  type AssistantProposal,
  type BookingProposal,
  bookingProposalSchema,
  type MoveProposal,
  moveProposalSchema,
} from '../../shared/assistant.js';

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

/** The booking mark of a proposal, when it is a booking. */
export function bookingMark(
  proposal: AssistantProposal | null | undefined,
): ProposalMark | undefined {
  return proposal?.kind === 'book' ? markOf(proposal) : undefined;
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

/** The move an edit draft started from: the move proposal's fields, as the turn answered them. */
const moveMarkSchema = z.omit(moveProposalSchema, { kind: true });

export type MoveMark = z.infer<typeof moveMarkSchema>;

export function isMoveMark(value: unknown): value is MoveMark {
  return moveMarkSchema.safeParse(value).success;
}

/** The move mark of a proposal, when it is a move. */
export function moveMark(proposal: AssistantProposal | null | undefined): MoveMark | undefined {
  return proposal?.kind === 'move' ? z.parse(moveMarkSchema, proposal) : undefined;
}

/** Whether two move marks name the same move of the same appointment. */
export function sameMove(a: MoveMark | undefined, b: MoveMark | undefined): boolean {
  return (
    a !== undefined && b !== undefined && a.appointmentId === b.appointmentId && sameProposal(a, b)
  );
}

export type { MoveProposal };
