import type { Page, Route } from '@playwright/test';
import { consulta, inWeek, MONDAY, monday, open, runClock, today } from './agenda-support.js';
import {
  editPathOf,
  editShown,
  endSession,
  localChips,
  overlapSheet,
  patches,
  setStatus,
  stored,
} from './changes-support.js';
import {
  agendaShown,
  expect,
  invite,
  isDesktop,
  nameFirstWorkplace,
  newIdentity,
  desktopOnly,
  phoneOnly,
  pinClock,
  seed,
  signInAtIssuer,
  test,
} from './support.js';

// S1 - move and correct

const save = (page: Page) => page.getByRole('button', { name: 'Salvar alterações' });
const summary = (page: Page) => page.locator('.booking__summary');

async function openEdit(page: Page, id: string, day = MONDAY): Promise<void> {
  await page.goto(editPathOf(id, day));
  await editShown(page);
  await expect(page.getByLabel('Paciente')).not.toHaveValue('');
}

test('Mover and Corrigir open the form filled with the stored values', async ({ page }) => {
  // Two days before, so 30 November and 1 December are both another day.
  await pinClock(page, '2026-11-28', '10:20');
  const { ids } = await monday(page, null);
  const id = ids['Juliana Rocha'] ?? '';

  for (const control of ['Mover para outro horário', 'Corrigir nome, telefone ou duração']) {
    await open(page, `/consulta/${id}?dia=${MONDAY}`);
    await consulta(page).getByRole('link', { name: control }).click();

    await expect(page).toHaveURL(new RegExp(`/consulta/${id}/editar\\?dia=${MONDAY}$`));
    const form = page.getByRole('dialog', { name: 'Editar consulta' });
    await expect(form.getByRole('heading', { name: 'Editar consulta' })).toBeVisible();
    await expect(form.getByRole('button', { name: 'Fechar' })).toBeVisible();
    await expect(form.getByLabel('Paciente')).toHaveValue('Juliana Rocha');
    await expect(form.getByLabel('Telefone')).toHaveValue('(11) 90000-0002');
    await expect(form.getByRole('button', { name: 'Seg, 30 nov' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(form.getByRole('button', { name: 'Hoje' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(form.getByLabel('Início')).toHaveValue('11:30');
    await expect(form.getByLabel('Duração')).toHaveValue('60');
    await expect(localChips(page)).toHaveText([
      'Clínica Bela Vista',
      'Odonto Centro',
      'Consultório Jardins',
    ]);
    await expect(localChips(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(form.getByRole('button', { name: 'Salvar alterações' })).toBeVisible();

    await form.getByLabel('Data da consulta').fill('2026-12-01');
    await expect(form.getByRole('button', { name: 'Ter, 1 dez' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    if (isDesktop()) {
      // A centred dialog over the agenda, which cannot be used behind it.
      const backdrop = page.locator('.booking__backdrop');
      await expect(backdrop).toHaveAttribute('inert', '');
      await expect(
        backdrop.getByTestId('week-card').filter({ hasText: 'Juliana Rocha' }),
      ).toHaveCount(1);
      const box = await page.locator('.booking__form').boundingBox();
      const width = page.viewportSize()?.width ?? 0;
      expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - width / 2)).toBeLessThan(2);
    } else {
      await expect(page.locator('.booking__backdrop')).toHaveCount(0);
    }
    // Closed, so the next control opens the stored values again.
    await form.getByRole('button', { name: 'Fechar' }).click();
    await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=${MONDAY}$`));
  }
});

test("the edit form keeps the booking form's field rules", async ({ page }) => {
  phoneOnly();
  const { ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  const sent = patches(page);
  await openEdit(page, id);
  const field = (label: string) =>
    page.locator('.booking__field').filter({ has: page.getByLabel(label) });

  await page.getByLabel('Paciente').fill('   ');
  await save(page).click();
  await expect(field('Paciente')).toContainText('Digite o nome do paciente.');
  expect(sent()).toEqual([]);

  await page.getByLabel('Paciente').fill('Juliana Rocha');
  await page.getByLabel('Telefone').fill('1234');
  await save(page).click();
  await expect(field('Telefone')).toContainText('Telefone com DDD, só números.');
  await expect(page.getByText('Digite o nome do paciente.')).toHaveCount(0);
  expect(sent()).toEqual([]);
  expect((await stored(id)).patient_name).toBe('Juliana Rocha');
});

test('the form says what moves before it is saved', async ({ page }) => {
  phoneOnly();
  const { ids } = await monday(page);
  await openEdit(page, ids['Juliana Rocha'] ?? '');
  await expect(summary(page)).toHaveCount(0);

  // Another day.
  await page.getByRole('button', { name: 'Amanhã' }).click();
  await expect(summary(page)).toHaveText('Era seg 30, 11:30 → agora ter 1, 11:30 · Odonto Centro');
  const line = await summary(page).boundingBox();
  const button = await save(page).boundingBox();
  expect((line?.y ?? 0) + (line?.height ?? 0) <= (button?.y ?? 0)).toBe(true);

  // Back on its day, with only the name and the length changed: no line.
  await page.getByRole('button', { name: 'Hoje' }).click();
  await page.getByLabel('Paciente').fill('Juliana Rocha Lima');
  await page.getByLabel('Duração').selectOption('90');
  await expect(summary(page)).toHaveCount(0);

  // Only the place.
  await localChips(page).filter({ hasText: 'Consultório Jardins' }).click();
  await expect(summary(page)).toHaveText(
    'Era seg 30, 11:30 → agora seg 30, 11:30 · Consultório Jardins',
  );

  // Only the start.
  await localChips(page).filter({ hasText: 'Odonto Centro' }).click();
  await page.getByLabel('Início').fill('12:00');
  await expect(summary(page)).toHaveText('Era seg 30, 11:30 → agora seg 30, 12:00 · Odonto Centro');
});

test("a saved change shows the appointment's screen and moves it in the agenda", async ({
  page,
}) => {
  const { ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  await openEdit(page, id);

  await page.getByLabel('Paciente').fill('Juliana Rocha Lima');
  await page.getByLabel('Telefone').fill('(11) 98765-4321');
  await page.getByRole('button', { name: 'Amanhã' }).click();
  await page.getByLabel('Início').fill('09:00');
  await page.getByLabel('Duração').selectOption('45');
  await localChips(page).filter({ hasText: 'Consultório Jardins' }).click();
  await save(page).click();

  await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=2026-12-01$`));
  const screen = consulta(page);
  await expect(screen.getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha Lima');
  await expect(screen.locator('.consulta__when')).toHaveText(
    'Terça, 1 dez · 09:00 – 09:45 · 45 min',
  );
  await expect(screen.locator('.consulta__place')).toHaveText('Consultório Jardins');
  await expect(screen.getByText('(11) 98765-4321')).toBeVisible();
  expect(await stored(id)).toMatchObject({
    patient_name: 'Juliana Rocha Lima',
    local_date: '2026-12-01',
    local_start: '09:00',
    duration_minutes: 45,
    status: 'scheduled',
  });

  // Out of Monday's Hoje, once in the week, on Tuesday, with the same id.
  await open(page);
  await expect(today(page).getByText(/Juliana Rocha/)).toHaveCount(0);
  await open(page, `/semana?de=${MONDAY}`);
  await expect(inWeek(page, 'Juliana Rocha')).toHaveCount(1);
  await expect(inWeek(page, 'Juliana Rocha')).toHaveAttribute(
    'href',
    `/consulta/${id}?dia=2026-12-01`,
  );
  await expect(inWeek(page, 'Juliana Rocha')).toContainText('09:00');
});

test('an overlapping change warns and saves only when confirmed', async ({ page }) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  const rafael = await seed(page, who, {
    patientName: 'Rafael Gomes',
    localDate: MONDAY,
    localStart: '16:30',
  });
  await setStatus(page, rafael, 'cancelled');
  await setStatus(page, ids['Ana Souza'] ?? '', 'missed');
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '00:00',
  });

  async function moveTo(start: string): Promise<void> {
    await openEdit(page, id);
    await page.getByLabel('Início').fill(start);
    await save(page).click();
  }

  // 30 minutes later, over only its own old time.
  await moveTo('12:00');
  await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=${MONDAY}$`));
  expect((await stored(id)).local_start).toBe('12:00');

  // Onto a cancelled one.
  await moveTo('16:30');
  await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=${MONDAY}$`));
  expect((await stored(id)).local_start).toBe('16:30');

  // Onto a missed one: the sheet, and nothing saved.
  await moveTo('08:30');
  await expect(overlapSheet(page)).toBeVisible();
  await expect(overlapSheet(page)).toContainText('Ana Souza');
  await expect(overlapSheet(page).getByRole('button')).toHaveText([
    'Salvar mesmo assim',
    'Voltar e ajustar',
  ]);
  expect((await stored(id)).local_start).toBe('16:30');
  await overlapSheet(page).getByRole('button', { name: 'Voltar e ajustar' }).click();
  await expect(page.getByLabel('Início')).toHaveValue('08:30');
  await expect(page).toHaveURL(new RegExp(`/consulta/${id}/editar`));
  expect((await stored(id)).local_start).toBe('16:30');
  await save(page).click();
  await overlapSheet(page).getByRole('button', { name: 'Salvar mesmo assim' }).click();
  await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=${MONDAY}$`));
  expect((await stored(id)).local_start).toBe('08:30');

  // 23:30 for 60 minutes runs into 00:00 the next day.
  await moveTo('23:30');
  await expect(overlapSheet(page)).toContainText('Paulo Mendes');
  expect((await stored(id)).local_start).toBe('08:30');
});

test('a failed or unanswered save keeps the form and retries the same change', async ({ page }) => {
  phoneOnly();
  await runClock(page, '10:20:00');
  const { ids } = await monday(page, null);
  const id = ids['Juliana Rocha'] ?? '';
  let mode: '500' | 'hang' | 'pass' = '500';
  await page.route(`**/appointments/${id}`, async (route: Route) => {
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
  });
  const sent = patches(page);
  await openEdit(page, id);
  await page.getByLabel('Paciente').fill('Juliana R.');
  await page.getByLabel('Início').fill('12:00');
  const title = page.getByRole('heading', { name: 'Não conseguimos confirmar o salvamento' });

  // A 500.
  await save(page).click();
  await expect(title).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/consulta/${id}/editar`));
  expect((await stored(id)).local_start).toBe('11:30');
  await page.getByRole('button', { name: 'Voltar ao formulário' }).click();
  await expect(page.getByLabel('Paciente')).toHaveValue('Juliana R.');
  await expect(page.getByLabel('Início')).toHaveValue('12:00');

  // No answer in 15 seconds.
  mode = 'hang';
  await save(page).click();
  await expect(save(page)).toBeDisabled();
  await page.clock.runFor(14_000);
  await expect(title).toHaveCount(0);
  await page.clock.runFor(1_500);
  await expect(title).toBeVisible();
  expect((await stored(id)).local_start).toBe('11:30');

  // Tentar de novo sends the same change.
  mode = 'pass';
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=${MONDAY}$`));
  await expect(page.locator('.consulta__when')).toContainText('12:00 – 13:00');
  const bodies = sent();
  expect(bodies).toHaveLength(3);
  expect(bodies[1]).toEqual(bodies[0]);
  expect(bodies[2]).toEqual(bodies[0]);
  expect(bodies[0]).toMatchObject({ patientName: 'Juliana R.', localStart: '12:00' });
});

test('a save refused as it is never offers a retry', async ({ page }) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  const carlos = ids['Carlos Lima'] ?? '';
  const marcos = ids['Marcos Pereira'] ?? '';
  const sent = patches(page);
  const notConfirmed = page.getByRole('heading', {
    name: 'Não conseguimos confirmar o salvamento',
  });

  // Cancelled on another device while the form is open: 409, back to its screen.
  await openEdit(page, carlos);
  await page.getByLabel('Paciente').fill('Carlos L.');
  await setStatus(page, carlos, 'cancelled');
  await save(page).click();
  await expect(page).toHaveURL(new RegExp(`/consulta/${carlos}\\?dia=${MONDAY}$`));
  await expect(notConfirmed).toHaveCount(0);
  expect(await stored(carlos)).toMatchObject({ status: 'cancelled', patient_name: 'Carlos Lima' });

  // The chosen place archived on another device: 409, the form says so and offers the rest.
  const bela = who.workplaces[0]?.id ?? '';
  await openEdit(page, marcos);
  await localChips(page).filter({ hasText: 'Clínica Bela Vista' }).click();
  expect(
    (
      await page.request.post(`/workplaces/${bela}/archive`, { data: { confirmed: true } })
    ).status(),
  ).toBe(200);
  await save(page).click();
  await expect(page.getByRole('alert')).toHaveText('Não foi possível salvar. Confira os campos.');
  await expect(notConfirmed).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/consulta/${marcos}/editar`));
  await expect(localChips(page)).toHaveText(['Odonto Centro', 'Consultório Jardins']);
  expect((await stored(marcos)).workplace_id).toBe(who.workplaces[2]?.id);
  expect(sent()).toHaveLength(2);
});

