import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

const script = resolve('scripts/assistant-eval-scope.sh');
let repo: string;
let edits = 0;

function git(...args: string[]): void {
  execFileSync('git', args, { cwd: repo, stdio: 'ignore' });
}

function write(path: string): void {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  edits += 1;
  // New content each time, so a file the base already holds still changes.
  writeFileSync(join(repo, path), `${path} ${String(edits)}\n`);
}

/** Commits these files on the feature branch. */
function change(...paths: string[]): void {
  for (const path of paths) write(path);
  git('add', '-A');
  git('commit', '-q', '-m', 'change');
}

function scope(base = 'main', env: NodeJS.ProcessEnv = {}) {
  // CI sets GITHUB_OUTPUT for this test run too: only the test's own value may reach the script.
  const rest = { ...process.env };
  delete rest.GITHUB_OUTPUT;
  const result = spawnSync(script, [base], {
    cwd: repo,
    encoding: 'utf8',
    env: { ...rest, ...env },
  });
  return { status: result.status, stdout: result.stdout };
}

beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), 'fairy-eval-scope-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'test');
  write('README.md');
  write('src/server/features/assistant/prompt.ts');
  git('add', '.');
  git('commit', '-q', '-m', 'first');
  git('checkout', '-q', '-b', 'feature');
});

afterEach(() => {
  rmSync(repo, { recursive: true, force: true });
});

it('assistant-eval-scope says whether the assistant or its eval changed', () => {
  const changed = { status: 0, stdout: 'assistant-changed=true\n' };
  const unchanged = { status: 0, stdout: 'assistant-changed=false\n' };
  const measured = [
    'src/server/features/assistant/prompt.ts',
    'src/server/features/assistant/claude.provider.ts',
    'src/server/features/assistant/eval/cases.ts',
    'src/server/features/assistant/outcome.test.ts',
    'src/shared/assistant.ts',
    'src/shared/appointment.ts',
    'src/shared/local-date.ts',
    'scripts/eval-assistant.mts',
  ];
  for (const path of measured) {
    git('checkout', '-q', '-B', 'feature', 'main');
    change('docs/a.md', path);
    expect(scope(), path).toEqual(changed);
  }
  const elsewhere = [
    'src/server/features/appointment/appointment.service.ts',
    'src/server/features/assistants/x.ts',
    'src/shared/assistant.test.ts',
    'src/shared/appointment.test.ts',
    'src/shared/settings.ts',
    'src/client/features/assistant/box.tsx',
    'scripts/eval-other.mts',
    '.specs/features/assistant/checks.md',
    'package.json',
  ];
  for (const path of elsewhere) {
    git('checkout', '-q', '-B', 'feature', 'main');
    change(path);
    expect(scope(), path).toEqual(unchanged);
  }

  // No changed file, a deletion, and a rename out of the assistant.
  git('checkout', '-q', '-B', 'feature', 'main');
  expect(scope()).toEqual(unchanged);
  git('rm', '-q', 'src/server/features/assistant/prompt.ts');
  git('commit', '-q', '-m', 'delete');
  expect(scope()).toEqual(changed);
  git('checkout', '-q', '-B', 'feature', 'main');
  mkdirSync(join(repo, 'src/elsewhere'), { recursive: true });
  git('mv', 'src/server/features/assistant/prompt.ts', 'src/elsewhere/prompt.ts');
  git('commit', '-q', '-m', 'move');
  expect(scope()).toEqual(changed);

  // An unknown base fails rather than reading as no change.
  const bad = scope('origin/nope');
  expect(bad.status).not.toBe(0);
  expect(bad.stdout).not.toContain('assistant-changed=');

  // CI reads the result from GITHUB_OUTPUT.
  const outputDir = mkdtempSync(join(tmpdir(), 'fairy-eval-scope-output-'));
  const output = join(outputDir, 'output');
  writeFileSync(output, 'earlier=1\n');
  try {
    scope('main', { GITHUB_OUTPUT: output });
    expect(readFileSync(output, 'utf8')).toBe('earlier=1\nassistant-changed=true\n');
  } finally {
    rmSync(outputDir, { recursive: true, force: true });
  }
});
