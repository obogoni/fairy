import type { Counter, Histogram, Meter } from '@opentelemetry/api';

/** How a turn ended, in the `assistant.turn` log line and the metrics' `outcome` attribute. */
export type TurnOutcome = 'proposal' | 'question' | 'nothing' | 'capped' | 'unavailable';

/** What the dentist sent, the turns counter's `input` attribute: a screenshot or text only. */
export type TurnInput = 'image' | 'text';

/** A proposal's kind, the `kind` attribute of the proposals counter. */
export type ProposalKind = 'book' | 'move' | 'cancel';

/** Turns by outcome, their duration, and proposals by kind. Bounded attributes only. */
export class AssistantMetrics {
  private readonly turns: Counter;
  private readonly duration: Histogram;
  private readonly proposals: Counter;

  constructor(meter: Meter) {
    this.turns = meter.createCounter('fairy.assistant.turns', {
      description: 'Assistant turns, by outcome and by whether a screenshot was sent',
    });
    this.duration = meter.createHistogram('fairy.assistant.turn.duration', {
      description: 'Assistant turn duration, by outcome',
      unit: 's',
    });
    this.proposals = meter.createCounter('fairy.assistant.proposals', {
      description: 'Assistant proposals, by kind',
    });
  }

  record(
    outcome: TurnOutcome,
    seconds: number,
    input: TurnInput,
    proposalKind?: ProposalKind,
  ): void {
    this.turns.add(1, { outcome, input });
    this.duration.record(seconds, { outcome });
    if (proposalKind !== undefined) {
      this.proposals.add(1, { kind: proposalKind });
    }
  }
}
