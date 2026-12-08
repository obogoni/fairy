import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import {
  devPorts,
  e2eSettings,
  pickSlot,
  worktreeEnv,
  worktreeNames,
} from '../../scripts/worktree-env.ts';

const example = readFileSync('.env.example', 'utf8');

describe('worktree names', () => {
  it('a branch becomes a slug, a directory and a database name', () => {
    expect(worktreeNames('gardening/53-Worktrees')).toEqual({
      slug: 'gardening-53-worktrees',
      directory: 'fairy-gardening-53-worktrees',
      database: 'fairy_wt_gardening_53_worktrees',
      e2eDatabase: 'fairy_e2e_wt_gardening_53_worktrees',
    });
    expect(worktreeNames('Feat//x__y').slug).toBe('feat-x-y');
    expect(worktreeNames('-x-').slug).toBe('x');
  });

  it('a slug over 40 characters or without a letter or digit is refused', () => {
    expect(worktreeNames('a'.repeat(40)).slug).toBe('a'.repeat(40));
    expect(() => worktreeNames('a'.repeat(41))).toThrow(/40/);
    expect(() => worktreeNames('feat/' + 'b'.repeat(36))).toThrow(/40/);
    expect(() => worktreeNames('--/__')).toThrow(/letter or digit/);
    expect(() => worktreeNames('')).toThrow(/letter or digit/);
  });
});

describe('worktree slots', () => {
  it('the slot is the lowest free one from 1 to 9', () => {
    expect(pickSlot([])).toBe(1);
    expect(pickSlot([1, 2, 4])).toBe(3);
    expect(pickSlot([2, 3])).toBe(1);
    expect(pickSlot([1, 2, 3, 4, 5, 6, 7, 8])).toBe(9);
    expect(() => pickSlot([1, 2, 3, 4, 5, 6, 7, 8, 9])).toThrow(/no free slot/);
  });
});

describe('worktree env', () => {
  it('the worktree env has its own ports, databases and compose project', () => {
    const text = worktreeEnv(example, { slot: 2, slug: 'x' });
    const env = parseEnv(text);
    expect(env.PORT).toBe('3002');
    expect(env.VITE_PORT).toBe('5175');
    expect(env.PUBLIC_URL).toBe('http://localhost:5175');
    expect(env.E2E_PORT).toBe('3102');
    expect(env.E2E_DATABASE).toBe('fairy_e2e_wt_x');
    expect(env.COMPOSE_PROJECT_NAME).toBe('fairy');
    expect(env.WORKTREE_SLOT).toBe('2');
    expect(env.DATABASE_URL).toBe(
      'postgres://fairy_app:fairy_app_local@localhost:5432/fairy_wt_x?sslmode=disable',
    );
    expect(env.DATABASE_OWNER_URL).toBe(
      'postgres://postgres:postgres@localhost:5432/fairy_wt_x?sslmode=disable',
    );
    expect(env.DATABASE_ADMIN_URL).toBe(
      'postgres://fairy_admin:fairy_admin_local@localhost:5432/fairy_wt_x?sslmode=disable',
    );

    // Every other line, comments and blanks included, is carried over unchanged and in order.
    const changed = /^(PORT|PUBLIC_URL|DATABASE_URL|DATABASE_OWNER_URL|DATABASE_ADMIN_URL)=/;
    const kept = example.split('\n').filter((line) => !changed.test(line));
    const out = text.split('\n');
    let at = 0;
    for (const line of kept) {
      at = out.indexOf(line, at);
      expect(at, line).toBeGreaterThanOrEqual(0);
      at += 1;
    }
  });

  it('a key already in the source env is replaced, not repeated', () => {
    const source = `${example}\nE2E_PORT=3100\nCOMPOSE_PROJECT_NAME=other\nPORT=4000\n`;
    const text = worktreeEnv(source, { slot: 5, slug: 'y' });
    for (const key of ['PORT', 'E2E_PORT', 'COMPOSE_PROJECT_NAME', 'WORKTREE_SLOT']) {
      const lines = text.split('\n').filter((line) => line.startsWith(`${key}=`));
      expect(lines, key).toHaveLength(1);
    }
    const env = parseEnv(text);
    expect(env.PORT).toBe('3005');
    expect(env.E2E_PORT).toBe('3105');
    expect(env.COMPOSE_PROJECT_NAME).toBe('fairy');
  });
});

