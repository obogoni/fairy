import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = resolve('scripts/ci-scope.sh');
let repo: string;

function git(...args: string[]): void {
  execFileSync('git', args, { cwd: repo, stdio: 'ignore' });
}

function write(path: string, content = 'x\n'): void {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), content);
}

/** Commits these files on the feature branch. */
function change(...paths: string[]): void {
  for (const path of paths) write(path, `${path}\n`);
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

describe('ci scope', () => {
  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'fairy-scope-'));
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'test');
    write('README.md');
    write('src/a.ts', 'export const a = 1;\n');
    git('add', '.');
    git('commit', '-q', '-m', 'first');
    git('checkout', '-q', '-b', 'feature');
  });

  afterEach(() => {
    rmSync(repo, { recursive: true, force: true });
  });

  it('docs, design and spec files alone are docs-only', () => {
    change(
      'AGENTS.md',
      '.claude/skills/fairy/SKILL.md',
      'docs/design/x/01-hoje.png',
      'docs/design/x/source/hoje.dc.html',
      '.design/ai-assistant.md',
      '.specs/features/f/proofs.md',
    );
    expect(scope()).toEqual({ status: 0, stdout: 'docs-only=true\n' });
  });

  it('any file outside the docs is not docs-only', () => {
    const outside = [
      'package.json',
      'pnpm-lock.yaml',
      'src/server/main.ts',
      'src/client/app.css',
      'db/migrations/0002_x.sql',
      '.github/workflows/ci.yml',
      '.claude/settings.json',
      'Dockerfile',
      'src/docs/a.png',
      'docsx/a.png',
      'notes.mdx',
      'a.md.ts',
    ];
    for (const path of outside) {
      git('checkout', '-q', '-B', 'feature', 'main');
      change('docs/adr/0099-x.md', path);
      expect(scope(), path).toEqual({ status: 0, stdout: 'docs-only=false\n' });
    }
  });

  it('a rename out of the code into docs is not docs-only', () => {
    mkdirSync(join(repo, 'docs'));
    git('mv', 'src/a.ts', 'docs/a.ts');
    git('commit', '-q', '-m', 'move');
    expect(scope()).toEqual({ status: 0, stdout: 'docs-only=false\n' });
  });

  it('no changed file is not docs-only', () => {
    expect(scope()).toEqual({ status: 0, stdout: 'docs-only=false\n' });
  });

  it('an unknown base ref fails', () => {
    change('docs/a.md');
    const result = scope('origin/nope');
    expect(result.status).not.toBe(0);
    expect(result.stdout).not.toContain('docs-only=');
  });

  it('the result is written to GITHUB_OUTPUT', () => {
    const outputDir = mkdtempSync(join(tmpdir(), 'fairy-scope-output-'));
    const output = join(outputDir, 'output');
    writeFileSync(output, 'earlier=1\n');
    try {
      change('docs/a.md');
      scope('main', { GITHUB_OUTPUT: output });
      expect(readFileSync(output, 'utf8')).toBe('earlier=1\ndocs-only=true\n');

      change('src/b.ts');
      scope('main', { GITHUB_OUTPUT: output });
      expect(readFileSync(output, 'utf8')).toBe('earlier=1\ndocs-only=true\ndocs-only=false\n');
    } finally {
      rmSync(outputDir, { recursive: true, force: true });
    }
  });

  it('file names with spaces and accents are matched as written', () => {
    change('docs/design/tela início.png');
    expect(scope()).toEqual({ status: 0, stdout: 'docs-only=true\n' });
    change('src/tela início.ts');
    expect(scope()).toEqual({ status: 0, stdout: 'docs-only=false\n' });
  });
});

/** Every file under `dir`, as a path from the repo root. */
function filesUnder(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

it('no integration or end-to-end test reads a docs-only path', () => {
  // Docs-only pull requests skip these gates, so a docs file they read could break main unseen.
  const skipped = [
    ...filesUnder('tests/e2e'),
    ...filesUnder('src').filter((path) => path.endsWith('.int.test.ts')),
    ...filesUnder('src/server/test-support'),
    'playwright.config.ts',
    'scripts/e2e-server.mjs',
  ];
  expect(skipped.filter((path) => path.startsWith('tests/e2e/')).length).toBeGreaterThan(10);
  expect(skipped.filter((path) => path.endsWith('.int.test.ts')).length).toBeGreaterThan(5);
  for (const path of skipped) {
    const text = readFileSync(path, 'utf8');
    expect(text, path).not.toMatch(/(^|[^\w.-])(docs|\.design|\.specs)\//m);
    expect(text, path).not.toMatch(/\.md['"`]/);
    // A path built from pieces: join('docs', ...), readdirSync('.specs'), const DIR = '.design'.
    expect(text, path).not.toMatch(/['"`](docs|\.design|\.specs)['"`]/);
  }
});
