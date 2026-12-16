import { describe, expect, it } from 'vitest';
import {
  FakeProvider,
  findReply,
  toolReply,
} from '../../../test-support/fake-assistant-provider.js';
import type { ProviderReply } from '../claude.provider.js';
import { buildRequest } from '../prompt.js';
import { allEvalCases, type EvalCase, screenshotTags } from './cases.js';
import { contextOf, runCase } from './run-eval.js';
import { everyEvalCase, screenshotCases } from './screenshot-cases.js';
import { chats, type ScreenshotName, transcription } from './screenshots/chats.js';
import { loadScreenshot } from './screenshots/load.js';

/** What a perfect model sends: its search when it needs one, then the outcome and its transcript. */
function perfectReplies(evalCase: EvalCase): ProviderReply[] {
  const said = transcription(evalCase.id as ScreenshotName);
  return evalCase.turns.flatMap((turn) => {
    const replies: ProviderReply[] = turn.search === undefined ? [] : [findReply(turn.search)];
    const expected = turn.expect;
    if (expected.type === 'proposal') {
      replies.push(
        toolReply({
          type: 'proposal',
          ...expected.proposal,
          durationMinutes: null,
          dateFrom: 'date',
          screenshotText: said,
        }),
      );
    } else if (expected.type === 'change') {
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
                screenshotText: said,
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

/** A JPEG's width and height, from its first start-of-frame marker. */
function jpegSize(bytes: Buffer): { width: number; height: number } {
  let at = 2;
  while (at < bytes.length) {
    const marker = bytes[at + 1] ?? 0;
    if (marker >= 0xc0 && marker <= 0xc3) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  throw new Error('no start-of-frame marker');
}

const instructions = (): string => {
  const request = buildRequest(contextOf(screenshotCases[0] as EvalCase), [], { text: 'oi' });
  const system = request.system;
  return Array.isArray(system) ? system.map((block) => block.text).join('\n') : (system ?? '');
};

const expecting = (id: string) => screenshotCases.find((evalCase) => evalCase.id === id)?.turns;

describe('assistant eval, Screenshots', () => {
  it('SHOT-23 holds the 8 screenshot cases, each a committed JPEG at the size the browser sends', () => {
    expect(screenshotCases).toHaveLength(8);
    expect(screenshotCases.map((evalCase) => evalCase.tags)).toEqual(
      screenshotTags.map((tag) => [tag]),
    );
    expect(everyEvalCase).toEqual([...allEvalCases, ...screenshotCases]);
    const ids = everyEvalCase.map((evalCase) => evalCase.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const name of Object.keys(chats) as ScreenshotName[]) {
      const bytes = Buffer.from(loadScreenshot(name).data, 'base64');
      expect([bytes[0], bytes[1], bytes[2]], name).toEqual([0xff, 0xd8, 0xff]);
      expect(bytes.length, name).toBeLessThan(2_000_000);
      expect(jpegSize(bytes), name).toEqual({ width: 922, height: 2_048 });
    }
  });

  it('SHOT-23 a perfect model passes every screenshot case through the turn and its search', async () => {
    for (const evalCase of screenshotCases) {
      const result = await runCase(evalCase, new FakeProvider(...perfectReplies(evalCase)));
      expect(result.pass, `${evalCase.id}: ${JSON.stringify(result.got)}`).toBe(true);
      expect(result.dateRuleBroken, evalCase.id).toBe(false);
    }
  });

  it('SHOT-02 the header name is the patient name, and a case expects it', () => {
    expect(instructions()).toContain(
      "The contact name at the top of the chat, in its header, is the patient's name.",
    );
    expect(expecting('header-name')?.[0]?.expect).toMatchObject({
      type: 'proposal',
      proposal: { patientName: chats['header-name'].header },
    });
  });

  it("SHOT-03 the dentist's note names the patient over the header, and a case expects it", () => {
    expect(instructions()).toContain(
      'When the dentist\'s note names the patient ("é para a filha dela, Ana"), the note\'s name wins.',
    );
    expect(expecting('note-names-patient')?.[0]?.expect).toMatchObject({
      proposal: { patientName: 'Sofia Mendes' },
    });
  });

  it('SHOT-04 a screenshot with no chat or no request is nothing, and a case expects it', () => {
    expect(instructions()).toContain(
      'A screenshot that shows no chat, or a chat with no appointment request in it, is "nothing".',
    );
    expect(expecting('not-a-chat')?.[0]?.expect).toEqual({ type: 'nothing' });
  });

  it('SHOT-05 a phone number or a group in the header asks the name, and cases expect it', () => {
    expect(instructions()).toContain(
      "A phone number or a group's name in the header is not a name: with no name in the note, ask patientName.",
    );
    expect(expecting('no-header-name')?.[0]?.expect).toEqual({
      type: 'question',
      field: 'patientName',
    });
    expect(expecting('group-chat')?.[0]?.expect).toEqual({
      type: 'question',
      field: 'patientName',
    });
  });

  it('SHOT-06 a move or cancel from a screenshot searches and proposes as from text', async () => {
    for (const id of ['screenshot-move', 'screenshot-cancel']) {
      const evalCase = screenshotCases.find((each) => each.id === id) as EvalCase;
      expect(evalCase.turns[0]?.search, id).toBeDefined();
      const provider = new FakeProvider(...perfectReplies(evalCase));
      const result = await runCase(evalCase, provider);
      expect(result.got[0], id).toMatchObject({
        type: 'proposal',
        proposal: { kind: id === 'screenshot-move' ? 'move' : 'cancel' },
      });
      // The search ran: the turn's second call carries its result.
      expect(provider.requests.length, id).toBe(2);
    }
  });
});
