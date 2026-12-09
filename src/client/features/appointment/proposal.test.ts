import { afterEach, expect, it, vi } from 'vitest';
import { DRAFT_KEY, type Draft, type ProposalMark, readDraft } from './draft.js';
import { markOf } from '../../common/proposal.js';
import { edited, originOf, proposalDraft, startForm, unsavedLine } from './proposal.js';

const ODONTO = '0193a1b2-0000-7000-8000-000000000002';
const BELA = '0193a1b2-0000-7000-8000-000000000001';

const PEDRO: ProposalMark = {
  patientName: 'Pedro Martins',
  patientPhone: '11987654321',
  workplaceId: ODONTO,
  localDate: '2026-12-03',
  localStart: '15:00',
  durationMinutes: 60,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

it('proposalDraft fills the form from a proposal with a new submission id', () => {
  const mark = markOf({ kind: 'book', ...PEDRO });
  expect(mark).toEqual(PEDRO);

  const draft = proposalDraft('tenant-a', mark, 'submission-1');
  expect(draft).toEqual({
    tenantId: 'tenant-a',
    submissionId: 'submission-1',
    patientName: 'Pedro Martins',
    patientPhone: '(11) 98765-4321',
    day: '2026-12-03',
    localStart: '15:00',
    durationMinutes: 60,
    workplaceId: ODONTO,
    proposal: PEDRO,
  });
  expect(proposalDraft('tenant-a', { ...PEDRO, patientPhone: null }, 'x').patientPhone).toBe('');
  expect(proposalDraft('tenant-a', mark, 'submission-2').submissionId).toBe('submission-2');
});

it('edited compares each field as the booking request normalises it', () => {
  const form = proposalDraft('tenant-a', PEDRO, 'submission-1');
  expect(edited(PEDRO, form)).toBe(false);
  expect(edited(PEDRO, { ...form, durationMinutes: 45 })).toBe(true);
  // Changed to 45 and back: what counts is what is saved.
  expect(edited(PEDRO, { ...form, durationMinutes: 60 })).toBe(false);
  expect(edited(PEDRO, { ...form, patientName: ' Pedro  Martins ' })).toBe(false);
  expect(edited(PEDRO, { ...form, patientPhone: '(11) 98765-4321' })).toBe(false);
  expect(edited(PEDRO, { ...form, patientPhone: '11987654321' })).toBe(false);
  expect(edited(PEDRO, { ...form, patientName: 'pedro martins' })).toBe(true);
  expect(edited(PEDRO, { ...form, patientPhone: '' })).toBe(true);
  expect(edited(PEDRO, { ...form, workplaceId: BELA })).toBe(true);
  expect(edited(PEDRO, { ...form, day: '2026-12-04' })).toBe(true);
  expect(edited(PEDRO, { ...form, localStart: '15:30' })).toBe(true);
  // A proposal with no phone, and none typed.
  const noPhone = { ...PEDRO, patientPhone: null };
  expect(edited(noPhone, proposalDraft('tenant-a', noPhone, 's'))).toBe(false);
  expect(
    edited(noPhone, { ...proposalDraft('tenant-a', noPhone, 's'), patientPhone: '11 3456-7890' }),
  ).toBe(true);
});

it('originOf sends origin only for a draft from a proposal', () => {
  const fromProposal = proposalDraft('tenant-a', PEDRO, 'submission-1');
  expect(originOf(fromProposal)).toEqual({ kind: 'assistant', edited: false });
  expect(originOf({ ...fromProposal, durationMinutes: 45 })).toEqual({
    kind: 'assistant',
    edited: true,
  });
  const typedDraft: Draft = { ...fromProposal };
  delete typedDraft.proposal;
  expect(originOf(typedDraft)).toBeUndefined();
});

/** A sessionStorage kept in a Map, as the browser's behaves. */
function fakeStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (index: number) => [...items.keys()].at(index) ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
    removeItem: (key: string) => {
      items.delete(key);
    },
    clear: () => {
      items.clear();
    },
  };
}

