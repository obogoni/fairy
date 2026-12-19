import type { Request, Route } from '@playwright/test';
import {
  MONDAY,
  runClock,
  monday,
  open,
  weekLabel,
  inWeek,
  card,
  loader,
  failure,
  free,
  reads,
  hold,
  APPOINTMENTS,
  fail,
  hideAndShow,
} from './agenda-support.js';
import { desktopOnly, expect, isDesktop, phoneOnly, test } from './support.js';

// S5 - loading, failure, and never a stale agenda

test('while it loads the agenda shows the tooth loader and never a free day', async ({ page }) => {
  const { ids } = await monday(page);
  const carlos = `/consulta/${ids['Carlos Lima'] ?? ''}?dia=${MONDAY}`;
  const loading = async () => {
    await expect(loader(page)).toBeVisible();
    await expect(loader(page)).toHaveText('Carregando sua agenda...');
    await expect(loader(page).getByTestId('loader-tooth')).toBeVisible();
    await expect(page.getByText('Dia livre')).toHaveCount(0);
    await expect(free(page)).toHaveCount(0);
    await expect(page.getByText('Carlos Lima')).toHaveCount(0);
    await expect(failure(page)).toHaveCount(0);
    await expect(page.getByText('Consulta não encontrada.')).toHaveCount(0);
  };

  // Each of the three reads, held in turn; the week and the appointment are views of their own
  // on the phone.
  for (const [pattern, path] of [
    [APPOINTMENTS, '/'],
    [APPOINTMENTS, '/semana'],
    [APPOINTMENTS, carlos],
    ['**/workplaces?archived=include', '/'],
    ['**/workplaces?archived=include', carlos],
    ['**/settings', '/'],
  ] as const) {
    const release = await hold(page, pattern);
    await page.goto(path);
    await loading();
    await release();
    await expect(loader(page)).toHaveCount(0);
    await expect(page.getByText('Carlos Lima').first()).toBeVisible();
    await page.unroute(pattern);
  }
});

test('the loader loops in 1.6 seconds and stands still under reduced motion', async ({ page }) => {
  phoneOnly();
  await monday(page);
  await hold(page, APPOINTMENTS);
  await page.goto('/');
  await expect(loader(page)).toBeVisible();
  const parts = ['loader-tooth', 'loader-shadow', 'loader-star', 'loader-shine'];
  const animation = (testId: string, index = 0) =>
    loader(page)
      .getByTestId(testId)
      .nth(index)
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          name: style.animationName,
          duration: style.animationDuration,
          delay: style.animationDelay,
          count: style.animationIterationCount,
        };
      });

  // The view's own loader, once the settings and workplaces are read.
  await expect(page.getByTestId('title-line')).toBeVisible();
  const names: string[] = [];
  for (const part of parts) {
    await expect.poll(() => animation(part)).toMatchObject({ duration: '1.6s', count: 'infinite' });
    names.push((await animation(part)).name);
  }
  expect(names).toEqual(['loader-bob', 'loader-shadow', 'loader-twinkle', 'loader-shine']);
  // Both stars twinkle.
  await expect(loader(page).getByTestId('loader-star')).toHaveCount(2);
  expect(
    await loader(page)
      .getByTestId('loader-star')
      .nth(1)
      .evaluate((element) => getComputedStyle(element).animationDuration),
  ).toBe('1.6s');
  // FRY-85: the three dots blink over 1.2 s, each 0.2 s after the one before.
  for (const [index, delay] of ['0s', '0.2s', '0.4s'].entries()) {
    expect(await animation('loader-dot', index)).toEqual({
      name: 'loader-dots',
      duration: '1.2s',
      delay,
      count: 'infinite',
    });
  }

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const part of [...parts, 'loader-dot']) {
    expect((await animation(part)).name).toBe('none');
  }
  expect(
    await loader(page).evaluate((element) =>
      element.getAnimations({ subtree: true }).map((running) => running.playState),
    ),
  ).toEqual([]);
});