test('a session that ended keeps the typed change for the same dentist only', async ({ page }) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  await openEdit(page, id);
  await page.getByLabel('Paciente').fill('Juliana R.');
  await page.getByLabel('Início').fill('12:00');
  await endSession(page, who);

  await save(page).click();
  await expect(page.getByRole('heading', { name: 'Sua sessão terminou' })).toBeVisible();
  expect((await stored(id)).local_start).toBe('11:30');
  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await signInAtIssuer(page, who.identity);

  await expect(page).toHaveURL(new RegExp(`/consulta/${id}/editar\\?dia=${MONDAY}$`));
  await expect(page.getByLabel('Paciente')).toHaveValue('Juliana R.');
  await expect(page.getByLabel('Início')).toHaveValue('12:00');
  expect((await stored(id)).local_start).toBe('11:30');

  // Another dentist signing in in this tab.
  await endSession(page, who);
  await save(page).click();
  const other = newIdentity();
  await invite(other.email);
  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await signInAtIssuer(page, other);
  await nameFirstWorkplace(page, 'Clínica Sorriso');
  await page.goto(editPathOf(id));
  await expect(consulta(page).getByRole('heading', { level: 1 })).toHaveText(
    'Consulta não encontrada.',
  );
  await expect(page.getByText(/Juliana/)).toHaveCount(0);
  await expect(page.getByLabel('Paciente')).toHaveCount(0);
  await page.goto('/');
  await agendaShown(page);
  await expect(page.getByText(/Juliana/)).toHaveCount(0);
  expect((await stored(id)).local_start).toBe('11:30');
});

