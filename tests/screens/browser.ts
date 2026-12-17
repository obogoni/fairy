import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

/** Where the screenshot projects' browser runs: one container per Playwright version (ADR 0024). */
export interface ScreensBrowser {
  version: string;
  image: string;
  container: string;
  port: number;
  wsEndpoint: string;
  /** The container's environment: Chromium on Linux draws time fields in its language. */
  env: string[];
}

/**
 * The version pnpm installed, not the range `package.json` asks for. Resolved from the repo root,
 * where every command runs: Playwright loads its config as CommonJS, so `import.meta` is not there.
 */
export function installedPlaywright(root = process.cwd()): string {
  const require = createRequire(join(root, 'package.json'));
  const manifest = require.resolve('@playwright/test/package.json');
  return (JSON.parse(readFileSync(manifest, 'utf8')) as { version: string }).version;
}

/**
 * The image is tagged with the exact installed version, so upgrading Playwright changes the
 * browser and the baselines together. The port is derived from the version too: containers of two
 * versions, in two worktrees, never answer on each other's port.
 */
export function screensBrowser(version: string): ScreensBrowser {
  const parts = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!parts) {
    throw new Error(`Not a released Playwright version: ${version}`);
  }
  const [major, minor, patch] = parts.slice(1).map(Number) as [number, number, number];
  const port = 39000 + ((major * 997 + minor * 31 + patch) % 900);
  return {
    version,
    image: `mcr.microsoft.com/playwright:v${version}-noble`,
    container: `fairy-screens-${version}`,
    port,
    wsEndpoint: `ws://127.0.0.1:${String(port)}/`,
    // In pt-BR, as the dentist's browser is: a time field reads 15:00, not 03:00 PM (FRY-77).
    // A page's `locale` and Chromium's `--lang` do not reach it; only the process's environment does.
    env: ['LANG=pt_BR.UTF-8', 'LANGUAGE=pt_BR:pt'],
  };
}

/**
 * A container of the right version started without the browser's environment pictures another
 * language, so it is replaced rather than reused. `running` is the container's `Config.Env`.
 */
export function isStale(browser: ScreensBrowser, running: string[]): boolean {
  return !browser.env.every((entry) => running.includes(entry));
}
