import {
  isMoveMark,
  isProposalMark,
  type MoveMark,
  type ProposalMark,
} from '../../common/proposal.js';
import { readStored, readText, writeStored, writeText } from '../../common/tab-storage.js';

export type { MoveMark, ProposalMark };

/**
 * The booking form kept in this tab's storage (door 4, D4): it survives a reload and the
 * full-page sign-in, and leaves with the tab. Only for the tenant who typed it. Signing out
 * forgets it with every other `fairy.` key.
 */

export const DRAFT_KEY = 'fairy.booking-draft';
export const LAST_WORKPLACE_KEY = 'fairy.last-workplace';
export const EDIT_DRAFT_KEY = 'fairy.edit-draft';

export interface Draft {
  tenantId: string;
  submissionId: string;
  patientName: string;
  patientPhone: string;
  day: string;
  localStart: string;
  durationMinutes: number;
  workplaceId: string | null;
  /** Absent for a draft typed in the form, and for every draft written before Message box. */
  proposal?: ProposalMark;
}

function isDraft(value: unknown): value is Draft {
  const draft = value as Partial<Draft> | null;
  return (
    (draft?.proposal === undefined || isProposalMark(draft.proposal)) &&
    typeof draft?.tenantId === 'string' &&
    typeof draft.submissionId === 'string' &&
    typeof draft.patientName === 'string' &&
    typeof draft.patientPhone === 'string' &&
    typeof draft.day === 'string' &&
    typeof draft.localStart === 'string' &&
    typeof draft.durationMinutes === 'number' &&
    (typeof draft.workplaceId === 'string' || draft.workplaceId === null)
  );
}

/** The tab's draft when `tenantId` typed it; another tenant's draft is removed. */
export function readDraft(tenantId: string): Draft | undefined {
  return readStored(
    DRAFT_KEY,
    (value): value is Draft => isDraft(value) && value.tenantId === tenantId,
  );
}

export function writeDraft(draft: Draft): void {
  writeStored(DRAFT_KEY, draft);
}

export function clearDraft(): void {
  writeStored(DRAFT_KEY, undefined);
}

/** The workplace of the last booking saved in this tab (AD-012). */
export function readLastWorkplace(): string | null {
  return readText(LAST_WORKPLACE_KEY);
}

export function writeLastWorkplace(workplaceId: string): void {
  writeText(LAST_WORKPLACE_KEY, workplaceId);
}

/** A change typed in "Editar consulta", kept like the booking draft. */
export interface EditDraft {
  tenantId: string;
  appointmentId: string;
  /** The day the appointment is on now, which its edit screen's address needs. */
  appointmentDay?: string;
  fields: Omit<Draft, 'tenantId' | 'submissionId' | 'proposal'>;
  /** The assistant's move this edit started from; absent for an edit typed in the form. */
  proposal?: MoveMark;
}

function isEditDraft(value: unknown): value is EditDraft {
  const draft = value as Partial<EditDraft> | null;
  return (
    typeof draft?.tenantId === 'string' &&
    typeof draft.appointmentId === 'string' &&
    (draft.appointmentDay === undefined || typeof draft.appointmentDay === 'string') &&
    (draft.proposal === undefined || isMoveMark(draft.proposal)) &&
    isDraft({ ...draft.fields, tenantId: draft.tenantId, submissionId: '' })
  );
}

/**
 * The tab's change to `appointmentId` when `tenantId` typed it. Another tenant's is removed; a
 * change to another appointment of the same tenant is left for that appointment's form.
 */
export function readEditDraft(tenantId: string, appointmentId: string): EditDraft | undefined {
  const draft = readStored(
    EDIT_DRAFT_KEY,
    (value): value is EditDraft => isEditDraft(value) && value.tenantId === tenantId,
  );
  return draft?.appointmentId === appointmentId ? draft : undefined;
}

export function writeEditDraft(draft: EditDraft): void {
  writeStored(EDIT_DRAFT_KEY, draft);
}

export function clearEditDraft(): void {
  writeStored(EDIT_DRAFT_KEY, undefined);
}

/** The tab's edit of any appointment, when `tenantId` typed it; another tenant's is removed. */
export function readAnyEditDraft(tenantId: string): EditDraft | undefined {
  return readStored(
    EDIT_DRAFT_KEY,
    (value): value is EditDraft => isEditDraft(value) && value.tenantId === tenantId,
  );
}
