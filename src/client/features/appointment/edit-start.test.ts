import { describe, expect, it } from 'vitest';
import type { EditDraft, MoveMark } from './draft.js';
import { startEdit } from './proposal.js';

const ROCHA = '0193a1b2-0000-7000-8000-0000000000f1';
const MORAES = '0193a1b2-0000-7000-8000-0000000000f2';

const move: MoveMark = {
  appointmentId: ROCHA,
  fromDate: '2026-12-03',
  patientName: 'Juliana Rocha',
  patientPhone: '11900000002',
  workplaceId: '0193a1b2-0000-7000-8000-00000000000a',
  localDate: '2026-12-04',
  localStart: '11:30',
  durationMinutes: 60,
};

function edit(appointmentId: string, fields: Partial<EditDraft> = {}): EditDraft {
  return {
    tenantId: 't',
    appointmentId,
    appointmentDay: '2026-12-03',
    fields: {
      patientName: 'Juliana',
      patientPhone: '',
      day: '2026-12-03',
      localStart: '17:00',
      durationMinutes: 60,
      workplaceId: null,
    },
    ...fields,
  };
}

describe('how Editar consulta opens', () => {
  it('MC-28 a move for this appointment fills the form; with no move, the form opens as today', () => {
    expect(startEdit(ROCHA, move, undefined)).toEqual({ kind: 'move' });
    expect(startEdit(ROCHA, undefined, undefined)).toEqual({ kind: 'form' });
    expect(startEdit(ROCHA, undefined, edit(ROCHA))).toEqual({ kind: 'form' });
    expect(startEdit(MORAES, move, undefined)).toEqual({ kind: 'form' });
  });

  it('MC-29 an edit that came from this very move opens as the dentist left it', () => {
    expect(startEdit(ROCHA, move, edit(ROCHA, { proposal: move }))).toEqual({ kind: 'as-left' });
  });

  it("MC-32 another edit of this appointment asks; another appointment's opens its own form", () => {
    expect(startEdit(ROCHA, move, edit(ROCHA))).toEqual({ kind: 'ask' });
    expect(
      startEdit(ROCHA, move, edit(ROCHA, { proposal: { ...move, localStart: '09:00' } })),
    ).toEqual({ kind: 'ask' });
    expect(startEdit(ROCHA, move, edit(MORAES))).toEqual({
      kind: 'elsewhere',
      appointmentId: MORAES,
      day: '2026-12-03',
    });
    expect(startEdit(MORAES, move, edit(MORAES))).toEqual({ kind: 'ask' });
  });

  it('MC-32 an edit kept before its day was stored cannot be opened elsewhere and asks nothing', () => {
    const old = edit(MORAES);
    delete old.appointmentDay;
    expect(startEdit(ROCHA, move, old)).toEqual({ kind: 'move' });
  });
});
