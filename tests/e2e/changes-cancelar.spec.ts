import type { Page, Route } from '@playwright/test';
import {
  COLOURS,
  consulta,
  deskHeader,
  failure,
  inWeek,
  loader,
  MONDAY,
  monday,
  open,
  runClock,
  today,
} from './agenda-support.js';
import {
  cancelledMessage,
  editPathOf,
  editShown,
  endSession,
  overlapSheet,
  patches,
  setStatus,
  stored,
  tapFailure,
  tapRefused,
} from './changes-support.js';
import { expect, isDesktop, openForm, phoneOnly, seed, signInAtIssuer, test } from './support.js';

// S2 - cancel and undo

async function cancelFromScreen(page: Page, id: string, day = MONDAY): Promise<void> {
  await open(page, `/consulta/${id}?dia=${day}`);
  await consulta(page).getByRole('button', { name: 'Cancelar consulta' }).click();
}

/** Cancelados: the phone's screen, the desktop's side panel. */
function cancelados(page: Page) {
  return isDesktop() ? page.getByRole('dialog', { name: 'Cancelados' }) : page.locator('main');
}

/** Cancelados' rows, in order: each holds its patient's name, and its place when given, as the
 * whole text of one element, so "Juliana Rocha" does not pass for "Juliana Rocha Lima". */
async function expectCancelled(page: Page, rows: [name: string, place?: string][]): Promise<void> {
  const items = cancelados(page).getByRole('list', { name: 'Cancelados' }).getByRole('listitem');
  await expect(items).toHaveCount(rows.length);
  for (const [index, [name, place]] of rows.entries()) {
    await expect(items.nth(index).getByText(name, { exact: true })).toBeVisible();
    if (place !== undefined) {
      await expect(items.nth(index).getByText(place, { exact: true })).toBeVisible();
    }
  }
}

const undoRow = (page: Page, name: string) =>
  page.getByRole('button', { name: `Desfazer o cancelamento de ${name}` });

test('Cancelar consulta cancels at once and says so where the appointment was', async ({
  page,
}) => {
  const { who, ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  const paulo = await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });

  // Dated today: Hoje.
  await cancelFromScreen(page, id);
  await expect(page).toHaveURL(/\/$/);
  await expect(cancelledMessage(page)).toHaveText(
    'Consulta de Juliana Rocha cancelada. O horário ficou livre.Desfazer',
  );
  await expect(cancelledMessage(page).getByRole('button', { name: 'Desfazer' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  if (!isDesktop()) {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');
  }
  expect((await stored(id)).status).toBe('cancelled');

  // Another day: its week.
  await cancelFromScreen(page, paulo, '2026-12-01');
  await expect(page).toHaveURL(/\/semana\?de=2026-12-01$/);
  await expect(cancelledMessage(page)).toContainText(
    'Consulta de Paulo Mendes cancelada. O horário ficou livre.',
  );
  await expect(page.getByRole('dialog')).toHaveCount(0);
  if (!isDesktop()) {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana');
  }
  expect((await stored(paulo)).status).toBe('cancelled');
});

test('the message leaves after 10 seconds or with the screen', async ({ page }) => {
  await runClock(page, '10:20:00');
  const { ids } = await monday(page, null);
  await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=${MONDAY}`);
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1_000);

  await consulta(page).getByRole('button', { name: 'Cancelar consulta' }).click();
  await expect(cancelledMessage(page)).toBeVisible();
  // 9.9 seconds: still there.
  await page.clock.fastForward(9_900);
  await expect(cancelledMessage(page)).toBeVisible();
  // 10.1 seconds: gone.
  await page.clock.fastForward(200);
  await expect(cancelledMessage(page)).toHaveCount(0);
  await page.clock.resume();

  // Another screen opened while it shows.
  await cancelFromScreen(page, ids['Marcos Pereira'] ?? '');
  await expect(cancelledMessage(page)).toBeVisible();
  if (isDesktop()) {
    await page.getByRole('link', { name: 'Próxima semana' }).click();
    await expect(page).toHaveURL(/\/semana\?de=2026-12-07$/);
  } else {
    await page
      .getByRole('navigation', { name: 'Visão' })
      .getByRole('link', { name: 'Semana' })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana');
  }
  await expect(cancelledMessage(page)).toHaveCount(0);
  // And it does not come back with the screen it was on.
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(cancelledMessage(page)).toHaveCount(0);
});

test('a cancelled appointment leaves the agenda and frees its time', async ({ page }) => {
  phoneOnly();
  const { ids } = await monday(page);
  const juliana = ids['Juliana Rocha'] ?? '';
  const marcos = ids['Marcos Pereira'] ?? '';
  await cancelFromScreen(page, juliana);
  await expect(cancelledMessage(page)).toBeVisible();

  await open(page, `/semana?de=${MONDAY}`);
  await expect(inWeek(page, 'Juliana Rocha')).toHaveCount(0);
  await expect(inWeek(page, 'Carlos Lima')).toHaveCount(1);
  await open(page);
  await expect(today(page).getByText('Juliana Rocha')).toHaveCount(0);

  // A booking inside its old time: 12:00 for 30 minutes at Odonto Centro.
  await openForm(page);
  await page.getByLabel('Paciente').fill('Fernanda Dias');
  await page.getByLabel('Início').fill('12:00');
  await page.getByLabel('Duração').selectOption('30');
  await page
    .getByRole('group', { name: 'Local' })
    .getByRole('button', { name: 'Odonto Centro' })
    .click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(overlapSheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await expect(today(page).getByText('Fernanda Dias')).toBeVisible();

  // A change onto the rest of it: Marcos Pereira to 11:30 for 30 minutes.
  await page.goto(editPathOf(marcos));
  await editShown(page);
  await expect(page.getByLabel('Paciente')).toHaveValue('Marcos Pereira');
  await page.getByLabel('Início').fill('11:30');
  await page.getByLabel('Duração').selectOption('30');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(overlapSheet(page)).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/consulta/${marcos}\\?dia=${MONDAY}$`));
  expect(await stored(marcos)).toMatchObject({ local_start: '11:30', duration_minutes: 30 });
  expect((await stored(juliana)).status).toBe('cancelled');
});

