import type { Page } from '@playwright/test';
import { localChips } from './changes-support.js';
import { open } from './agenda-support.js';
import {
  assistantMonday,
  bar,
  conversation,
  julianas,
  requestBox,
  rochaToFriday,
  stubTurns,
  THURSDAY,
} from './assistant-support.js';
import { expect, isDesktop, test } from './support.js';

const MOVE = 'Remarcar a Juliana de quinta para sexta, mesmo horário';
const BANNER = 'Remarcação pedida na mensagem. Confira e salve.';

// The line over a form the assistant filled in, with its mark and link, found by its text's end.
const banner = (page: Page) =>
  page
    .getByRole('dialog')
    .getByText(/\. Confira e salve\.$/)
    .locator('..');

/**
 * Sends `text` from Hoje. The proposal answers at once and the conversation closes as the edit
 * screen opens, so this waits for nothing but the request to go.
 */
async function send(page: Page, text: string): Promise<void> {
  await open(page);
  if (!isDesktop()) {
    await bar(page).click();
  }
  await requestBox(page).fill(text);
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
}
const editForm = (page: Page) =>
  isDesktop() ? page.getByRole('dialog', { name: 'Editar consulta' }) : page.locator('body');

test('MC-28 a move opens Editar consulta filled, with the banner and the change line', async ({
  page,
}) => {
  const week = await assistantMonday(page);
  const { rocha } = await julianas(page, week);
  const turns = await stubTurns(page, { change: rochaToFriday(rocha) });

  await send(page, MOVE);

  await expect(page).toHaveURL(new RegExp(`/consulta/${rocha.id}/editar\\?dia=${THURSDAY}$`));
  const form = editForm(page);
  await expect(form.getByRole('heading', { name: 'Editar consulta' })).toBeVisible();
  await expect(banner(page)).toContainText(BANNER);
  await expect(banner(page).getByTestId('assistant-mark')).toBeVisible();
  await expect(banner(page).getByRole('button', { name: 'Ver conversa' })).toBeVisible();
  await expect(form.getByLabel('Paciente')).toHaveValue('Juliana Rocha');
  await expect(form.getByLabel('Telefone')).toHaveValue('(11) 90000-0002');
  await expect(form.getByRole('button', { name: 'Sex, 4 dez' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(form.getByLabel('Início')).toHaveValue('11:30');
  await expect(form.getByLabel('Duração')).toHaveValue('60');
  await expect(localChips(page).nth(1)).toHaveText('Odonto Centro');
  await expect(localChips(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('form-summary')).toHaveText(
    'Era qui 3, 11:30 → agora sex 4, 11:30 · Odonto Centro',
  );
  await expect(form.getByRole('button', { name: 'Salvar alterações' })).toBeVisible();
  if (isDesktop()) {
    // The same centred dialog as the plain edit form, over the week.
    await expect(page.getByRole('dialog', { name: 'Editar consulta' })).toBeVisible();
  }
  expect(turns.refused).toEqual([]);
});

/** The tab's unsaved edit, as the edit form keeps it. */
async function storedEdit(page: Page): Promise<Record<string, unknown> | null> {
  const raw = await page.evaluate(() => sessionStorage.getItem('fairy.edit-draft'));
  return raw === null ? null : (JSON.parse(raw) as Record<string, unknown>);
}

/** Every `PATCH /appointments/{id}` body the page sends from now on. */
function patches(page: Page): Record<string, unknown>[] {
  const sent: Record<string, unknown>[] = [];
  page.on('request', (request) => {
    if (
      request.method() === 'PATCH' &&
      new URL(request.url()).pathname.startsWith('/appointments/')
    ) {
      sent.push(request.postDataJSON() as Record<string, unknown>);
    }
  });
  return sent;
}

test('MC-29 Ver conversa shows the conversation and keeps the edit in the tab', async ({
  page,
}) => {
  const week = await assistantMonday(page);
  const { rocha } = await julianas(page, week);
  await stubTurns(page, { change: rochaToFriday(rocha) });
  await send(page, MOVE);
  await expect(banner(page)).toBeVisible();

  await banner(page).getByRole('button', { name: 'Ver conversa' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(conversation(page)).toBeVisible();
  await expect(conversation(page).getByText('Consulta pronta para conferir.')).toBeVisible();
  expect(await storedEdit(page)).toMatchObject({
    appointmentId: rocha.id,
    appointmentDay: THURSDAY,
    fields: { day: '2026-12-04', localStart: '11:30' },
    proposal: { appointmentId: rocha.id, localDate: '2026-12-04' },
  });

  await conversation(page).getByRole('button', { name: 'Abrir consulta' }).click();
  await expect(page).toHaveURL(new RegExp(`/consulta/${rocha.id}/editar\\?dia=${THURSDAY}$`));
  await expect(banner(page)).toContainText(BANNER);
});

test('MC-29 Abrir consulta after Ver conversa opens the move as the dentist left it', async ({
  page,
}) => {
  const week = await assistantMonday(page);
  const { rocha } = await julianas(page, week);
  await stubTurns(page, { change: rochaToFriday(rocha) });
  await send(page, MOVE);
  await expect(banner(page)).toBeVisible();
  await editForm(page).getByLabel('Início').fill('12:00');
  await expect
    .poll(
      async () =>
        ((await storedEdit(page))?.fields as { localStart?: string } | undefined)?.localStart,
    )
    .toBe('12:00');

  await banner(page).getByRole('button', { name: 'Ver conversa' }).click();
  await conversation(page).getByRole('button', { name: 'Abrir consulta' }).click();

  await expect(page).toHaveURL(new RegExp(`/consulta/${rocha.id}/editar\\?dia=${THURSDAY}$`));
  await expect(banner(page)).toContainText(BANNER);
  await expect(editForm(page).getByLabel('Início')).toHaveValue('12:00');
  expect(await storedEdit(page)).toMatchObject({
    fields: { localStart: '12:00' },
    proposal: { appointmentId: rocha.id, localStart: '11:30' },
  });
});

test('MC-30 a reload keeps the banner and the move it came from', async ({ page }) => {
  const week = await assistantMonday(page);
  const { rocha } = await julianas(page, week);
  await stubTurns(page, { change: rochaToFriday(rocha) });
  await send(page, MOVE);
  await expect(banner(page)).toBeVisible();
  await editForm(page).getByLabel('Início').fill('12:00');

  await page.reload();

  await expect(banner(page)).toContainText(BANNER);
  await expect(editForm(page).getByLabel('Início')).toHaveValue('12:00');
  await expect(editForm(page).getByRole('button', { name: 'Sex, 4 dez' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect((await storedEdit(page))?.proposal).toMatchObject({ localStart: '11:30' });
});

test('MC-31 saving a move sends origin with whether a field changed; a plain edit sends none', async ({
  page,
}) => {
  const week = await assistantMonday(page);
  const { rocha, moraes } = await julianas(page, week);
  const sent = patches(page);
  const turns = await stubTurns(page, { change: rochaToFriday(rocha) });

  await send(page, MOVE);
  await editForm(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toMatchObject({
    localDate: '2026-12-04',
    localStart: '11:30',
    origin: { kind: 'assistant', edited: false },
  });
  await expect(page).not.toHaveURL(/editar/);

  // Saved, Rocha is on Friday now: the next move starts from there.
  turns.answer({
    change: { ...rochaToFriday(rocha), fromDate: '2026-12-04', localDate: '2026-12-05' },
  });
  await send(page, MOVE);
  await expect(banner(page)).toBeVisible();
  await editForm(page).getByLabel('Início').fill('13:00');
  await editForm(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1]).toMatchObject({
    localStart: '13:00',
    origin: { kind: 'assistant', edited: true },
  });

  await page.goto(`/consulta/${moraes.id}/editar?dia=${THURSDAY}`);
  await expect(banner(page)).toHaveCount(0);
  await editForm(page).getByLabel('Início').fill('17:00');
  await editForm(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect.poll(() => sent.length).toBe(3);
  expect(sent[2]).not.toHaveProperty('origin');
});

test('MC-40 the move keeps three day chips, the third reading its day', async ({ page }) => {
  const week = await assistantMonday(page);
  const { rocha } = await julianas(page, week);
  await stubTurns(page, { change: rochaToFriday(rocha) });

  await send(page, MOVE);

  const chips = editForm(page).getByRole('group', { name: 'Dia' }).getByRole('button');
  await expect(chips).toHaveText(['Hoje', 'Amanhã', 'Sex, 4 dez']);
  await expect(chips.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await expect(editForm(page).getByRole('button', { name: 'Outro dia…' })).toHaveCount(0);
});

const unsavedEdit = (page: Page) =>
  page.getByRole('alertdialog', { name: 'Você tem uma alteração sem salvar' });

/** An edit typed on `id` and left in the tab, as the dentist leaves it. */
async function leaveEdit(page: Page, id: string, start: string): Promise<void> {
  await page.goto(`/consulta/${id}/editar?dia=${THURSDAY}`);
  await editForm(page).getByLabel('Início').fill(start);
  await expect.poll(async () => (await storedEdit(page))?.appointmentId).toBe(id);
  await open(page);
}

test("MC-32 a move over another appointment's unsaved edit shows that edit with the sheet", async ({
  page,
}) => {
  const week = await assistantMonday(page);
  const { rocha, moraes } = await julianas(page, week);
  const turns = await stubTurns(page, { change: rochaToFriday(rocha) });
  await leaveEdit(page, moraes.id, '17:00');

  await send(page, MOVE);

  await expect(page).toHaveURL(new RegExp(`/consulta/${moraes.id}/editar\\?dia=${THURSDAY}$`));
  const sheet = unsavedEdit(page);
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText(/^Você tem uma alteração sem salvar/);
  await expect(sheet.locator('#sem-salvar-texto')).toHaveText(
    /^Juliana Moraes · .*17:00 – 18:00 · Clínica Bela Vista\. O que fazer com ela\?$/,
  );
  await expect(sheet.getByRole('button', { name: 'Trocar pela do pedido' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Continuar com Juliana Moraes' })).toBeVisible();
  await expect(sheet).toContainText(
    'Se trocar, a alteração de Juliana Moraes é descartada. Se continuar, o pedido fica no assistente.',
  );
  expect((await storedEdit(page))?.fields).toMatchObject({ localStart: '17:00' });

  // The same appointment's own typed edit asks too.
  await sheet.getByRole('button', { name: 'Continuar com Juliana Moraes' }).click();
  await leaveEdit(page, rocha.id, '09:00');
  turns.answer({ change: rochaToFriday(rocha) });
  await send(page, MOVE);
  await expect(page).toHaveURL(new RegExp(`/consulta/${rocha.id}/editar\\?dia=${THURSDAY}$`));
  await expect(unsavedEdit(page)).toBeVisible();
  await expect(unsavedEdit(page).locator('#sem-salvar-texto')).toHaveText(
    /^Juliana Rocha · .*09:00/,
  );
  expect(turns.refused).toEqual([]);
});

test('MC-39 Trocar pela do pedido drops the edit for the move; Continuar keeps it and the move', async ({
  page,
}) => {
  const week = await assistantMonday(page);
  const { rocha, moraes } = await julianas(page, week);
  await stubTurns(page, { change: rochaToFriday(rocha) });

  await leaveEdit(page, moraes.id, '17:00');
  await send(page, MOVE);
  await unsavedEdit(page).getByRole('button', { name: 'Trocar pela do pedido' }).click();
  await expect(page).toHaveURL(new RegExp(`/consulta/${rocha.id}/editar\\?dia=${THURSDAY}$`));
  await expect(unsavedEdit(page)).toHaveCount(0);
  await expect(banner(page)).toContainText(BANNER);
  await expect(editForm(page).getByRole('button', { name: 'Sex, 4 dez' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await storedEdit(page)).toMatchObject({
    appointmentId: rocha.id,
    proposal: { appointmentId: rocha.id },
  });

  await leaveEdit(page, moraes.id, '17:30');
  await send(page, MOVE);
  await unsavedEdit(page).getByRole('button', { name: 'Continuar com Juliana Moraes' }).click();
  await expect(page).toHaveURL(new RegExp(`/consulta/${moraes.id}/editar\\?dia=${THURSDAY}$`));
  await expect(unsavedEdit(page)).toHaveCount(0);
  await expect(editForm(page).getByLabel('Início')).toHaveValue('17:30');
  await expect(banner(page)).toHaveCount(0);
  expect(await storedEdit(page)).toMatchObject({
    appointmentId: moraes.id,
    fields: { localStart: '17:30' },
  });
  if (!isDesktop()) {
    // Back inside the app, the proposal waits in the conversation (as Message box checks it).
    await page.goBack();
    await bar(page).click();
    await expect(conversation(page).getByText('Consulta pronta para conferir.')).toBeVisible();
    await expect(conversation(page).getByRole('button', { name: 'Abrir consulta' })).toBeVisible();
  }
});
