import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { PlaywrightTestConfig } from '@playwright/test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ariaTree } from '../screens/aria.ts';
import { installedPlaywright, isStale, screensBrowser } from '../screens/browser.ts';

/** A repo root whose package.json asks for one range while node_modules holds another version. */
function rootWith(range: string, installed: string): string {
  const root = mkdtempSync(join(tmpdir(), 'screens-'));
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ devDependencies: { '@playwright/test': range } }),
  );
  const pkg = join(root, 'node_modules', '@playwright', 'test');
  mkdirSync(pkg, { recursive: true });
  writeFileSync(join(pkg, 'package.json'), JSON.stringify({ version: installed }));
  return root;
}

describe('the screenshot browser', () => {
  it('is the Playwright image tagged with the installed version, not the range asked for', () => {
    const version = installedPlaywright(rootWith('^1.66.0', '1.65.1'));
    expect(version).toBe('1.65.1');
    expect(screensBrowser(version).image).toBe('mcr.microsoft.com/playwright:v1.65.1-noble');
    expect(screensBrowser(version).container).toBe('fairy-screens-1.65.1');
  });

  it("is this repo's installed @playwright/test", () => {
    const installed = (
      JSON.parse(readFileSync('node_modules/@playwright/test/package.json', 'utf8')) as {
        version: string;
      }
    ).version;
    expect(installedPlaywright()).toBe(installed);
  });

  it('answers on a port of its own for each version, even a patch apart', () => {
    const ports = ['1.65.0', '1.65.1', '1.66.0', '2.0.0'].map((v) => screensBrowser(v).port);
    expect(new Set(ports).size).toBe(4);
    for (const port of ports) {
      expect(port).toBeGreaterThanOrEqual(39000);
      expect(port).toBeLessThan(39900);
    }
    expect(screensBrowser('1.65.1').wsEndpoint).toBe(
      `ws://127.0.0.1:${String(screensBrowser('1.65.1').port)}/`,
    );
  });

  it('runs in pt-BR, so a time field reads 15:00 and not 03:00 PM', () => {
    expect(screensBrowser('1.65.1').env).toEqual(['LANG=pt_BR.UTF-8', 'LANGUAGE=pt_BR:pt']);
  });

  it('replaces a container started without that environment, and reuses one with it', () => {
    const browser = screensBrowser('1.65.1');
    const image = ['PATH=/usr/bin', 'LC_ALL=C.UTF-8'];
    expect(isStale(browser, image)).toBe(true);
    expect(isStale(browser, [...image, 'LANG=pt_BR.UTF-8'])).toBe(true);
    expect(isStale(browser, [...image, 'LANG=pt_BR.UTF-8', 'LANGUAGE=pt_BR:pt'])).toBe(false);
    expect(isStale(browser, [...image, 'LANG=en_US.UTF-8', 'LANGUAGE=en_US'])).toBe(true);
  });

  it('refuses a version that is not a release', () => {
    expect(() => screensBrowser('1.66.0-next')).toThrow('Not a released Playwright version');
  });
});

describe('the aria snapshot', () => {
  it('replaces every generated id, so two runs with new appointments compare equal', () => {
    const run = (id: string) => `- link "Carlos Lima":\n  - /url: /consulta/${id}?dia=2026-11-30`;
    const a = ariaTree(run('3f2a9c1e-8b7d-4e2f-9a01-0c4d5e6f7a8b'));
    const b = ariaTree(run('0B1C2D3E-4F50-4a6b-8c7d-9e0f1a2b3c4d'));
    expect(a).toBe(b);
    expect(a).toContain('/consulta/<id>?dia=2026-11-30');
  });
});

describe('the Playwright config', () => {
  const saved = process.env.CI;
  afterEach(() => {
    if (saved === undefined) delete process.env.CI;
    else process.env.CI = saved;
    vi.resetModules();
  });

  async function config(ci: boolean): Promise<PlaywrightTestConfig> {
    if (ci) process.env.CI = 'true';
    else delete process.env.CI;
    vi.resetModules();
    const loaded = (await import('../../playwright.config.ts')) as {
      default: PlaywrightTestConfig;
    };
    return loaded.default;
  }

  function project(c: PlaywrightTestConfig, name: string) {
    const found = c.projects?.find((p) => p.name === name);
    if (!found) throw new Error(`no project ${name}`);
    return found;
  }

  it('pictures the phone at 390×844 and the desktop at 1440×900, both at scale 2, in the Docker browser', async () => {
    const c = await config(false);
    const endpoint = screensBrowser(installedPlaywright()).wsEndpoint;
    for (const [name, width, height] of [
      ['screens-phone', 390, 844],
      ['screens-desktop', 1440, 900],
    ] as const) {
      const p = project(c, name);
      expect(p.use?.viewport).toEqual({ width, height });
      expect(p.use?.deviceScaleFactor).toBe(2);
      expect(p.use?.connectOptions?.wsEndpoint).toBe(endpoint);
      expect(p.dependencies).toEqual(['screens-browser']);
    }
    expect(c.expect?.toHaveScreenshot).toMatchObject({ maxDiffPixels: 0, scale: 'device' });
  });

  it('leaves the e2e projects on the host browser', async () => {
    const c = await config(false);
    expect(project(c, 'phone').use?.connectOptions).toBeUndefined();
    expect(project(c, 'desktop').use?.connectOptions).toBeUndefined();
  });

  it('never writes a baseline in CI', async () => {
    expect((await config(true)).updateSnapshots).toBe('none');
    expect((await config(false)).updateSnapshots).toBe('missing');
  });
});

it('keeps Prettier off the baselines, which Playwright compares byte for byte', () => {
  const ignored = readFileSync('.prettierignore', 'utf8').split('\n');
  expect(ignored).toContain('tests/screens/__screens__/');
});

it("gives the screenshot projects the e2e helpers' layout of their width", async () => {
  const { isDesktopProject } = await import('../e2e/support.ts');
  const config = (await import('../../playwright.config.ts')) as {
    default: { projects?: { name?: string }[] };
  };
  const names = (config.default.projects ?? []).map((p) => p.name);
  expect(names.filter((n) => n !== undefined && isDesktopProject(n))).toEqual([
    'desktop',
    'screens-desktop',
  ]);
});
