import type { BookingProposal } from '../../shared/assistant.js';

/**
 * The assistant's proposal a booking draft started from, in the booking request's own fields:
 * the proposal mark. It holds the form's fields only, never the conversation (D2).
 */
export interface ProposalMark {
  patientName: string;
  patientPhone: string | null;
  workplaceId: string;
  localDate: string;
  localStart: string;
  durationMinutes: number;
}

export function isProposalMark(value: unknown): value is ProposalMark {
  const mark = value as Partial<ProposalMark> | null;
  return (
    typeof mark?.patientName === 'string' &&
    (typeof mark.patientPhone === 'string' || mark.patientPhone === null) &&
    typeof mark.workplaceId === 'string' &&
    typeof mark.localDate === 'string' &&
    typeof mark.localStart === 'string' &&
    typeof mark.durationMinutes === 'number'
  );
}

/** The proposal mark of an assistant's proposal: its six fields, as the turn answered them. */
export function markOf(proposal: BookingProposal): ProposalMark {
  return {
    patientName: proposal.patientName,
    patientPhone: proposal.patientPhone,
    workplaceId: proposal.workplaceId,
    localDate: proposal.localDate,
    localStart: proposal.localStart,
    durationMinutes: proposal.durationMinutes,
  };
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
