import { spawnSync } from 'node:child_process';
import { chromium, test as setup } from '@playwright/test';
import { installedPlaywright, screensBrowser } from './browser.js';

// Starts, or reuses, the Docker browser the screenshot projects connect to (ADR 0024). It stays
// up after the run, like the compose database; `docker rm -f fairy-screens-<version>` stops it.

const browser = screensBrowser(installedPlaywright());

function docker(args: string[]): { ok: boolean; out: string } {
  const run = spawnSync('docker', args, { encoding: 'utf8' });
  return { ok: run.status === 0, out: `${run.stdout}${run.stderr}`.trim() };
}

/**
 * `running`, `stopped`, `stale` or `absent`: only the container named for this exact version
 * counts, and `stale` is one started without today's environment, so it pictures another language.
 */
function state(): 'running' | 'stopped' | 'stale' | 'absent' {
  const inspect = docker([
    'inspect',
    '-f',
    '{{.State.Running}} {{.Config.Image}} {{json .Config.Env}}',
    browser.container,
  ]);
  if (!inspect.ok) return 'absent';
  const [running, image, ...env] = inspect.out.split(' ');
  if (image !== browser.image) {
    throw new Error(`${browser.container} runs ${String(image)}, not ${browser.image}`);
  }
  const has = JSON.parse(env.join(' ') || '[]') as string[];
  if (!browser.env.every((entry) => has.includes(entry))) return 'stale';
  return running === 'true' ? 'running' : 'stopped';
}

async function answers(): Promise<boolean> {
  try {
    const connected = await chromium.connect(browser.wsEndpoint, { timeout: 2_000 });
    await connected.close();
    return true;
  } catch {
    return false;
  }
}

setup('the Docker browser for screenshots is up', async () => {
  // Pulling the image the first time takes a while.
  setup.setTimeout(600_000);
  if (!docker(['info']).ok) {
    throw new Error(
      'Screenshot tests take their pictures in Docker, and Docker is not running. Start Docker and run again.',
    );
  }
  const found = state();
  if (found === 'stopped' || found === 'stale') {
    docker(['rm', '-f', browser.container]);
  }
  if (state() === 'absent') {
    const started = docker([
      'run',
      '-d',
      '--rm',
      '--init',
      '--name',
      browser.container,
      '--network',
      'host',
      ...browser.env.flatMap((entry) => ['-e', entry]),
      browser.image,
      '/bin/sh',
      '-c',
      `npx -y playwright@${browser.version} run-server --port ${String(browser.port)} --host 127.0.0.1`,
    ]);
    // Another run started it a moment ago: use that one.
    if (!started.ok && !started.out.includes('is already in use')) {
      throw new Error(`Could not start ${browser.image} in Docker:\n${started.out}`);
    }
  }
  const deadline = Date.now() + 120_000;
  while (!(await answers())) {
    if (state() !== 'running') {
      throw new Error(
        `${browser.container} stopped before it answered on port ${String(browser.port)}`,
      );
    }
    if (Date.now() > deadline) {
      throw new Error(`${browser.container} did not answer on ${browser.wsEndpoint} in 2 minutes`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
});