test('Desfazer in the message brings the appointment back', async ({ page }) => {
  const { ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  await cancelFromScreen(page, id);
  await expect(today(page).getByText('Juliana Rocha', { exact: true })).toHaveCount(0);

  await cancelledMessage(page).getByRole('button', { name: 'Desfazer' }).click();

  await expect(cancelledMessage(page)).toHaveCount(0);
  await expect(today(page).getByText('Juliana Rocha')).toBeVisible();
  expect((await stored(id)).status).toBe('scheduled');
  await open(page, `/semana?de=${MONDAY}`);
  await expect(inWeek(page, 'Juliana Rocha')).toHaveCount(1);
});

test('restoring over a taken time warns, from the message and from Cancelados', async ({
  page,
}) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  await cancelFromScreen(page, id);
  await expect(cancelledMessage(page)).toBeVisible();
  // Meanwhile the time is booked again.
  await seed(page, who, {
    patientName: 'Fernanda Dias',
    localDate: MONDAY,
    localStart: '11:30',
    workplace: 1,
  });

  // From the message.
  await cancelledMessage(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(overlapSheet(page)).toBeVisible();
  await expect(overlapSheet(page)).toContainText('Fernanda Dias');
  await expect(overlapSheet(page).getByRole('button')).toHaveText([
    'Salvar mesmo assim',
    'Manter cancelada',
  ]);
  expect((await stored(id)).status).toBe('cancelled');
  await overlapSheet(page).getByRole('button', { name: 'Manter cancelada' }).click();
  await expect(overlapSheet(page)).toHaveCount(0);
  await expect(cancelledMessage(page)).toHaveCount(0);
  expect((await stored(id)).status).toBe('cancelled');

  // From Cancelados.
  await page.goto(`/cancelados?dia=${MONDAY}`);
  await undoRow(page, 'Juliana Rocha').click();
  await expect(overlapSheet(page)).toContainText('Fernanda Dias');
  await overlapSheet(page).getByRole('button', { name: 'Manter cancelada' }).click();
  await expect(overlapSheet(page)).toHaveCount(0);
  await expect(undoRow(page, 'Juliana Rocha')).toBeVisible();
  expect((await stored(id)).status).toBe('cancelled');

  await undoRow(page, 'Juliana Rocha').click();
  await overlapSheet(page).getByRole('button', { name: 'Salvar mesmo assim' }).click();
  await expect(undoRow(page, 'Juliana Rocha')).toHaveCount(0);
  expect((await stored(id)).status).toBe('scheduled');

  // "Salvar mesmo assim" from the message restores it.
  const marcos = ids['Marcos Pereira'] ?? '';
  await cancelFromScreen(page, marcos);
  await expect(cancelledMessage(page)).toBeVisible();
  await seed(page, who, { patientName: 'Paulo Mendes', localDate: MONDAY, localStart: '14:00' });
  await cancelledMessage(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(overlapSheet(page)).toContainText('Paulo Mendes');
  expect((await stored(marcos)).status).toBe('cancelled');
  await overlapSheet(page).getByRole('button', { name: 'Salvar mesmo assim' }).click();
  await expect(overlapSheet(page)).toHaveCount(0);
  await expect(cancelledMessage(page)).toHaveCount(0);
  expect((await stored(marcos)).status).toBe('scheduled');
  await expect(today(page).getByRole('listitem').filter({ hasText: 'Marcos Pereira' })).toHaveCount(
    1,
  );
});

test("Hoje links to Cancelados with today's count", async ({ page }) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  await open(page);
  const link = page.getByRole('link', { name: /^Cancelados/ });
  await expect(link).toHaveText('Cancelados');
  await expect(link).toHaveAttribute('href', `/cancelados?dia=${MONDAY}`);
  // Beside the title.
  const title = await page.getByRole('heading', { level: 1 }).boundingBox();
  const box = await link.boundingBox();
  expect(
    Math.abs((box?.y ?? 0) + (box?.height ?? 0) / 2 - ((title?.y ?? 0) + (title?.height ?? 0) / 2)),
  ).toBeLessThan(24);

  await setStatus(page, ids['Juliana Rocha'] ?? '', 'cancelled');
  await setStatus(page, ids['Marcos Pereira'] ?? '', 'cancelled');
  const tuesday = await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });
  await setStatus(page, tuesday, 'cancelled');
  await open(page);
  await expect(link).toHaveText('Cancelados (2)');

  await link.click();
  await expect(page).toHaveURL(new RegExp(`/cancelados\\?dia=${MONDAY}$`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cancelados');
});

test("Cancelados lists the day's cancelled appointments in start order", async ({ page }) => {
  const { who, ids } = await monday(page);
  const rafael = await seed(page, who, {
    patientName: 'Rafael Gomes',
    localDate: MONDAY,
    localStart: '16:30',
  });
  const paulo = await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });
  // Cancelled in another order than they start.
  await setStatus(page, rafael, 'cancelled');
  await setStatus(page, ids['Juliana Rocha'] ?? '', 'cancelled');
  await setStatus(page, paulo, 'cancelled');
  await open(page);

  await (
    isDesktop()
      ? deskHeader(page).getByRole('link', { name: 'Cancelados' })
      : page.getByRole('link', { name: /^Cancelados/ })
  ).click();

  await expect(page).toHaveURL(new RegExp(`/cancelados\\?dia=${MONDAY}$`));
  const view = cancelados(page);
  await expect(view.getByTestId('title-line')).toHaveText('Segunda, 30 de novembro');
  await expect(view.getByRole('heading', { name: 'Cancelados' })).toBeVisible();
  await expect(
    view.getByText(
      'Consultas canceladas liberam o horário e saem da agenda. Nada é apagado: você pode desfazer.',
    ),
  ).toBeVisible();
  const rows = view.getByRole('list', { name: 'Cancelados' }).getByRole('listitem');
  await expect(rows.locator('s')).toHaveText(['11:30', '16:30']);
  await expectCancelled(page, [
    ['Juliana Rocha', 'Odonto Centro'],
    ['Rafael Gomes', 'Clínica Bela Vista'],
  ]);
  await expect(rows.nth(0).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    COLOURS[1] ?? '',
  );
  await expect(rows.nth(1).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    COLOURS[0] ?? '',
  );
  await expect(rows.getByRole('button')).toHaveText(['Desfazer', 'Desfazer']);
  await expect(view.getByText('Paulo Mendes')).toHaveCount(0);
  await expect(
    view.getByText(
      'Se o horário já foi ocupado, desfazer mostra o aviso de sobreposição antes de devolver a consulta.',
    ),
  ).toBeVisible();

  if (isDesktop()) {
    // A side panel over the agenda, closed back to it.
    await expect(page.getByRole('navigation', { name: 'Visão' })).toBeVisible();
    await page.keyboard.press('Escape');
  } else {
    await expect(view.getByRole('link', { name: 'Hoje' })).toHaveAttribute('href', '/');
    await view.getByRole('link', { name: 'Hoje' }).click();
  }
  await expect(page).toHaveURL(/\/$/);
});

