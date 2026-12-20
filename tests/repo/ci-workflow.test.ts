import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parse } from 'yaml';

interface Step {
  id?: string;
  name?: string;
  if?: string;
  run?: string;
  uses?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
}
interface Job {
  name: string;
  if?: string;
  strategy?: { 'fail-fast'?: boolean; matrix?: Record<string, unknown[]> };
  environment?: string;
  needs?: string | string[];
  outputs?: Record<string, string>;
  services?: Record<string, { image: string }>;
  steps: Step[];
}
interface Workflow {
  on: Record<string, unknown>;
  jobs: Record<string, Job>;
}

const workflow = parse(readFileSync('.github/workflows/ci.yml', 'utf8')) as Workflow;

function jobRunning(command: string): string {
  for (const [name, job] of Object.entries(workflow.jobs)) {
    if (job.steps.some((step) => step.run?.includes(command))) {
      return name;
    }
  }
  throw new Error(`No job runs: ${command}`);
}

function stepRunning(command: string): Step {
  const step = workflow.jobs[jobRunning(command)]?.steps.find((s) => s.run?.includes(command));
  if (!step) throw new Error(`No step runs: ${command}`);
  return step;
}

const notDocsOnly = "needs.checks.outputs.docs-only != 'true'";

function needs(job: string): string[] {
  const value = workflow.jobs[job]?.needs ?? [];
  return Array.isArray(value) ? value : [value];
}

/** True when `job` runs only after `before`, directly or through other jobs. */
function after(job: string, before: string): boolean {
  return needs(job).some((dep) => dep === before || after(dep, before));
}

it('ci workflow runs the eight gates on pull requests', () => {
  expect(Object.keys(workflow.on)).toContain('pull_request');

  const gates = {
    install: jobRunning('pnpm install --frozen-lockfile'),
    format: jobRunning('pnpm format:check'),
    lint: jobRunning('pnpm lint'),
    typecheck: jobRunning('pnpm typecheck'),
    migrations: jobRunning('scripts/check-migrations-untouched.sh'),
    unit: jobRunning('pnpm test:unit'),
    integration: jobRunning('pnpm test:int'),
    schema: jobRunning('scripts/check-schema-sync.sh'),
    build: jobRunning('pnpm build'),
    e2e: jobRunning('playwright test'),
  };

  // Tests, build and e2e only run once the static checks pass, and e2e runs against the build.
  for (const gate of [gates.unit, gates.integration, gates.schema, gates.build, gates.e2e]) {
    expect(after(gate, gates.typecheck)).toBe(true);
  }
  expect(after(gates.e2e, gates.build)).toBe(true);
  expect(after(gates.e2e, gates.integration)).toBe(true);

  // And in order inside each job: a gate runs only after the ones before it pass.
  const order = (job: string, commands: string[]) =>
    commands.map((command) =>
      (workflow.jobs[job]?.steps ?? []).findIndex((step) => step.run?.includes(command)),
    );
  const checks = order(gates.install, [
    'pnpm install --frozen-lockfile',
    'pnpm format:check',
    'pnpm typecheck',
    'scripts/check-migrations-untouched.sh',
    'scripts/ci-scope.sh',
  ]);
  expect(checks).toEqual([...checks].sort((a, b) => a - b));
  expect(checks[0]).toBeGreaterThanOrEqual(0);
  const tests = order(gates.unit, [
    'pnpm test:unit',
    'pnpm test:int',
    'scripts/check-schema-sync.sh',
  ]);
  expect(tests).toEqual([...tests].sort((a, b) => a - b));
  expect(tests[0]).toBeGreaterThanOrEqual(0);
  expect(gates.format).toBe(gates.install);
  expect(gates.lint).toBe(gates.install);
  expect(gates.typecheck).toBe(gates.install);
  expect(gates.migrations).toBe(gates.install);
});

it('the checks job decides the scope on pull requests only', () => {
  const checks = workflow.jobs.checks;
  const step = stepRunning('scripts/ci-scope.sh');
  expect(jobRunning('scripts/ci-scope.sh')).toBe('checks');
  expect(step.run).toBe('scripts/ci-scope.sh "origin/${{ github.base_ref }}"');
  expect(step.if).toBe("github.event_name == 'pull_request'");
  expect(step.id).toBe('scope');
  expect(checks?.outputs?.['docs-only']).toBe('${{ steps.scope.outputs.docs-only }}');
});

