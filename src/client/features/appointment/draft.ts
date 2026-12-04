/**
 * The booking form kept in this tab's sessionStorage (door 4, D4): it survives a reload and the
 * full-page sign-in, and leaves with the tab. Only for the tenant who typed it. Every read and
 * write tolerates storage being unavailable: the form then lives in memory only.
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
}

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, value);
    }
  } catch {
    // Storage refused: nothing to keep.
  }
}

function isDraft(value: unknown): value is Draft {
  const draft = value as Partial<Draft> | null;
  return (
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
  const raw = read(DRAFT_KEY);
  if (raw === null) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  if (isDraft(parsed) && parsed.tenantId === tenantId) {
    return parsed;
  }
  write(DRAFT_KEY, null);
  return undefined;
}

export function writeDraft(draft: Draft): void {
  write(DRAFT_KEY, JSON.stringify(draft));
}

export function clearDraft(): void {
  write(DRAFT_KEY, null);
}

/** The workplace of the last booking saved in this tab (AD-012). */
export function readLastWorkplace(): string | null {
  return read(LAST_WORKPLACE_KEY);
}

export function writeLastWorkplace(workplaceId: string): void {
  write(LAST_WORKPLACE_KEY, workplaceId);
}

/** A change typed in "Editar consulta", kept like the booking draft. */
export interface EditDraft {
  tenantId: string;
  appointmentId: string;
  fields: Omit<Draft, 'tenantId' | 'submissionId'>;
}

function isEditDraft(value: unknown): value is EditDraft {
  const draft = value as Partial<EditDraft> | null;
  return (
    typeof draft?.tenantId === 'string' &&
    typeof draft.appointmentId === 'string' &&
    isDraft({ ...draft.fields, tenantId: draft.tenantId, submissionId: '' })
  );
}

/**
 * The tab's change to `appointmentId` when `tenantId` typed it. Another tenant's is removed; a
 * change to another appointment of the same tenant is left for that appointment's form.
 */
export function readEditDraft(tenantId: string, appointmentId: string): EditDraft | undefined {
  const raw = read(EDIT_DRAFT_KEY);
  if (raw === null) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  if (!isEditDraft(parsed) || parsed.tenantId !== tenantId) {
    write(EDIT_DRAFT_KEY, null);
    return undefined;
  }
  return parsed.appointmentId === appointmentId ? parsed : undefined;
}

export function writeEditDraft(draft: EditDraft): void {
  write(EDIT_DRAFT_KEY, JSON.stringify(draft));
}

export function clearEditDraft(): void {
  write(EDIT_DRAFT_KEY, null);
}

/** Signing out in this tab forgets the forms and the remembered workplace. */
export function forgetBooking(): void {
  write(DRAFT_KEY, null);
  write(EDIT_DRAFT_KEY, null);
  write(LAST_WORKPLACE_KEY, null);
}