test('the arrows on Cancelados step one day at a time', async ({ page }) => {
  const { who } = await monday(page);
  const paulo = await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });
  await setStatus(page, paulo, 'cancelled');
  await page.goto(`/cancelados?dia=${MONDAY}`);
  const view = cancelados(page);
  const next = view.getByRole('link', { name: 'Cancelados do próximo dia' });
  const previous = view.getByRole('link', { name: 'Cancelados do dia anterior' });
  await expect(view.getByText('Nenhuma consulta cancelada neste dia.')).toBeVisible();

  await next.click();
  await expect(page).toHaveURL(/\/cancelados\?dia=2026-12-01$/);
  await expect(view.getByTestId('title-line')).toHaveText('Terça, 1 de dezembro');
  await expectCancelled(page, [['Paulo Mendes']]);

  // A day with none.
  await next.click();
  await expect(page).toHaveURL(/\/cancelados\?dia=2026-12-02$/);
  await expect(view.getByTestId('title-line')).toHaveText('Quarta, 2 de dezembro');
  await expect(view.getByText('Nenhuma consulta cancelada neste dia.')).toBeVisible();
  await expect(view.getByRole('list', { name: 'Cancelados' })).toHaveCount(0);
  await expect(view.getByRole('heading', { name: 'Cancelados' })).toBeVisible();
  await expect(next).toBeVisible();
  await expect(previous).toBeVisible();
  await expect(view.getByText(/^Consultas canceladas liberam o horário/)).toBeVisible();
  await expect(view.getByText(/^Se o horário já foi ocupado/)).toBeVisible();

  await previous.click();
  await expect(page).toHaveURL(/\/cancelados\?dia=2026-12-01$/);
  await previous.click();
  await expect(page).toHaveURL(new RegExp(`/cancelados\\?dia=${MONDAY}$`));
});