test('the close button returns to the appointment and sends nothing', async ({ page }) => {
  const { ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  const sent = patches(page);
  await openEdit(page, id);
  await page.getByLabel('Paciente').fill('Juliana R.');
  await page.getByLabel('Início').fill('12:00');

  await page.getByRole('button', { name: 'Fechar' }).click();

  await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=${MONDAY}$`));
  await expect(consulta(page).getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha');
  expect(sent()).toEqual([]);
  expect((await stored(id)).local_start).toBe('11:30');
  // What was typed is gone.
  await openEdit(page, id);
  await expect(page.getByLabel('Paciente')).toHaveValue('Juliana Rocha');
  await expect(page.getByLabel('Início')).toHaveValue('11:30');
});

test('an archived place stays selectable for its own appointment only', async ({ page }) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  const odonto = who.workplaces[1]?.id ?? '';
  expect(
    (
      await page.request.post(`/workplaces/${odonto}/archive`, { data: { confirmed: true } })
    ).status(),
  ).toBe(200);
  const id = ids['Juliana Rocha'] ?? '';

  await openEdit(page, id);
  await expect(localChips(page)).toHaveText([
    'Clínica Bela Vista',
    'Consultório Jardins',
    'Odonto Centro',
  ]);
  await expect(localChips(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
  await localChips(page).filter({ hasText: 'Consultório Jardins' }).click();
  await expect(localChips(page)).toHaveText(['Clínica Bela Vista', 'Consultório Jardins']);
  await expect(localChips(page).nth(1)).toHaveAttribute('aria-pressed', 'true');

  // Another place's appointment never offers it.
  await page.getByRole('button', { name: 'Fechar' }).click();
  await openEdit(page, ids['Marcos Pereira'] ?? '');
  await expect(localChips(page)).toHaveText(['Clínica Bela Vista', 'Consultório Jardins']);

  // Kept, it saves.
  await page.getByRole('button', { name: 'Fechar' }).click();
  await openEdit(page, id);
  await page.getByLabel('Início').fill('12:00');
  await save(page).click();
  await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=${MONDAY}$`));
  await expect(consulta(page).locator('.consulta__place')).toHaveText('Odonto Centro');
  expect(await stored(id)).toMatchObject({ local_start: '12:00', workplace_id: odonto });
});

test('on the desktop a form that cannot load shows Tentar de novo in view, with no agenda behind', async ({
  page,
}) => {
  desktopOnly();
  await runClock(page, '10:20:00');
  const { ids } = await monday(page, null);
  const id = ids['Juliana Rocha'] ?? '';
  const reads = '**/appointments?*';
  await page.route(reads, async (route: Route) => {
    await route.fulfill({
      status: 503,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'service_unavailable', title: 'Unavailable', status: 503 }),
    });
  });
  await page.goto(editPathOf(id, MONDAY));

  const retry = page.getByRole('button', { name: 'Tentar de novo' });
  await expect(retry).toBeInViewport();
  await expect(page.locator('.booking__backdrop')).toHaveCount(0);

  await page.unroute(reads);
  await retry.click();
  await editShown(page);
  const behind = page.locator('.booking__backdrop');
  await expect(behind).toHaveAttribute('aria-hidden', 'true');
  await expect(behind).toHaveAttribute('inert', '');
});
