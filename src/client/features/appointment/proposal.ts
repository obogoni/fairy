import { type BookingOrigin, normalisePhone } from '../../../shared/appointment.js';
import { normaliseTypedName } from '../../../shared/text.js';
import { formatPhone, whenLine } from '../../common/format.js';
import { sameMove, sameProposal } from '../../common/proposal.js';
import type { Draft, EditDraft, MoveMark, ProposalMark } from './draft.js';
import type { Fields } from './fields.js';

/** A stored phone as the form shows it: "(11) 98765-4321", or empty for none. */
function phoneField(phone: string | null): string {
  if (phone === null) {
    return '';
  }
  const digits = normalisePhone(phone);
  return typeof digits === 'string' ? formatPhone(digits) : phone;
}

/** Nova consulta filled with a proposal, under a new submission id, carrying its mark. */
export function proposalDraft(tenantId: string, mark: ProposalMark, submissionId: string): Draft {
  return {
    tenantId,
    submissionId,
    patientName: mark.patientName,
    patientPhone: phoneField(mark.patientPhone),
    day: mark.localDate,
    localStart: mark.localStart,
    durationMinutes: mark.durationMinutes,
    workplaceId: mark.workplaceId,
    proposal: mark,
  };
}

/**
 * Whether what is on the form differs from the proposal it started from, each field compared as
 * `POST /appointments` normalises it: the name's spaces and the phone's punctuation do not count.
 */
export function edited(mark: ProposalMark, fields: Fields): boolean {
  return (
    normaliseTypedName(fields.patientName) !== normaliseTypedName(mark.patientName) ||
    (normalisePhone(fields.patientPhone) ?? null) !==
      (mark.patientPhone === null ? null : (normalisePhone(mark.patientPhone) ?? null)) ||
    fields.workplaceId !== mark.workplaceId ||
    fields.day !== mark.localDate ||
    fields.localStart !== mark.localStart ||
    fields.durationMinutes !== mark.durationMinutes
  );
}

/** The `origin` a save sends: only for a draft that came from a proposal (door 1). */
export function originOf(draft: Draft): BookingOrigin | undefined {
  return draft.proposal === undefined
    ? undefined
    : { kind: 'assistant', edited: edited(draft.proposal, draft) };
}

/** A draft worth keeping: something was typed. */
export function typed(draft: Fields): boolean {
  return draft.patientName !== '' || draft.patientPhone !== '' || draft.localStart !== '';
}

export type FormStart =
  /** No proposal: the tab's draft, or a new form. */
  | { kind: 'form' }
  /** The proposal fills the form. */
  | { kind: 'proposal' }
  /** The tab's draft came from this proposal: it opens as it was left. */
  | { kind: 'as-left' }
  /** Another typed draft is in the tab: it shows, and the dentist chooses (AC 26). */
  | { kind: 'ask' };

/** How Nova consulta opens, from the tab's draft and the proposal handed to it, if any. */
export function startForm(
  stored: Draft | undefined,
  proposal: ProposalMark | undefined,
): FormStart {
  if (proposal === undefined) {
    return { kind: 'form' };
  }
  if (stored === undefined || !typed(stored)) {
    return { kind: 'proposal' };
  }
  return sameProposal(stored.proposal, proposal) ? { kind: 'as-left' } : { kind: 'ask' };
}

/** The unsaved-booking sheet's words for the draft it would discard (AD-034). */
export interface UnsavedText {
  line: string;
  keep: string;
  note: string;
}

/**
 * "Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?": the draft in
 * the booking form's summary format, dropping what it lacks; with no patient, "Consulta sem nome".
 */
export function unsavedLine(
  draft: Fields,
  today: string,
  place: string | undefined,
  kind: 'booking' | 'edit' = 'booking',
): UnsavedText {
  const name = normaliseTypedName(draft.patientName);
  const when = [whenLine(draft.day, today, draft.localStart, draft.durationMinutes), place]
    .filter((part) => part !== undefined)
    .join(' · ');
  return {
    line: `${name === '' ? 'Consulta sem nome' : name} · ${when}. O que fazer com ela?`,
    keep: name === '' ? 'Continuar com ela' : `Continuar com ${name}`,
    note:
      name === ''
        ? 'Se trocar, ela é descartada. Se continuar, o pedido fica no assistente.'
        : `Se trocar, ${kind === 'edit' ? 'a alteração' : 'a'} de ${name} é descartada. Se continuar, o pedido fica no assistente.`,
  };
}

export type EditStart =
  /** No move for this form: the tab's edit of this appointment, or the appointment. */
  | { kind: 'form' }
  /** The move fills the form (MC-28). */
  | { kind: 'move' }
  /** The tab's edit came from this very move: it opens as the dentist left it (MC-29). */
  | { kind: 'as-left' }
  /** Another edit of this appointment is in the tab: it shows, and the dentist chooses (MC-32). */
  | { kind: 'ask' }
  /** Another appointment's edit is in the tab: its own form opens to ask (MC-32). */
  | { kind: 'elsewhere'; appointmentId: string; day: string };

/**
 * How Editar consulta for `appointmentId` opens, from the move handed to it, if any, and the
 * tab's edit of any appointment. An edit kept before its day was stored cannot be opened
 * elsewhere, and is left as opening another edit leaves it.
 */
export function startEdit(
  appointmentId: string,
  handed: MoveMark | undefined,
  draft: EditDraft | undefined,
): EditStart {
  if (handed === undefined) {
    return { kind: 'form' };
  }
  if (draft !== undefined && !sameMove(draft.proposal, handed)) {
    if (draft.appointmentId === appointmentId) {
      return { kind: 'ask' };
    }
    if (draft.appointmentDay !== undefined) {
      return { kind: 'elsewhere', appointmentId: draft.appointmentId, day: draft.appointmentDay };
    }
  }
  if (draft?.appointmentId === appointmentId) {
    return { kind: 'as-left' };
  }
  return handed.appointmentId === appointmentId ? { kind: 'move' } : { kind: 'form' };
}