test('Cancelados loads with the tooth and fails without saying the day is empty', async ({
  page,
}) => {
  await runClock(page, '10:20:00');
  await monday(page, null);
  const cancelledRead = (url: URL) =>
    url.pathname === '/appointments' && url.searchParams.get('status') === 'cancelled';
  let mode: 'hold' | '500' | 'hang' | 'pass' = 'hold';
  const held: Route[] = [];
  await page.route(cancelledRead, async (route) => {
    if (mode === 'pass') {
      await route.continue();
    } else if (mode === '500') {
      await route.fulfill({
        status: 500,
        contentType: 'application/problem+json',
        body: JSON.stringify({ type: 'internal_error', title: 'Internal error', status: 500 }),
      });
    } else if (mode === 'hold') {
      held.push(route);
    }
    // 'hang': never answered.
  });
  const view = cancelados(page);
  const empty = page.getByText('Nenhuma consulta cancelada neste dia.');

  // Loading: the tooth.
  await page.goto(`/cancelados?dia=${MONDAY}`);
  await expect(loader(view)).toBeVisible();
  await expect(loader(view).getByTestId('loader-tooth')).toHaveCount(1);
  await expect(empty).toHaveCount(0);
  mode = 'pass';
  await Promise.all(held.map((route) => route.continue()));
  await expect(empty).toBeVisible();

  // A 500.
  mode = '500';
  await page.reload();
  await expect(failure(view).getByRole('heading')).toHaveText(
    'Não foi possível carregar sua agenda',
  );
  await expect(failure(view).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  await expect(empty).toHaveCount(0);

  // No answer in 15 seconds.
  mode = 'hang';
  const asked = page.waitForRequest((request) => cancelledRead(new URL(request.url())));
  await failure(view).getByRole('button', { name: 'Tentar de novo' }).click();
  await asked;
  await expect(loader(view)).toBeVisible();
  await page.clock.runFor(14_000);
  await expect(failure(view)).toHaveCount(0);
  await page.clock.runFor(1_500);
  await expect(failure(view)).toBeVisible();
  await expect(empty).toHaveCount(0);

  mode = 'pass';
  await failure(view).getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(empty).toBeVisible();
});

test('Desfazer in Cancelados brings the appointment back', async ({ page }) => {
  const { who, ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  const rafael = await seed(page, who, {
    patientName: 'Rafael Gomes',
    localDate: MONDAY,
    localStart: '16:30',
  });
  await setStatus(page, id, 'cancelled');
  await setStatus(page, rafael, 'cancelled');
  await page.goto(`/cancelados?dia=${MONDAY}`);
  await expectCancelled(page, [['Juliana Rocha'], ['Rafael Gomes']]);

  await undoRow(page, 'Juliana Rocha').click();

  await expectCancelled(page, [['Rafael Gomes']]);
  expect((await stored(id)).status).toBe('scheduled');
  await open(page);
  await expect(today(page).getByText('Juliana Rocha')).toBeVisible();
  await open(page, `/semana?de=${MONDAY}`);
  await expect(inWeek(page, 'Juliana Rocha')).toHaveCount(1);
  await expect(inWeek(page, 'Rafael Gomes')).toHaveCount(0);
});

test('a one-tap change that fails or gets no answer can be sent again', async ({ page }) => {
  phoneOnly();
  await runClock(page, '10:20:00');
  const { ids } = await monday(page, null);
  const juliana = ids['Juliana Rocha'] ?? '';
  const ana = ids['Ana Souza'] ?? '';
  let mode: '500' | 'hang' | 'pass' = '500';
  await page.route(
    (url) => url.pathname.startsWith('/appointments/'),
    async (route: Route) => {
      if (route.request().method() !== 'PATCH' || mode === 'pass') {
        await route.continue();
      } else if (mode === '500') {
        await route.fulfill({
          status: 500,
          contentType: 'application/problem+json',
          body: JSON.stringify({ type: 'internal_error', title: 'Internal error', status: 500 }),
        });
      }
      // 'hang': never answered.
    },
  );
  const sent = patches(page);
  const retry = () => tapFailure(page).getByRole('button', { name: 'Tentar de novo' });

  // "Cancelar consulta": a 500, then no answer, then sent.
  await open(page, `/consulta/${juliana}?dia=${MONDAY}`);
  await page.getByRole('button', { name: 'Cancelar consulta' }).click();
  await expect(tapFailure(page)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/consulta/${juliana}`));
  await expect(page.getByRole('button', { name: 'Cancelar consulta' })).toBeVisible();
  mode = 'hang';
  await retry().click();
  await expect(retry()).toBeDisabled();
  await page.clock.runFor(14_000);
  // 14 seconds: still waiting for the answer.
  await expect(retry()).toBeDisabled();
  await expect(page).toHaveURL(new RegExp(`/consulta/${juliana}`));
  await page.clock.runFor(1_500);
  await expect(retry()).toBeEnabled();
  expect((await stored(juliana)).status).toBe('scheduled');
  mode = 'pass';
  await retry().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(cancelledMessage(page)).toBeVisible();
  expect((await stored(juliana)).status).toBe('cancelled');

  // "Desfazer" in the message.
  mode = '500';
  await cancelledMessage(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(tapFailure(page)).toBeVisible();
  expect((await stored(juliana)).status).toBe('cancelled');
  mode = 'pass';
  await retry().click();
  await expect(tapFailure(page)).toHaveCount(0);
  await expect(cancelledMessage(page)).toHaveCount(0);
  expect((await stored(juliana)).status).toBe('scheduled');

  // "Desfazer" in Cancelados.
  await setStatus(page, juliana, 'cancelled');
  await page.goto(`/cancelados?dia=${MONDAY}`);
  mode = '500';
  await undoRow(page, 'Juliana Rocha').click();
  await expect(tapFailure(page)).toBeVisible();
  await expect(undoRow(page, 'Juliana Rocha')).toBeVisible();
  mode = 'pass';
  await retry().click();
  await expect(undoRow(page, 'Juliana Rocha')).toHaveCount(0);
  expect((await stored(juliana)).status).toBe('scheduled');

  // "Faltou" and "Desfazer falta".
  await open(page, `/consulta/${ana}?dia=${MONDAY}`);
  mode = '500';
  await page.getByRole('button', { name: 'Faltou', exact: true }).click();
  await expect(tapFailure(page)).toBeVisible();
  await expect(page.locator('.consulta__badge')).toHaveCount(0);
  mode = 'pass';
  await retry().click();
  await expect(page.locator('.consulta__badge')).toHaveText('Faltou');
  mode = '500';
  await page.getByRole('button', { name: 'Desfazer falta' }).click();
  await expect(tapFailure(page)).toBeVisible();
  await expect(page.locator('.consulta__badge')).toHaveText('Faltou');
  mode = 'pass';
  await retry().click();
  await expect(page.locator('.consulta__badge')).toHaveCount(0);
  expect((await stored(ana)).status).toBe('scheduled');

  // Each retry sent the same change as the tap it repeats.
  const tap = (status: string, times: number) =>
    Array.from({ length: times }, () => ({ status, overlapConfirmed: false }));
  expect(sent()).toEqual([
    ...tap('cancelled', 3),
    ...tap('scheduled', 2),
    ...tap('scheduled', 2),
    ...tap('missed', 2),
    ...tap('scheduled', 2),
  ]);
});

test("a new cancel message starts without the last one's Desfazer", async ({ page }) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  const juliana = ids['Juliana Rocha'] ?? '';
  const marcos = ids['Marcos Pereira'] ?? '';
  await cancelFromScreen(page, juliana);
  await seed(page, who, {
    patientName: 'Fernanda Dias',
    localDate: MONDAY,
    localStart: '11:30',
    workplace: 1,
  });
  await cancelledMessage(page).getByRole('button', { name: 'Desfazer' }).click();
  await overlapSheet(page).getByRole('button', { name: 'Manter cancelada' }).click();
  await expect(cancelledMessage(page)).toHaveCount(0);

  // In the app, with the agenda still mounted: Marcos's message has no sheet of its own.
  await today(page).getByRole('link').filter({ hasText: 'Marcos Pereira' }).first().click();
  await consulta(page).getByRole('button', { name: 'Cancelar consulta' }).click();
  await expect(cancelledMessage(page)).toContainText('Consulta de Marcos Pereira cancelada.');
  await expect(overlapSheet(page)).toHaveCount(0);
  await cancelledMessage(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(cancelledMessage(page)).toHaveCount(0);
  await expect(overlapSheet(page)).toHaveCount(0);
  expect((await stored(marcos)).status).toBe('scheduled');
  expect((await stored(juliana)).status).toBe('cancelled');
});

test('a one-tap change refused as it is says so and offers no retry', async ({ page }) => {
  phoneOnly();
  await runClock(page, '10:20:00');
  const { ids } = await monday(page, null);
  const ana = ids['Ana Souza'] ?? '';
  const juliana = ids['Juliana Rocha'] ?? '';
  const sent = patches(page);

  // Marked "Faltou" on another device while this screen shows it scheduled: 409.
  await open(page, `/consulta/${ana}?dia=${MONDAY}`);
  await setStatus(page, ana, 'missed');
  await page.getByRole('button', { name: 'Cancelar consulta' }).click();
  await expect(tapRefused(page)).toBeVisible();
  await expect(tapFailure(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/consulta/${ana}`));
  // Read again: the screen shows it as it is now.
  await expect(page.locator('.consulta__badge')).toHaveText('Faltou');
  await expect(page.getByRole('button', { name: 'Desfazer falta' })).toBeVisible();
  await expect(tapRefused(page)).toBeVisible();
  expect((await stored(ana)).status).toBe('missed');

  // "Desfazer" in the message, refused: it says so there and still goes after 10 seconds.
  await cancelFromScreen(page, juliana);
  await page.route(`**/appointments/${juliana}`, async (route: Route) => {
    await route.fulfill({
      status: 404,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'not_found', title: 'Appointment not found', status: 404 }),
    });
  });
  await cancelledMessage(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(tapRefused(page)).toHaveText(
    'Esta consulta já tinha mudado. Confira como ela está agora.',
  );
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
  await page.clock.runFor(9_000);
  await expect(tapRefused(page)).toBeVisible();
  await page.clock.runFor(1_500);
  await expect(tapRefused(page)).toHaveCount(0);
  expect((await stored(juliana)).status).toBe('cancelled');

  // Nothing was sent twice.
  expect(sent()).toEqual([
    { status: 'cancelled', overlapConfirmed: false },
    { status: 'cancelled', overlapConfirmed: false },
    { status: 'scheduled', overlapConfirmed: false },
  ]);
});

test('a one-tap change after the session ended returns to its screen unsent', async ({ page }) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  await open(page, `/consulta/${id}?dia=${MONDAY}`);
  await endSession(page, who);

  await page.getByRole('button', { name: 'Cancelar consulta' }).click();

  await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();
  expect((await stored(id)).status).toBe('scheduled');
  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await signInAtIssuer(page, who.identity);

  await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=${MONDAY}$`));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha');
  await expect(page.getByRole('button', { name: 'Cancelar consulta' })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect((await stored(id)).status).toBe('scheduled');
});