test('a failed read shows the failure and nothing of the agenda', async ({ page }) => {
  const { ids } = await monday(page);
  const carlos = `/consulta/${ids['Carlos Lima'] ?? ''}?dia=${MONDAY}`;
  const failed = async () => {
    await expect(failure(page)).toBeVisible();
    await expect(failure(page).getByRole('heading')).toHaveText(
      'Não foi possível carregar sua agenda',
    );
    await expect(failure(page)).toContainText(
      'Isso não quer dizer que o dia está livre. Confira a conexão e tente de novo.',
    );
    await expect(failure(page).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
    await expect(
      page.getByText(
        'Para não te mandar ao lugar errado, o Siso não mostra uma agenda antiga quando não consegue atualizar.',
      ),
    ).toHaveCount(1);
    await expect(page.getByText('Não foi possível carregar sua agenda')).toHaveCount(1);
    for (const name of ['Ana Souza', 'Carlos Lima', 'Juliana Rocha', 'Marcos Pereira']) {
      await expect(page.getByText(name)).toHaveCount(0);
    }
    await expect(page.getByTestId('today-card')).toHaveCount(0);
    await expect(page.getByText('Dia livre')).toHaveCount(0);
    await expect(free(page)).toHaveCount(0);
    await expect(loader(page)).toHaveCount(0);
  };

  // The appointments answer 500: the date is known, the agenda is not.
  await fail(page, APPOINTMENTS);
  await page.goto('/');
  await failed();
  if (isDesktop()) {
    await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');
  } else {
    await expect(page.getByTestId('title-line')).toHaveText('Segunda, 30 de novembro');
    await page.goto('/semana');
    await failed();
  }
  // The appointment screen fails the same way, and never says the appointment is not there.
  await page.goto(carlos);
  await failed();
  await expect(page.getByText('Consulta não encontrada.')).toHaveCount(0);
  await page.unroute(APPOINTMENTS);

  await fail(page, '**/workplaces?archived=include');
  await page.goto('/');
  await failed();
  await page.goto(carlos);
  await failed();
  await expect(page.getByText('Consulta não encontrada.')).toHaveCount(0);
  await page.unroute('**/workplaces?archived=include');

  // Without the settings "today" is unknown: the failure, with no date line.
  await fail(page, '**/settings');
  await page.goto('/');
  await failed();
  await expect(weekLabel(page)).toHaveCount(0);
  await expect(page.getByText(/de novembro|nov –/)).toHaveCount(0);
});

test('a read with no answer for 15 seconds shows the failure', async ({ page }) => {
  phoneOnly();
  await runClock(page, '10:20:00');
  await monday(page, null);
  await hold(page, APPOINTMENTS);
  const asked = page.waitForRequest(APPOINTMENTS);
  await page.goto('/');
  await asked;
  // The clock stops half a second after the read was sent, give or take the time to ask for it.
  const sentAt = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(sentAt + 400);
  await expect(loader(page)).toBeVisible();

  // 14.4 seconds after it was sent: still waiting.
  await page.clock.fastForward(14_000);
  await page.clock.resume();
  await expect(loader(page)).toBeVisible();
  await expect(failure(page)).toHaveCount(0);
  await page.waitForTimeout(100);
  await expect(failure(page)).toHaveCount(0);

  // One second later: the failure.
  await page.clock.fastForward(900);
  await expect(failure(page)).toBeVisible();
  await expect(failure(page).getByRole('heading')).toHaveText(
    'Não foi possível carregar sua agenda',
  );
  await expect(loader(page)).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
});

test('on the desktop a failed week read fails the whole page', async ({ page }) => {
  desktopOnly();
  await monday(page);
  // Only the week's read fails; today's 42 days answer.
  await fail(page, '**/appointments?from=2026-11-30&to=2026-12-06');
  const sent = reads(page);
  await page.goto('/');

  await expect(failure(page)).toBeVisible();
  await expect.poll(sent).toContain('from=2026-11-29&to=2027-01-09');
  await expect(page.getByRole('complementary', { name: 'Hoje' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: /^(Seg|Ter|Qua|Qui|Sex|Sáb|Dom) \d/ })).toHaveCount(
    0,
  );
  await expect(page.getByTestId('today-card')).toHaveCount(0);
  await expect(page.getByText('Carlos Lima')).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
  await expect(free(page)).toHaveCount(0);
});

test('Tentar de novo shows the loader, reads again and shows the agenda', async ({ page }) => {
  await monday(page);
  let mode: 'fail' | 'hold' | 'pass' = 'fail';
  const held: Route[] = [];
  await page.route(APPOINTMENTS, async (route) => {
    if (mode === 'fail') {
      await route.fulfill({ status: 500, contentType: 'application/problem+json', body: '{}' });
    } else if (mode === 'hold') {
      held.push(route);
    } else {
      await route.continue();
    }
  });
  await page.goto('/');
  await expect(failure(page)).toBeVisible();
  const sent = reads(page);

  mode = 'hold';
  await page.getByRole('button', { name: 'Tentar de novo' }).click();

  await expect(loader(page)).toBeVisible();
  await expect(failure(page)).toHaveCount(0);
  await expect.poll(() => sent().length).toBeGreaterThan(0);
  expect(sent()).toContain('from=2026-11-29&to=2027-01-09');
  await expect(page.getByText('Carlos Lima')).toHaveCount(0);

  mode = 'pass';
  await Promise.all(held.map((route) => route.continue()));
  await expect(loader(page)).toHaveCount(0);
  await expect(card(page)).toContainText('Carlos Lima');
  await expect(failure(page)).toHaveCount(0);
});

test('coming back to the page reads again and a failed refresh replaces the agenda', async ({
  page,
}) => {
  await monday(page);
  await open(page);
  await expect(card(page)).toContainText('Carlos Lima');
  await page.waitForLoadState('networkidle');
  const paths: string[] = [];
  page.on('request', (request) => paths.push(new URL(request.url()).pathname));
  // Reads of appointments sent and not yet answered: a show while one is in flight reuses it.
  let inFlight = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/appointments') inFlight++;
  });
  const answered = (request: Request) => {
    if (new URL(request.url()).pathname === '/appointments') inFlight--;
  };
  page.on('requestfinished', answered);
  page.on('requestfailed', answered);

  // The refresh is in flight: what was on screen stays.
  const release = await hold(page, APPOINTMENTS);
  await hideAndShow(page);
  await expect.poll(() => paths).toContain('/appointments');
  expect(paths).toContain('/settings');
  expect(paths).toContain('/workplaces');
  await expect(card(page)).toContainText('Carlos Lima');
  await expect(loader(page)).toHaveCount(0);
  await expect(failure(page)).toHaveCount(0);
  await release();
  await page.unroute(APPOINTMENTS);
  await expect.poll(() => inFlight).toBe(0);
  await expect(card(page)).toContainText('Carlos Lima');

  // The connection drops while the page is in the background.
  await page.route(APPOINTMENTS, (route) => route.abort('internetdisconnected'));
  await hideAndShow(page);
  await expect(failure(page)).toBeVisible();
  await expect(page.getByText('Carlos Lima')).toHaveCount(0);
  await expect(page.getByTestId('today-card')).toHaveCount(0);
  await expect(page.getByText('Juliana Rocha')).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
});

