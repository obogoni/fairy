import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parse } from 'yaml';

interface Step {
  name?: string;
  run?: string;
}

it('deploy smoke check expects workplaces to need a session', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8')) as {
    jobs: Record<string, { steps: Step[] }>;
  };
  const smoke = Object.values(workflow.jobs)
    .flatMap((job) => job.steps)
    .find((step) => step.name === 'Smoke check');
  expect(smoke?.run).toContain('https://fairy.obogoni.dev/workplaces');
  expect(smoke?.run).toContain('test "$status" = 401');
});