it('build and end to end skip on docs-only pull requests', () => {
  for (const job of [jobRunning('pnpm build'), jobRunning('playwright test')]) {
    expect(workflow.jobs[job]?.if, job).toBe(notDocsOnly);
    expect(needs(job), job).toContain('checks');
  }
});

it('the test job runs only unit tests on docs-only pull requests', () => {
  const unit = stepRunning('pnpm test:unit');
  const integration = stepRunning('pnpm test:int');
  const schema = stepRunning('scripts/check-schema-sync.sh');
  // The unit tests and the schema check run once, in the first shard.
  expect(unit.if).toBe('strategy.job-index == 0');
  expect(unit.run).not.toContain('pnpm test:int');
  expect(integration.if).toBe(notDocsOnly);
  expect(schema.if).toBe(`${notDocsOnly} && strategy.job-index == 0`);
  expect(jobRunning('pnpm test:unit')).toBe(jobRunning('pnpm test:int'));
  expect(workflow.jobs[jobRunning('pnpm test:int')]?.if).toBeUndefined();

  const services = workflow.jobs[jobRunning('pnpm test:int')]?.services ?? {};
  expect(services.postgres?.image).toBe(`\${{ ${notDocsOnly} && 'postgres:19' || '' }}`);
  expect(services.oidc?.image).toBe(
    `\${{ ${notDocsOnly} && 'ghcr.io/navikt/mock-oauth2-server:7.0.2' || '' }}`,
  );
});

// protect-main requires these four by name (gh api repos/obogoni/fairy/rulesets/28016692).
const required = [
  'Install, format, lint, types, migrations',
  'Unit and integration tests, schema in sync',
  'Build',
  'End to end, phone and desktop',
];

it('job names match the required checks', () => {
  const names = Object.values(workflow.jobs).map((job) => job.name);
  for (const name of required) {
    expect(
      names.filter((n) => n === name),
      name,
    ).toHaveLength(1);
  }
  expect(names).toContain('Assistant eval');
});

/** The summary job holding `name`, and the shard job it reads. */
function summaryOf(name: string): { id: string; job: Job; shards: string } {
  const entry = Object.entries(workflow.jobs).find(([, job]) => job.name === name);
  if (!entry) throw new Error(`No job named ${name}`);
  const [id, job] = entry;
  const shards = needs(id).find((dep) => workflow.jobs[dep]?.strategy?.matrix);
  if (!shards) throw new Error(`${name} reads no matrix job`);
  return { id, job, shards };
}

it('the e2e gate is a summary of its shards, decided by the shards script', () => {
  const { job, shards } = summaryOf('End to end, phone and desktop');
  expect(shards).toBe(jobRunning('playwright test'));
  // It runs whatever the shards did, so a failed or cancelled shard is reported, not skipped.
  expect(job.if).toBe('always()');
  expect(job.steps.map((step) => step.run).filter(Boolean)).toEqual([
    `scripts/ci-shards-passed.sh "\${{ needs.${shards}.result }}" "\${{ needs.checks.outputs.docs-only == 'true' }}"`,
  ]);
  expect(workflow.jobs[shards]?.strategy?.['fail-fast']).toBe(false);
});

it('the tests gate is a summary of its shards, which never skip', () => {
  const { job, shards } = summaryOf('Unit and integration tests, schema in sync');
  expect(shards).toBe(jobRunning('pnpm test:int'));
  expect(job.if).toBe('always()');
  expect(job.steps.map((step) => step.run).filter(Boolean)).toEqual([
    `scripts/ci-shards-passed.sh "\${{ needs.${shards}.result }}" false`,
  ]);
  expect(workflow.jobs[shards]?.strategy?.['fail-fast']).toBe(false);
  // Every e2e shard waits for every test shard, not for the summary alone.
  expect(needs(jobRunning('playwright test'))).toContain(shards);
});

it('every shard argument comes from the matrix, never a literal', () => {
  const shardArgs = Object.values(workflow.jobs).flatMap((job) =>
    job.steps.filter((step) => step.run?.includes('--shard')),
  );
  expect(shardArgs.length).toBeGreaterThan(0);
  for (const step of shardArgs) {
    expect(step.run).toContain('--shard="$((SHARD_INDEX + 1))/${SHARD_TOTAL}"');
    expect(step.run?.match(/--shard/g)).toHaveLength(1);
    expect(step.env).toEqual({
      SHARD_INDEX: '${{ strategy.job-index }}',
      SHARD_TOTAL: '${{ strategy.job-total }}',
    });
  }
  // Every matrix job shards by that argument.
  for (const [id, job] of Object.entries(workflow.jobs)) {
    if (job.strategy?.matrix) {
      expect(
        job.steps.some((step) => step.run?.includes('--shard')),
        id,
      ).toBe(true);
    }
  }
});

