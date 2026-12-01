import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parse } from 'yaml';

interface Step {
  name?: string;
  run?: string;
}

it('deploy smoke check expects a signed-out session', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8')) as {
    jobs: Record<string, { steps: Step[] }>;
  };
  const smoke = Object.values(workflow.jobs)
    .flatMap((job) => job.steps)
    .find((step) => step.name === 'Smoke check');
  expect(smoke?.run).toContain('https://fairy.obogoni.dev/session');
  expect(smoke?.run).toContain(`test "$body" = '{"tenantId":null}'`);
  expect(smoke?.run).not.toContain('/hello');
});

it('the hello-world and DEMO_TENANT_ID are gone', () => {
  const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter(
      (path) => path !== '' && !path.startsWith('.specs/') && !path.startsWith('db/migrations/'),
    )
    // This file names what it looks for.
    .filter((path) => path !== 'tests/repo/tenant-slice.test.ts');
  const mentions = tracked.filter((path) => {
    try {
      return /DEMO_TENANT_ID/.test(readFileSync(path, 'utf8'));
    } catch {
      return false;
    }
  });
  expect(mentions).toEqual([]);
  expect(tracked.filter((path) => /features\/hello\//.test(path))).toEqual([]);
  const controllers = tracked.filter(
    (path) => path.startsWith('src/server/') && path.endsWith('.ts'),
  );
  for (const path of controllers) {
    expect(readFileSync(path, 'utf8'), path).not.toMatch(/@Controller\(\s*['"]hello['"]/);
  }
});
