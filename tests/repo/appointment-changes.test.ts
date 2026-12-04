import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** The status cell of a decision row in `.specs/STATE.md`. */
function statusOf(state: string, id: string): string | undefined {
  const row = state.split('\n').find((line) => line.startsWith(`| ${id} |`));
  const cells = row?.split(' | ');
  return cells?.[cells.length - 2];
}

it('the docs list the new problem types and mark the hidden controls ended by #9', () => {
  const framework = readFileSync('docs/conventions/framework.md', 'utf8');
  for (const type of [
    'not_past',
    'not_scheduled',
    'invalid_transition',
    'workplace_archived',
    'archive_unconfirmed',
  ]) {
    expect(framework, type).toContain(`\`${type}\` (409`);
  }

  const design = readFileSync('.design/first-version.md', 'utf8');
  expect(design).toContain(
    '| [Appointment changes](#appointment-changes) | move, cancel, faltou and archive | built in #9 |',
  );

  const state = readFileSync('.specs/STATE.md', 'utf8');
  for (const id of ['AD-007', 'AD-010', 'AD-013']) {
    expect(statusOf(state, id), id).toBe('ended by #9');
  }
});