it('ci: the assistant-eval job runs the eval in staging only when the assistant changed', () => {
  const job = workflow.jobs['assistant-eval'];
  expect(jobRunning('pnpm eval:assistant')).toBe('assistant-eval');
  expect(job?.name).toBe('Assistant eval');
  expect(job?.if).toBe("github.event_name == 'pull_request'");
  expect(job?.environment).toBe('staging');

  const steps = job?.steps ?? [];
  const scope = steps.findIndex((step) => step.run?.includes('scripts/assistant-eval-scope.sh'));
  const run = steps.findIndex((step) => step.run?.includes('pnpm eval:assistant'));
  expect(steps[scope]).toMatchObject({
    id: 'scope',
    run: 'scripts/assistant-eval-scope.sh "origin/${{ github.base_ref }}"',
  });
  expect(steps[scope]?.if).toBeUndefined();
  // The scope script diffs against the base branch, so the checkout holds its history.
  expect(steps[0]).toMatchObject({ uses: 'actions/checkout@v4', with: { 'fetch-depth': 0 } });
  expect(scope).toBeGreaterThan(0);
  expect(run).toBeGreaterThan(scope);
  expect(steps[run]?.run).toBe('pnpm eval:assistant');
  expect(steps[run]?.env).toEqual({ ANTHROPIC_API_KEY: '${{ secrets.ANTHROPIC_API_KEY }}' });
  // Every step after the scope, install included, runs only when the assistant changed.
  for (const step of steps.slice(scope + 1)) {
    expect(step.if, step.name ?? step.uses ?? step.run).toBe(
      "steps.scope.outputs.assistant-changed == 'true'",
    );
  }
  // No other job holds the key.
  for (const [name, other] of Object.entries(workflow.jobs)) {
    if (name !== 'assistant-eval') {
      expect(JSON.stringify(other), name).not.toContain('ANTHROPIC_API_KEY');
    }
  }
});

it('adr 0019 records the docs-only scope', () => {
  const adr = readFileSync(
    'docs/adr/0019-skip-heavy-ci-gates-on-docs-only-pull-requests.md',
    'utf8',
  );
  expect(adr).toContain('- **Status:** Accepted');
  expect(readFileSync('docs/adr/README.md', 'utf8')).toMatch(
    /\| \[0019\]\(0019-skip-heavy-ci-gates-on-docs-only-pull-requests\.md\) \| .+ \| Accepted \|/,
  );
});

it('tests-and-ci names the gates a docs-only pull request runs', () => {
  const doc = readFileSync('docs/conventions/tests-and-ci.md', 'utf8');
  expect(doc).toContain('../adr/0019-skip-heavy-ci-gates-on-docs-only-pull-requests.md');
  const section = doc.slice(doc.indexOf('## Docs-only pull requests'));
  for (const place of ['`*.md`', '`docs/`', '`.design/`', '`.specs/`']) {
    expect(section).toContain(place);
  }
  expect(section).toMatch(/runs gates 1 to 4 and the unit tests/);
  expect(section).toMatch(/skips the integration tests, gate 6, gate 7 and gate 8/);
});

it('gate 8 pulls the screenshot browser of the installed version and keeps the diffs of a failure', () => {
  const job = workflow.jobs[jobRunning('playwright test')];
  const steps = job?.steps ?? [];
  const pull = steps.findIndex((s) => s.run?.includes('docker pull'));
  const gate = steps.findIndex((s) => s.run?.includes('playwright test'));
  expect(steps[pull]?.run).toContain(
    `mcr.microsoft.com/playwright:v$(node -p "require('@playwright/test/package.json').version")-noble`,
  );
  expect(pull).toBeGreaterThan(-1);
  expect(pull).toBeLessThan(gate);
  const upload = steps.slice(gate + 1).find((s) => s.uses?.startsWith('actions/upload-artifact'));
  expect(upload?.if).toBe('failure()');
  expect(upload?.with?.path).toBe('test-results/');
  // v4 refuses a second upload under one name, so each shard keeps its own.
  expect(upload?.with?.name).toBe('test-results-shard-${{ matrix.shard }}');
});