it('a stored draft without a proposal mark reads as a form draft', () => {
  const storage = fakeStorage();
  vi.stubGlobal('sessionStorage', storage);
  // As Nova consulta wrote it before Message box shipped.
  const before = {
    tenantId: 'tenant-a',
    submissionId: 'submission-1',
    patientName: 'Fernanda Dias',
    patientPhone: '',
    day: '2026-11-30',
    localStart: '14:30',
    durationMinutes: 60,
    workplaceId: BELA,
  };
  storage.setItem(DRAFT_KEY, JSON.stringify(before));
  const read = readDraft('tenant-a');
  expect(read).toEqual(before);
  expect(read?.proposal).toBeUndefined();
  expect(originOf(read as Draft)).toBeUndefined();

  // A mark that is not a proposal's fields drops the whole draft, as any malformed draft.
  storage.setItem(DRAFT_KEY, JSON.stringify({ ...before, proposal: { patientName: 'Pedro' } }));
  expect(readDraft('tenant-a')).toBeUndefined();
  expect(storage.getItem(DRAFT_KEY)).toBeNull();

  // A valid mark survives the round trip.
  storage.setItem(DRAFT_KEY, JSON.stringify(proposalDraft('tenant-a', PEDRO, 'submission-2')));
  expect(readDraft('tenant-a')?.proposal).toEqual(PEDRO);
});

it('startForm opens the proposal, the draft as left, or asks first', () => {
  const typedDraft: Draft = {
    tenantId: 'tenant-a',
    submissionId: 'submission-1',
    patientName: 'Fernanda Dias',
    patientPhone: '',
    day: '2026-11-30',
    localStart: '14:30',
    durationMinutes: 60,
    workplaceId: BELA,
  };
  const untyped = { ...typedDraft, patientName: '', localStart: '' };
  const fromPedro = proposalDraft('tenant-a', PEDRO, 'submission-2');

  expect(startForm(undefined, undefined)).toEqual({ kind: 'form' });
  expect(startForm(typedDraft, undefined)).toEqual({ kind: 'form' });
  expect(startForm(undefined, PEDRO)).toEqual({ kind: 'proposal' });
  expect(startForm(untyped, PEDRO)).toEqual({ kind: 'proposal' });
  expect(startForm(typedDraft, PEDRO)).toEqual({ kind: 'ask' });
  expect(startForm({ ...untyped, patientPhone: '11 9' }, PEDRO)).toEqual({ kind: 'ask' });
  // Back through "Ver conversa", even edited since.
  expect(startForm(fromPedro, PEDRO)).toEqual({ kind: 'as-left' });
  expect(startForm({ ...fromPedro, durationMinutes: 45 }, PEDRO)).toEqual({ kind: 'as-left' });
  // A draft from another proposal is another typed draft.
  expect(startForm(fromPedro, { ...PEDRO, localStart: '16:00' })).toEqual({ kind: 'ask' });
});

it('unsavedLine describes the draft in the summary format', () => {
  const today = '2026-11-30';
  const fernanda = {
    patientName: 'Fernanda Dias',
    patientPhone: '',
    day: today,
    localStart: '14:30',
    durationMinutes: 60,
    workplaceId: BELA,
  };
  expect(unsavedLine(fernanda, today, 'Clínica Bela Vista')).toEqual({
    line: 'Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?',
    keep: 'Continuar com Fernanda Dias',
    note: 'Se trocar, a de Fernanda Dias é descartada. Se continuar, o pedido fica no assistente.',
  });
  expect(unsavedLine({ ...fernanda, localStart: '' }, today, 'Clínica Bela Vista').line).toBe(
    'Fernanda Dias · Hoje · Clínica Bela Vista. O que fazer com ela?',
  );
  const phoneOnly = { ...fernanda, patientName: '', localStart: '', patientPhone: '11987654321' };
  expect(unsavedLine(phoneOnly, today, 'Clínica Bela Vista')).toEqual({
    line: 'Consulta sem nome · Hoje · Clínica Bela Vista. O que fazer com ela?',
    keep: 'Continuar com ela',
    note: 'Se trocar, ela é descartada. Se continuar, o pedido fica no assistente.',
  });
  expect(
    unsavedLine({ ...fernanda, day: '2026-12-03', localStart: '15:00' }, today, 'Odonto Centro')
      .line,
  ).toBe('Fernanda Dias · Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro. O que fazer com ela?');
  expect(unsavedLine(fernanda, today, undefined).line).toBe(
    'Fernanda Dias · Hoje, 14:30 – 15:30. O que fazer com ela?',
  );
});
