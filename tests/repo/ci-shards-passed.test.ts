import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const script = resolve('scripts/ci-shards-passed.sh');

function summary(result: string, skipAllowed: 'true' | 'false'): number | null {
  return spawnSync(script, [result, skipAllowed], { encoding: 'utf8' }).status;
}

it('passes when every shard succeeded', () => {
  expect(summary('success', 'false')).toBe(0);
  expect(summary('success', 'true')).toBe(0);
});

it('fails when a shard failed or was cancelled, docs-only or not', () => {
  for (const result of ['failure', 'cancelled']) {
    expect(summary(result, 'false'), result).toBe(1);
    expect(summary(result, 'true'), result).toBe(1);
  }
});

it('passes skipped shards only when the run is docs-only', () => {
  expect(summary('skipped', 'true')).toBe(0);
  // The unit tests failed, so the e2e shards were skipped: the gate must not pass.
  expect(summary('skipped', 'false')).toBe(1);
});

it('fails on anything it does not know, such as an empty result', () => {
  expect(summary('', 'true')).toBe(1);
  expect(summary('neutral', 'true')).toBe(1);
});
