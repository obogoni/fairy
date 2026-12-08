import { describe, expect, it } from 'vitest';
import { checkOutcome, type RawOutcome, type TurnContext } from './outcome.js';

const A = '0193a1b2-0000-7000-8000-00000000000a';
const B = '0193a1b2-0000-7000-8000-00000000000b';
const C = '0193a1b2-0000-7000-8000-00000000000c';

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

const proposal = (fields: Partial<Extract<RawOutcome, { type: 'proposal' }>> = {}): RawOutcome => ({
  type: 'proposal',
  patientName: 'Pedro',
  patientPhone: null,
  workplaceId: A,
  localDate: '2026-12-11',
  localStart: '15:00',
  durationMinutes: null,
  dateFrom: 'date',
  ...fields,
});

const proposed = (fields: Record<string, unknown>) => ({
  type: 'proposal',
  proposal: {
    kind: 'book',
    patientName: 'Pedro',
    patientPhone: null,
    workplaceId: A,
    localDate: '2026-12-11',
    localStart: '15:00',
    durationMinutes: 45,
    ...fields,
  },
});

describe('assistant outcome checks', () => {
  it("a proposal's fields pass the booking form's schemas, the phone is kept only when valid", () => {
    expect(checkOutcome(proposal({ patientPhone: '(11) 98888-7777' }), context)).toEqual(
      proposed({ patientPhone: '11988887777' }),
    );
    expect(checkOutcome(proposal({ patientPhone: '123' }), context)).toEqual(
      proposed({ patientPhone: null }),
    );
    expect(checkOutcome(proposal({ patientName: '  Pedro   Lima ' }), context)).toEqual(
      proposed({ patientName: 'Pedro Lima' }),
    );

    const asked = (field: string) => ({ type: 'question', field, choices: [] });
    expect(checkOutcome(proposal({ patientName: 'a'.repeat(81) }), context)).toEqual(
      asked('patientName'),
    );
    expect(checkOutcome(proposal({ patientName: null }), context)).toEqual(asked('patientName'));
    expect(checkOutcome(proposal({ patientName: '   ' }), context)).toEqual(asked('patientName'));
    expect(checkOutcome(proposal({ localStart: '25:00' }), context)).toEqual(asked('localStart'));
    expect(checkOutcome(proposal({ localStart: '3pm' }), context)).toEqual(asked('localStart'));
    expect(checkOutcome(proposal({ localDate: '2027-02-30' }), context)).toEqual(
      asked('localDate'),
    );
    expect(checkOutcome(proposal({ localDate: '11/12/2026' }), context)).toEqual(
      asked('localDate'),
    );
  });

  it('a missing length is the default and a length outside the options is asked', () => {
    expect(checkOutcome(proposal(), context)).toEqual(proposed({ durationMinutes: 45 }));
    expect(checkOutcome(proposal(), { ...context, defaultDurationMinutes: 90 })).toEqual(
      proposed({ durationMinutes: 90 }),
    );
    expect(checkOutcome(proposal({ durationMinutes: 120 }), context)).toEqual(
      proposed({ durationMinutes: 120 }),
    );
    for (const odd of [75, 15, 0, 45.5]) {
      expect(checkOutcome(proposal({ durationMinutes: odd }), context), String(odd)).toEqual({
        type: 'question',
        field: 'durationMinutes',
        choices: ['30', '45', '60', '90', '120'],
      });
    }
  });

  it('a question keeps only valid choices, at most 6, places in creation order', () => {
    const ask = (field: string, choices: string[]) =>
      checkOutcome({ type: 'question', field, choices } as RawOutcome, context);

    expect(ask('patientName', ['Pedro', 'Paulo'])).toEqual({
      type: 'question',
      field: 'patientName',
      choices: [],
    });
    expect(ask('workplaceId', [])).toEqual({
      type: 'question',
      field: 'workplaceId',
      choices: [A, B],
    });
    expect(ask('workplaceId', [B, A])).toEqual({
      type: 'question',
      field: 'workplaceId',
      choices: [A, B],
    });
    expect(ask('workplaceId', [B, 'Odonto Centro'])).toEqual({
      type: 'question',
      field: 'workplaceId',
      choices: [B],
    });
    expect(
      ask('localDate', ['2026-12-09', '2026-12-10', 'amanhã', '2026-12-17', '2026-13-01']),
    ).toEqual({
      type: 'question',
      field: 'localDate',
      choices: ['2026-12-10', '2026-12-17'],
    });
    expect(ask('localStart', ['15:00', '3pm', '24:00', '09:30'])).toEqual({
      type: 'question',
      field: 'localStart',
      choices: ['15:00', '09:30'],
    });
    expect(ask('durationMinutes', ['60', '75', 'uma hora', '30'])).toEqual({
      type: 'question',
      field: 'durationMinutes',
      choices: ['60', '30'],
    });
    const eight = ['08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];
    expect(ask('localStart', eight)).toEqual({
      type: 'question',
      field: 'localStart',
      choices: eight.slice(0, 6),
    });
    expect(ask('localStart', ['08:00', '08:00', '09:00'])).toEqual({
      type: 'question',
      field: 'localStart',
      choices: ['08:00', '09:00'],
    });
  });

  it('an unknown, archived or foreign workplace id becomes a question on the place', () => {
    const archived = '0193a1b2-0000-7000-8000-0000000000ad';
    for (const id of [C, archived, '0193a1b2-0000-7000-8000-ffffffffffff', 'Odonto Centro', null]) {
      expect(checkOutcome(proposal({ workplaceId: id }), context), String(id)).toEqual({
        type: 'question',
        field: 'workplaceId',
        choices: [A, B],
      });
    }
    // In a question's choices the unknown id is removed.
    expect(
      checkOutcome({ type: 'question', field: 'workplaceId', choices: [C, B] }, context),
    ).toEqual({ type: 'question', field: 'workplaceId', choices: [B] });
  });

  it("a date before today in the tenant's zone becomes a question, today at a past hour does not", () => {
    // 2026-12-10 02:30 UTC is 9 December, 23:30, in São Paulo: the turn's today is the 9th.
    const ninth = { ...context, today: '2026-12-09' };
    expect(checkOutcome(proposal({ localDate: '2026-12-09' }), ninth)).toEqual(
      proposed({ localDate: '2026-12-09' }),
    );
    expect(checkOutcome(proposal({ localDate: '2026-12-08' }), ninth)).toEqual({
      type: 'question',
      field: 'localDate',
      choices: [],
    });
    expect(checkOutcome(proposal({ localDate: '2025-12-31' }), ninth)).toEqual({
      type: 'question',
      field: 'localDate',
      choices: [],
    });
    // Only the date is compared: 08:00 today is proposed late at night.
    expect(checkOutcome(proposal({ localDate: '2026-12-09', localStart: '08:00' }), ninth)).toEqual(
      proposed({ localDate: '2026-12-09', localStart: '08:00' }),
    );
  });

  it("a bare weekday name that is today's is asked with today and a week later", () => {
    // Thursday 2026-12-10.
    for (const date of ['2026-12-10', '2026-12-17']) {
      expect(
        checkOutcome(proposal({ localDate: date, dateFrom: 'weekday' }), context),
        date,
      ).toEqual({
        type: 'question',
        field: 'localDate',
        choices: ['2026-12-10', '2026-12-17'],
      });
    }
    expect(checkOutcome(proposal({ localDate: '2026-12-10', dateFrom: 'today' }), context)).toEqual(
      proposed({ localDate: '2026-12-10' }),
    );
    expect(
      checkOutcome(proposal({ localDate: '2026-12-17', dateFrom: 'next_weekday' }), context),
    ).toEqual(proposed({ localDate: '2026-12-17' }));
    expect(
      checkOutcome(proposal({ localDate: '2026-12-11', dateFrom: 'weekday' }), context),
    ).toEqual(proposed({ localDate: '2026-12-11' }));
    expect(checkOutcome(proposal({ localDate: '2026-12-17', dateFrom: 'date' }), context)).toEqual(
      proposed({ localDate: '2026-12-17' }),
    );
  });

  it('with more than 6 places the place question offers no choices', () => {
    const places = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        id: `0193a1b2-0000-7000-8000-0000000001${String(index).padStart(2, '0')}`,
        name: `Local ${String(index + 1)}`,
      }));
    const six = { ...context, workplaces: places(6) };
    const seven = { ...context, workplaces: places(7) };
    const sixIds = six.workplaces.map((place) => place.id);

    // A proposal whose place is dropped.
    const dropped = proposal({ workplaceId: 'not-a-place' });
    expect(checkOutcome(dropped, six)).toEqual({
      type: 'question',
      field: 'workplaceId',
      choices: sixIds,
    });
    expect(checkOutcome(dropped, seven)).toEqual({
      type: 'question',
      field: 'workplaceId',
      choices: [],
    });

    // The provider asks, offering none, some or all of the places.
    const ask = (choices: string[]): RawOutcome => ({
      type: 'question',
      field: 'workplaceId',
      choices,
    });
    expect(checkOutcome(ask([]), six)).toMatchObject({ choices: sixIds });
    expect(checkOutcome(ask([sixIds[4] ?? '', sixIds[1] ?? '']), six)).toMatchObject({
      choices: [sixIds[1], sixIds[4]],
    });
    for (const offered of [
      [],
      [seven.workplaces[6]?.id ?? ''],
      seven.workplaces.map((p) => p.id),
    ]) {
      expect(checkOutcome(ask(offered), seven)).toEqual({
        type: 'question',
        field: 'workplaceId',
        choices: [],
      });
    }
  });
});