test('with the browser offline a refresh fails and a view opened then fails too', async ({
  page,
  context,
}) => {
  await monday(page);
  await open(page);
  await expect(card(page)).toContainText('Carlos Lima');
  await page.waitForLoadState('networkidle');

  // The browser itself reports no connection: the reads still run, and fail.
  await context.setOffline(true);
  await hideAndShow(page);
  await expect(failure(page)).toBeVisible();
  await expect(page.getByText('Carlos Lima')).toHaveCount(0);
  await expect(page.getByTestId('today-card')).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
  await expect(loader(page)).toHaveCount(0);

  // A view opened offline shows the failure, never a loader that stays.
  if (!isDesktop()) {
    await page.getByRole('link', { name: 'Semana', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana');
    await expect(failure(page)).toBeVisible();
    await expect(loader(page)).toHaveCount(0);
    await expect(free(page)).toHaveCount(0);
  }

  // Back online, "Tentar de novo" reads again and shows the agenda.
  await context.setOffline(false);
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(failure(page)).toHaveCount(0);
  await expect(page.getByText('Carlos Lima').first()).toBeVisible();
});

test('opening a view again repeats its reads', async ({ page }) => {
  phoneOnly();
  await monday(page);
  await open(page);
  await page.waitForLoadState('networkidle');
  const sent = reads(page);
  const hoje = 'from=2026-11-29&to=2027-01-09';
  const week = 'from=2026-11-30&to=2026-12-06';
  const count = (range: string) => sent().filter((query) => query === range).length;

  await page.getByRole('link', { name: 'Semana', exact: true }).click();
  await expect(inWeek(page, 'Juliana Rocha')).toBeVisible();
  await expect.poll(() => count(week)).toBe(1);

  // Hoje again: read again, with the list already on screen meanwhile.
  const release = await hold(page, APPOINTMENTS);
  await page.getByRole('link', { name: 'Hoje', exact: true }).click();
  await expect.poll(() => count(hoje)).toBe(1);
  await expect(card(page)).toContainText('Carlos Lima');
  await expect(loader(page)).toHaveCount(0);
  await release();
  await page.unroute(APPOINTMENTS);

  await page.getByRole('link', { name: 'Semana', exact: true }).click();
  await expect.poll(() => count(week)).toBe(2);
  await expect(inWeek(page, 'Juliana Rocha')).toBeVisible();
});
