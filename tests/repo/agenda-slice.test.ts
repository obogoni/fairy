import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parse } from 'yaml';

interface Step {
  name?: string;
  run?: string;
}

/** Every tracked or new file under `src/`, as git sees the working tree. */
function sourceFiles(): string[] {
  return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter((path) => {
      if (path === '') {
        return false;
      }
      try {
        readFileSync(path);
        return true;
      } catch {
        // Deleted in the working tree.
        return false;
      }
    });
}

const APP = 'src/client/public/assets/app';
const DESIGN = 'docs/design/agenda-screens/icons';

/** The width and height a PNG states in its header. */
function pngSize(bytes: Buffer): [number, number] {
  expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

it('the day list of AD-009 is gone from the source', () => {
  const files = sourceFiles();
  expect(files.length).toBeGreaterThan(50);
  expect(files.filter((path) => /day-page|day-view/.test(path))).toEqual([]);
  for (const path of files.filter((file) => /\.(ts|tsx|css|html)$/.test(file))) {
    const text = readFileSync(path, 'utf8');
    expect(text, path).not.toMatch(/\bDayPage\b|\bDayView\b|\bdayHref\b/);
    // "Dia anterior" and "Próximo dia" belong to the month's day now (FRY-63, Q8); `/?dia=` does not.
    expect(text, path).not.toMatch(/Consultas do dia|['"`]\/\?dia=/);
  }
});

it("the manifest in the source is door 1's literal", () => {
  const manifest: unknown = JSON.parse(readFileSync(`${APP}/manifest.webmanifest`, 'utf8'));
  expect(manifest).toStrictEqual({
    id: '/',
    name: 'Siso',
    short_name: 'Siso',
    lang: 'pt-BR',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    theme_color: '#7C5CFF',
    background_color: '#F7F4FF',
    icons: [
      { src: '/assets/app/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/assets/app/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/assets/app/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });
});

it("the app icons are the design's files, byte for byte, at 192, 512 and 180 px", () => {
  for (const [file, size] of [
    ['icon-192.png', 192],
    ['icon-512.png', 512],
    ['apple-touch-icon.png', 180],
  ] as const) {
    const served = readFileSync(`${APP}/${file}`);
    expect(served.equals(readFileSync(`${DESIGN}/${file}`)), file).toBe(true);
    expect(pngSize(served), file).toEqual([size, size]);
  }
});

it('no source file registers a service worker', () => {
  for (const path of sourceFiles().filter((file) => /\.(ts|tsx|js|mjs|html)$/.test(file))) {
    expect(readFileSync(path, 'utf8'), path).not.toMatch(/serviceWorker\s*\.\s*register/);
  }
});

it('deploy smoke check gets the manifest named Siso', () => {
  const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8')) as {
    jobs: Record<string, { steps: Step[] }>;
  };
  const run =
    Object.values(workflow.jobs)
      .flatMap((job) => job.steps)
      .find((step) => step.name === 'Smoke check')?.run ?? '';
  const line = run
    .split('\n')
    .find((text) => text.includes('https://fairy.obogoni.dev/assets/app/manifest.webmanifest'));
  // `-f` makes curl fail on any status that is not a success, and it follows no redirect.
  expect(line).toMatch(/curl -fsS /);
  expect(line).not.toMatch(/ -L|--location/);
  const call = run.indexOf(line ?? '\0');
  expect(
    run.indexOf(`case "$manifest" in *'"name":"Siso"'*) ;; *) exit 1 ;; esac`, call),
  ).toBeGreaterThan(call);
});

it('the conventions name the app files and the refresh rule', () => {
  const framework = readFileSync('docs/conventions/framework.md', 'utf8');
  expect(framework).toMatch(/served unhashed under `\/assets\/app\/`/);
  expect(framework).toMatch(/when the page becomes visible again/);
  expect(framework).toMatch(/A failed refresh is never shown as data/);

  const design = readFileSync('.design/first-version.md', 'utf8');
  expect(design).toContain(
    '| [Agenda](#agenda) | today and the week across workplaces | built in #8 |',
  );
});
