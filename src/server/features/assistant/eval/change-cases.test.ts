import { describe, expect, it } from 'vitest';
import type { AssistantOutcome, MoveProposal } from '../../../../shared/assistant.js';
import {
  FakeProvider,
  findReply,
  toolReply,
} from '../../../test-support/fake-assistant-provider.js';
import type { ProviderReply } from '../claude.provider.js';
import {
  allEvalCases,
  changeCases,
  changeTags,
  type EvalCase,
  evalCases,
  type Expected,
} from './cases.js';
import { matches, runCase } from './run-eval.js';

const FAKE_PHONE = /^119000000\d\d$/;

/** What a perfect model sends for a turn: its search when it needs one, then the outcome. */
function perfectReplies(evalCase: EvalCase): ProviderReply[] {
  return evalCase.turns.flatMap((turn) => {
    const replies: ProviderReply[] = turn.search === undefined ? [] : [findReply(turn.search)];
    const expected = turn.expect;
    if (expected.type === 'change') {
      const proposal = expected.proposal;
      replies.push(
        toolReply(
          proposal.kind === 'cancel'
            ? { type: 'proposal', kind: 'cancel', appointmentId: proposal.appointmentId }
            : {
                type: 'proposal',
                kind: 'move',
                appointmentId: proposal.appointmentId,
                localDate: proposal.localDate,
                localStart: proposal.localStart,
                dateFrom: 'date',
              },
        ),
      );
    } else if (expected.type === 'question') {
      replies.push(toolReply({ type: 'question', field: expected.field, choices: [] }));
    } else {
      replies.push(toolReply({ type: 'nothing' }));
    }
    return replies;
  });
}

describe('assistant eval, Move and cancel', () => {
  it('MC-38 holds at least 12 move and cancel cases, each with its own fixed appointments', () => {
    expect(changeCases.length).toBeGreaterThanOrEqual(12);
    expect(allEvalCases).toEqual([...evalCases, ...changeCases]);
    const ids = allEvalCases.map((evalCase) => evalCase.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const tag of changeTags) {
      expect(
        changeCases.filter((evalCase) => evalCase.tags.includes(tag)).length,
        tag,
      ).toBeGreaterThan(0);
    }
    for (const evalCase of changeCases) {
      const where = evalCase.id;
      const appointments = evalCase.appointments ?? [];
      expect(appointments.length, where).toBeGreaterThan(0);
      expect(
        evalCase.tags.some((tag) => tag === 'move' || tag === 'cancel'),
        where,
      ).toBe(true);
      for (const appointment of appointments) {
        expect(
          evalCase.workplaces.map((place) => place.id),
          where,
        ).toContain(appointment.workplaceId);
        if (appointment.patientPhone !== null) {
          expect(appointment.patientPhone, where).toMatch(FAKE_PHONE);
        }
      }
      for (const turn of evalCase.turns) {
        if (turn.expect.type === 'change') {
          expect(
            appointments.map((appointment) => appointment.id),
            where,
          ).toContain(turn.expect.proposal.appointmentId);
        }
      }
    }
  });

  it('MC-38 a perfect model passes every move and cancel case through the turn and its search', async () => {
    for (const evalCase of changeCases) {
      const result = await runCase(evalCase, new FakeProvider(...perfectReplies(evalCase)));
      expect(result.pass, `${evalCase.id}: ${JSON.stringify(result.got)}`).toBe(true);
      expect(result.dateRuleBroken, evalCase.id).toBe(false);
    }
  });

  it('MC-38 scores a move or cancel on its kind, its appointment and the move fields', () => {
    const proposal: MoveProposal = {
      kind: 'move',
      appointmentId: 'a',
      fromDate: '2026-12-10',
      patientName: 'Juliana Rocha',
      patientPhone: null,
      workplaceId: 'w',
      localDate: '2026-12-11',
      localStart: '11:30',
      durationMinutes: 60,
    };
    const move: Expected = { type: 'change', proposal };
    const got = (value: unknown): AssistantOutcome =>
      ({ type: 'proposal', proposal: value }) as AssistantOutcome;
    expect(matches(move, got(proposal))).toBe(true);
    expect(matches(move, got({ ...proposal, appointmentId: 'b' }))).toBe(false);
    expect(matches(move, got({ ...proposal, localStart: '12:00' }))).toBe(false);
    expect(matches(move, got({ ...proposal, localDate: '2026-12-14' }))).toBe(false);
    expect(
      matches(move, got({ kind: 'cancel', appointmentId: 'a', localDate: '2026-12-10' })),
    ).toBe(false);
    const cancel: Expected = {
      type: 'change',
      proposal: { kind: 'cancel', appointmentId: 'a', localDate: '2026-12-10' },
    };
    expect(
      matches(cancel, got({ kind: 'cancel', appointmentId: 'a', localDate: '2026-12-10' })),
    ).toBe(true);
    expect(
      matches(cancel, got({ kind: 'cancel', appointmentId: 'b', localDate: '2026-12-10' })),
    ).toBe(false);
    expect(matches(cancel, { type: 'question', field: 'appointmentId', choices: [] })).toBe(false);
  });
});