describe('e2e settings', () => {
  it('the e2e port and database come from the shell, then .env, then the defaults', () => {
    expect(e2eSettings({}, undefined)).toEqual({ port: 3100, database: 'fairy_e2e' });
    expect(e2eSettings({}, 'APP_ENV=local\n')).toEqual({ port: 3100, database: 'fairy_e2e' });
    const dotenv = 'E2E_PORT=3105\nE2E_DATABASE=fairy_e2e_wt_a\n';
    expect(e2eSettings({}, dotenv)).toEqual({ port: 3105, database: 'fairy_e2e_wt_a' });
    expect(e2eSettings({ E2E_PORT: '3200' }, dotenv)).toEqual({
      port: 3200,
      database: 'fairy_e2e_wt_a',
    });
    expect(e2eSettings({ E2E_DATABASE: 'fairy_e2e_b' }, dotenv).database).toBe('fairy_e2e_b');
  });
});

describe('empty values', () => {
  it('an empty value counts as unset', () => {
    const dotenv = 'E2E_PORT=3105\nE2E_DATABASE=fairy_e2e_wt_a\n';
    expect(e2eSettings({ E2E_PORT: '', E2E_DATABASE: '' }, dotenv)).toEqual({
      port: 3105,
      database: 'fairy_e2e_wt_a',
    });
    expect(e2eSettings({}, 'E2E_PORT=\nE2E_DATABASE=\n')).toEqual({
      port: 3100,
      database: 'fairy_e2e',
    });
    expect(devPorts({ PORT: '', VITE_PORT: '' }, { PORT: '3004', VITE_PORT: '5177' })).toEqual({
      port: 3004,
      vitePort: 5177,
    });
    expect(devPorts({}, { PORT: '', VITE_PORT: '' })).toEqual({ port: 3000, vitePort: 5173 });
  });
});

describe('dev ports', () => {
  it('the dev ports come from the shell, then .env, then 3000 and 5173', () => {
    expect(devPorts({}, {})).toEqual({ port: 3000, vitePort: 5173 });
    expect(devPorts({}, { PORT: '3004', VITE_PORT: '5177' })).toEqual({
      port: 3004,
      vitePort: 5177,
    });
    expect(
      devPorts({ PORT: '3300', VITE_PORT: '5300' }, { PORT: '3004', VITE_PORT: '5177' }),
    ).toEqual({ port: 3300, vitePort: 5300 });
    expect(devPorts({ VITE_PORT: '5300' }, { PORT: '3004', VITE_PORT: '5177' })).toEqual({
      port: 3004,
      vitePort: 5300,
    });
  });

  it('the Vite config takes its port and proxy target from devPorts', () => {
    const config = readFileSync('vite.config.mts', 'utf8');
    expect(config).toMatch(/devPorts\(process\.env, loadEnv\(/);
    expect(config).toContain('port: ports.vitePort');
    expect(config).toContain('`http://localhost:${String(ports.port)}`');
    expect(config).not.toMatch(/process\.env\.(PORT|VITE_PORT)/);
  });
});

describe('docs', () => {
  it('the worktree convention documents the command and AGENTS.md links it', () => {
    const doc = readFileSync('docs/conventions/worktrees.md', 'utf8');
    for (const text of [
      'pnpm worktree add',
      'pnpm worktree remove',
      '3000 + slot',
      '5173 + slot',
      '3100 + slot',
      'fairy_wt_<slug>',
      'fairy_e2e_wt_<slug>',
    ]) {
      expect(doc, text).toContain(text);
    }
    expect(doc).toContain(
      'Browsers keep cookies per host, not per port, so the main checkout and every worktree on `localhost` share their session cookies.',
    );
    const agents = readFileSync('AGENTS.md', 'utf8');
    const conventions = agents.slice(agents.indexOf('## Conventions'));
    expect(conventions).toContain('(docs/conventions/worktrees.md)');
  });

  it('ADR 0018 records the options and is linked', () => {
    const adr = readFileSync('docs/adr/0018-a-database-per-worktree.md', 'utf8');
    const alternatives = adr.slice(
      adr.indexOf('## Alternatives considered'),
      adr.indexOf('## Consequences'),
    );
    expect(alternatives).toContain('**Share the `fairy` dev database across worktrees.**');
    expect(alternatives).toContain("**Claude Code's `.worktreeinclude`.**");
    const decision = adr.slice(adr.indexOf('## Decision'), adr.indexOf('## Alternatives'));
    expect(decision).toContain('its own dev and end-to-end databases');
    expect(readFileSync('docs/adr/README.md', 'utf8')).toContain(
      '(0018-a-database-per-worktree.md)',
    );
    expect(readFileSync('docs/conventions/worktrees.md', 'utf8')).toContain(
      '0018-a-database-per-worktree.md',
    );
  });
});
