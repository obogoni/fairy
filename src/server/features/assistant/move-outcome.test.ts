import { describe, expect, it } from 'vitest';
import type { Found } from './agenda.js';
import { checkMove, type RawOutcome, type TurnContext } from './outcome.js';

const A = '0193a1b2-0000-7000-8000-00000000000a';
const B = '0193a1b2-0000-7000-8000-00000000000b';
const JULIANA = '0193a1b2-0000-7000-8000-0000000000f1';

/** Thursday 10 December 2026, two active places in creation order. */
const context: TurnContext = {
  today: '2026-12-10',
  timeZone: 'America/Sao_Paulo',
  defaultDurationMinutes: 45,
  workplaces: [
    { id: A, name: 'Odonto Centro' },
    { id: B, name: 'Clínica Bela Vista' },
  ],
};

/** Juliana Rocha, today at 11:30 in Odonto Centro, 60 minutes. */
const stored: Found = {
  id: JULIANA,
  patientName: 'Juliana Rocha',
  patientPhone: '11900000002',
  workplaceId: A,
  localDate: '2026-12-10',
  localStart: '11:30',
  durationMinutes: 60,
};

type Proposal = Extract<RawOutcome, { type: 'proposal' }>;

const move = (fields: Partial<Proposal> = {}): Proposal => ({
  type: 'proposal',
  kind: 'move',
  appointmentId: JULIANA,
  localDate: '2026-12-11',
  localStart: '14:00',
  dateFrom: 'weekday',
  ...fields,
});

describe('a move proposal', () => {
  it('MC-07 with no new day asks the day', () => {
    expect(checkMove(move({ localDate: null, dateFrom: null }), context, stored)).toEqual({
      type: 'question',
      field: 'localDate',
      choices: [],
    });
  });

  it('MC-08 with a new day and no time asks the time, unless the dentist keeps it', () => {
    expect(checkMove(move({ localStart: null }), context, stored)).toEqual({
      type: 'question',
      field: 'localStart',
      choices: [],
    });
    expect(checkMove(move({ localStart: null, keepStart: false }), context, stored)).toEqual({
      type: 'question',
      field: 'localStart',
      choices: [],
    });
    expect(checkMove(move({ localStart: null, keepStart: true }), context, stored)).toMatchObject({
      type: 'proposal',
      proposal: { kind: 'move', localDate: '2026-12-11', localStart: '11:30' },
    });
  });

  it("MC-09 never proposes a date before today and asks today or a week later for today's weekday", () => {
    expect(checkMove(move({ localDate: '2026-12-09', dateFrom: 'date' }), context, stored)).toEqual(
      {
        type: 'question',
        field: 'localDate',
        choices: [],
      },
    );
    expect(
      checkMove(move({ localDate: '2026-12-10', dateFrom: 'weekday' }), context, stored),
    ).toEqual({
      type: 'question',
      field: 'localDate',
      choices: ['2026-12-10', '2026-12-17'],
    });
    expect(checkMove(move({ localDate: 'amanhã', dateFrom: 'other' }), context, stored)).toEqual({
      type: 'question',
      field: 'localDate',
      choices: [],
    });
  });

  it('MC-15 asks which appointment when the proposed one was not read again as scheduled', () => {
    expect(checkMove(move(), context, undefined)).toEqual({
      type: 'question',
      field: 'appointmentId',
      choices: [],
    });
  });
});
