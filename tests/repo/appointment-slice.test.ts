import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parse } from 'yaml';

interface Step {
  name?: string;
  run?: string;
}

it('deploy smoke check expects appointments to need a session', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8')) as {
    jobs: Record<string, { steps: Step[] }>;
  };
  const smoke = Object.values(workflow.jobs)
    .flatMap((job) => job.steps)
    .find((step) => step.name === 'Smoke check');
  const run = smoke?.run ?? '';
  const call = run.indexOf(
    "'https://fairy.obogoni.dev/appointments?from=2026-12-02&to=2026-12-02'",
  );
  expect(call).toBeGreaterThan(-1);
  expect(run.indexOf('test "$status" = 401', call)).toBeGreaterThan(call);
});
