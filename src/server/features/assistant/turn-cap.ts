import { Injectable } from '@nestjs/common';

/** Turns a tenant may make in a day, in its own time zone (D6, default 2). */
export const DAILY_TURN_CAP = 50;

/**
 * Each tenant's turns today, in this process's memory: a deploy resets it, and the workspace's
 * monthly spend limit stays the hard bound. A count is taken right before the provider is called,
 * so a turn counts once it reaches the provider, whatever its outcome.
 */
@Injectable()
export class TurnCap {
  private readonly counts = new Map<string, { day: string; turns: number }>();

  /** Counts a turn for `day` (the tenant's today); false, counting nothing, once at the cap. */
  take(tenantId: string, day: string): boolean {
    const current = this.counts.get(tenantId);
    const turns = current?.day === day ? current.turns : 0;
    if (turns >= DAILY_TURN_CAP) {
      return false;
    }
    this.counts.set(tenantId, { day, turns: turns + 1 });
    return true;
  }
}
