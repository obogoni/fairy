import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { open } from './agenda-support.js';
import {
  assistantMonday,
  bar,
  bookings,
  conversation,
  replyBox,
  requestBox,
  storedDraft,
  stubTurns,
  THURSDAY,
} from './assistant-support.js';
import { asOwner, expect, isDesktop, phoneOnly, test } from './support.js';

const WRITTEN = 'Marcar Pedro Martins quinta às 15h no Odonto Centro';
const BANNER = 'Preenchido pelo assistente. Confira e salve.';

// The line over a form the assistant filled in, with its mark and link, found by its text's end.
const banner = (page: Page) =>
  page
    .getByRole('dialog')
    .getByText(/\. Confira e salve\.$/)
    .locator('..');
const unsaved = (page: Page) =>
  page.getByRole('alertdialog', { name: 'Você tem uma consulta sem salvar' });
const pressed = (page: Page, name: string) =>
  expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');

/** Sends a request that a proposal answers, and waits for Nova consulta. */
async function propose(page: Page, text = WRITTEN): Promise<void> {
  await open(page);
  if (isDesktop()) {
    await requestBox(page).fill(text);
    await requestBox(page).press('Enter');
  } else {
    await bar(page).click();
    // A conversation still on hand (a kept proposal) ends before a new request.
    if ((await conversation(page).locator('.thread').count()) > 0) {
      await conversation(page).getByRole('button', { name: 'Fechar' }).click();
      await bar(page).click();
    }
    await requestBox(page).fill(text);
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  }
  await expect(page).toHaveURL(/\/agendar$/);
  // The form, or the sheet that asks about another booking first (which hides the form).
  await expect(
    page.getByRole('heading', { name: 'Nova consulta' }).or(unsaved(page)),
  ).toBeVisible();
}

/** A booking typed in Nova consulta and left in the tab, as the dentist leaves it. */
async function leaveDraft(
  page: Page,
  fields: { name?: string; phone?: string; start?: string },
): Promise<void> {
  await open(page);
  await page.getByRole('link', { name: 'Agendar', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
  await page.getByRole('button', { name: 'Hoje', exact: true }).click();
  const bela = page.getByRole('button', { name: 'Clínica Bela Vista', exact: true });
  if ((await bela.getAttribute('aria-pressed')) !== 'true') {
    await bela.click();
  }
  await pressed(page, 'Clínica Bela Vista');
  await page.getByLabel('Paciente').fill(fields.name ?? '');
  await page.getByLabel('Telefone').fill(fields.phone ?? '');
  await page.getByLabel('Início').fill(fields.start ?? '');
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
}

test('a proposal opens Nova consulta filled, with the banner', async ({ page }) => {
  const { pedro } = await assistantMonday(page);
  const turns = await stubTurns(page, { proposal: { ...pedro, patientPhone: '11987654321' } });

  await propose(page);
  await expect(page.getByLabel('Paciente')).toHaveValue('Pedro Martins');
  await expect(page.getByLabel('Telefone')).toHaveValue('(11) 98765-4321');
  await pressed(page, 'Qui, 3 dez');
  await expect(page.getByLabel('Início')).toHaveValue('15:00');
  await expect(page.getByLabel('Duração')).toHaveValue('60');
  await pressed(page, 'Odonto Centro');
  await expect(banner(page)).toContainText(BANNER);
  await expect(banner(page).getByTestId('assistant-mark')).toBeVisible();
  await expect(banner(page).getByRole('button', { name: 'Ver conversa' })).toBeVisible();
  // css-lint 11: the mark keeps its round índigo disc on the booking form.
  await expect(banner(page).getByTestId('assistant-mark')).toHaveCSS(
    'background-color',
    'rgb(42, 30, 92)',
  );
  await expect(banner(page).getByTestId('assistant-mark')).toHaveCSS('border-radius', '50%');
  await expect(page.getByTestId('form-summary')).toHaveText(
    'Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro',
  );
  if (isDesktop()) {
    // The same centred dialog as the plain form, over the week.
    await expect(page.getByRole('dialog', { name: 'Nova consulta' })).toBeVisible();
    await expect(page.getByTestId('agenda-backdrop')).toBeAttached();
  }
  const first = await storedDraft(page);
  expect(first?.submissionId).toMatch(/^[0-9a-f-]{36}$/);
  expect(first?.proposal).toEqual({ ...pedro, patientPhone: '11987654321' });

  // No phone in the proposal: the field is empty. Another proposal, another submission id.
  await page.getByRole('button', { name: 'Fechar' }).click();
  turns.answer({ proposal: { ...pedro, localStart: '17:00' } });
  await propose(page, 'Marcar Pedro Martins quinta às 17h no Odonto Centro');
  await expect(page.getByLabel('Telefone')).toHaveValue('');
  await expect(page.getByLabel('Início')).toHaveValue('17:00');
  const second = await storedDraft(page);
  expect(second?.submissionId).not.toBe(first?.submissionId);
  expect(turns.refused).toEqual([]);
});

test('Ver conversa shows the conversation and keeps the draft', async ({ page }) => {
  const { pedro } = await assistantMonday(page);
  const turns = await stubTurns(page, { proposal: pedro });

  await propose(page);
  await page.getByLabel('Duração').selectOption('45');
  await expect(page.getByTestId('form-summary')).toContainText('15:00 – 15:45');
  const left = await storedDraft(page);

  await banner(page).getByRole('button', { name: 'Ver conversa' }).click();
  await expect(page).toHaveURL(/\/$/);
  const panel = conversation(page);
  await expect(panel).toBeVisible();
  await expect(panel.getByText('Consulta pronta para conferir.')).toBeVisible();
  expect(await storedDraft(page)).toEqual(left);

  // Back to the form as it was left: no sheet, the same submission, no new turn.
  await panel.getByRole('button', { name: 'Abrir consulta' }).click();
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(unsaved(page)).toHaveCount(0);
  await expect(page.getByLabel('Duração')).toHaveValue('45');
  await expect(banner(page)).toContainText(BANNER);
  expect(await storedDraft(page)).toEqual(left);
  expect(turns.requests).toHaveLength(1);
});

test('after the hand-off the conversation offers Abrir consulta', async ({ page }) => {
  phoneOnly();
  const { pedro } = await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'patientName' }, { proposal: pedro });
  await open(page);
  await bar(page).click();
  await requestBox(page).fill('Marcar quinta às 15h no Odonto Centro');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  // While a turn reads the reply box sends nothing (AC 9): answer once the question is there.
  await expect(conversation(page).locator('.thread__question')).toHaveText(
    'Qual o nome do paciente?',
  );
  await replyBox(page).fill('Pedro Martins');
  await replyBox(page).press('Enter');
  await expect(page).toHaveURL(/\/agendar$/);
  await page.getByLabel('Paciente').fill('Pedro Martins Souza');

  await banner(page).getByRole('button', { name: 'Ver conversa' }).click();
  const panel = conversation(page);
  const thread = panel.locator('.thread > *');
  // The last exchange, then the ready line.
  await expect(thread.nth(-2)).toHaveText('Você: Pedro Martins');
  const ready = thread.last();
  await expect(ready.getByTestId('assistant-mark')).toBeVisible();
  await expect(ready.locator('.thread__question')).toHaveText('Consulta pronta para conferir.');
  await expect(ready.locator('.thread__sub')).toHaveText(
    'Quinta, 3 dez · 15:00 – 16:00 · Odonto Centro',
  );
  await expect(panel.locator('.assist__foot').getByRole('button')).toHaveText(['Abrir consulta']);

  await panel.getByRole('button', { name: 'Abrir consulta' }).click();
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(page.getByLabel('Paciente')).toHaveValue('Pedro Martins Souza');
  await expect(banner(page)).toContainText(BANNER);
  expect(turns.requests).toHaveLength(2);
});

test('a saved proposal sends origin with edited and ends the conversation', async ({ page }) => {
  const { pedro } = await assistantMonday(page);
  const turns = await stubTurns(page, { proposal: pedro });
  const sent = bookings(page);

  await propose(page);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(new RegExp(`/semana\\?de=${THURSDAY}$`));
  expect(sent).toHaveLength(1);
  expect(sent[0]?.origin).toEqual({ kind: 'assistant', edited: false });
  expect(sent[0]?.patientName).toBe('Pedro Martins');
  await expect(conversation(page)).toHaveCount(0);
  if (!isDesktop()) {
    await bar(page).click();
    await expect(requestBox(page)).toHaveValue('');
    await expect(conversation(page).locator('.thread')).toHaveCount(0);
    await conversation(page).getByRole('button', { name: 'Fechar' }).click();
  }

  // Edited: the length changed before saving.
  turns.answer({ proposal: { ...pedro, localStart: '17:00' } });
  await propose(page, 'Marcar Pedro Martins quinta às 17h no Odonto Centro');
  await page.getByLabel('Duração').selectOption('45');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(new RegExp(`/semana\\?de=${THURSDAY}$`));
  expect(sent[1]?.origin).toEqual({ kind: 'assistant', edited: true });
});

test('a proposal saved twice ends the conversation at the repeat', async ({ page }) => {
  phoneOnly();
  const { who, pedro } = await assistantMonday(page);
  await stubTurns(page, { proposal: pedro });
  await propose(page);
  // The first send landed; its answer never came back.
  const draft = await storedDraft(page);
  await asOwner((client) =>
    client.query(
      `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
         local_date, local_start, duration_minutes)
       values ($1, $2, $3, $4, 'Pedro Martins', $5, '15:00', 60)`,
      [randomUUID(), who.tenantId, draft?.submissionId, pedro.workplaceId, THURSDAY],
    ),
  );
  const sent = bookings(page);

  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Essa consulta já estava salva' })).toBeVisible();
  expect(sent[0]?.origin).toEqual({ kind: 'assistant', edited: false });
  await page.getByRole('button', { name: 'Ver na agenda' }).click();
  await expect(page).toHaveURL(new RegExp(`/semana\\?de=${THURSDAY}$`));
  await bar(page).click();
  await expect(requestBox(page)).toHaveValue('');
  await expect(conversation(page).locator('.thread')).toHaveCount(0);
});

test('a booking from the form sends no origin', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  const sent = bookings(page);
  await open(page);
  await page.getByRole('link', { name: 'Agendar', exact: true }).click();
  await page.getByLabel('Paciente').fill('Fernanda Dias');
  await page.getByLabel('Início').fill('18:00');
  await expect(banner(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(sent).toHaveLength(1);
  expect(sent[0]).not.toHaveProperty('origin');
});

test("a reload keeps the proposal's form, banner and origin", async ({ page }) => {
  phoneOnly();
  const { pedro } = await assistantMonday(page);
  await stubTurns(page, { proposal: pedro });
  await propose(page);
  await expect(banner(page).getByRole('button', { name: 'Ver conversa' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
  await expect(page.getByLabel('Paciente')).toHaveValue('Pedro Martins');
  await pressed(page, 'Qui, 3 dez');
  await expect(page.getByLabel('Início')).toHaveValue('15:00');
  await pressed(page, 'Odonto Centro');
  await expect(banner(page)).toContainText(BANNER);
  await expect(banner(page).getByRole('button', { name: 'Ver conversa' })).toHaveCount(0);
  expect((await storedDraft(page))?.proposal).toEqual(pedro);

  const sent = bookings(page);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(new RegExp(`/semana\\?de=${THURSDAY}$`));
  expect(sent[0]?.origin).toEqual({ kind: 'assistant', edited: false });
});

test('a typed draft in the tab asks before the proposal replaces it', async ({ page }) => {
  const { pedro } = await assistantMonday(page);
  await stubTurns(page, { proposal: pedro });
  const sheet = unsaved(page);

  await leaveDraft(page, { name: 'Fernanda Dias', start: '14:30' });
  await propose(page);
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading')).toHaveText('Você tem uma consulta sem salvar');
  // Its layer sits above the form and the agenda.
  await expect(sheet.locator('..')).toHaveCSS('z-index', '20');
  await expect(sheet.getByText(/O que fazer com ela\?$/)).toHaveText(
    'Fernanda Dias · Hoje, 14:30 – 15:30 · Clínica Bela Vista. O que fazer com ela?',
  );
  await expect(sheet.getByRole('button')).toHaveText([
    'Trocar pela do pedido',
    'Continuar com Fernanda Dias',
  ]);
  await expect(sheet.getByText(/^Se trocar, /)).toHaveText(
    'Se trocar, a de Fernanda Dias é descartada. Se continuar, o pedido fica no assistente.',
  );
  if (isDesktop()) {
    // Alone over the agenda.
    await expect(page.getByLabel('Paciente')).toBeHidden();
  } else {
    // Over the dimmed form, which shows the draft.
    await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
    await expect(page.getByLabel('Paciente')).toBeVisible();
  }

  // No start typed.
  await sheet.getByRole('button', { name: 'Continuar com Fernanda Dias' }).click();
  await page.getByLabel('Início').fill('');
  await page.goBack();
  await propose(page);
  await expect(sheet.getByText(/O que fazer com ela\?$/)).toHaveText(
    'Fernanda Dias · Hoje · Clínica Bela Vista. O que fazer com ela?',
  );

  // Only a phone typed.
  await sheet.getByRole('button', { name: 'Continuar com Fernanda Dias' }).click();
  await page.getByLabel('Paciente').fill('');
  await page.getByLabel('Telefone').fill('(11) 90000-0005');
  await page.goBack();
  await propose(page);
  await expect(sheet.getByText(/O que fazer com ela\?$/)).toHaveText(
    'Consulta sem nome · Hoje · Clínica Bela Vista. O que fazer com ela?',
  );
  await expect(sheet.getByRole('button')).toHaveText([
    'Trocar pela do pedido',
    'Continuar com ela',
  ]);
  await expect(sheet.getByText(/^Se trocar, /)).toHaveText(
    'Se trocar, ela é descartada. Se continuar, o pedido fica no assistente.',
  );
});

test('Trocar pela do pedido replaces the draft with the proposal', async ({ page }) => {
  phoneOnly();
  const { pedro } = await assistantMonday(page);
  await stubTurns(page, { proposal: pedro });
  await leaveDraft(page, { name: 'Fernanda Dias', start: '14:30' });
  const earlier = await storedDraft(page);

  await propose(page);
  await unsaved(page).getByRole('button', { name: 'Trocar pela do pedido' }).click();
  await expect(unsaved(page)).toHaveCount(0);
  await expect(page.getByLabel('Paciente')).toHaveValue('Pedro Martins');
  await pressed(page, 'Qui, 3 dez');
  await pressed(page, 'Odonto Centro');
  await expect(banner(page)).toContainText(BANNER);
  const now = await storedDraft(page);
  expect(now?.proposal).toEqual(pedro);
  expect(now?.patientName).toBe('Pedro Martins');
  expect(now?.submissionId).not.toBe(earlier?.submissionId);
});

test('Continuar keeps the draft and the proposal stays in the conversation', async ({ page }) => {
  phoneOnly();
  const { pedro } = await assistantMonday(page);
  const turns = await stubTurns(page, { proposal: pedro });
  await leaveDraft(page, { name: 'Fernanda Dias', start: '14:30' });
  const earlier = await storedDraft(page);

  await propose(page);
  await unsaved(page).getByRole('button', { name: 'Continuar com Fernanda Dias' }).click();
  await expect(unsaved(page)).toHaveCount(0);
  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  await expect(page.getByLabel('Início')).toHaveValue('14:30');
  await expect(banner(page)).toHaveCount(0);
  expect(await storedDraft(page)).toEqual(earlier);

  await page.goBack();
  await bar(page).click();
  const panel = conversation(page);
  await expect(panel.getByText('Consulta pronta para conferir.')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Abrir consulta' })).toBeVisible();
  expect(turns.requests).toHaveLength(1);
});

test("the form's close button returns to the conversation", async ({ page }) => {
  const { pedro } = await assistantMonday(page);
  const turns = await stubTurns(page, { proposal: pedro });
  await propose(page);

  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page).toHaveURL(/\/$/);
  const panel = conversation(page);
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Abrir consulta' })).toBeVisible();
  expect(await storedDraft(page)).toBeNull();

  await panel.getByRole('button', { name: 'Abrir consulta' }).click();
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(page.getByLabel('Paciente')).toHaveValue('Pedro Martins');
  await expect(banner(page)).toContainText(BANNER);
  expect(turns.requests).toHaveLength(1);
});

test("saving an earlier proposal's draft keeps the other conversation", async ({ page }) => {
  phoneOnly();
  const { pedro } = await assistantMonday(page);
  const later = { ...pedro, localStart: '17:00' };
  const turns = await stubTurns(page, { proposal: pedro }, { proposal: later });

  // Proposal A in the form; a reload ends its conversation and keeps the draft with its mark.
  await propose(page);
  await page.reload();
  await expect(banner(page)).toContainText(BANNER);
  await page.goto('/');

  // Proposal B, with A's draft kept.
  await propose(page, 'Marcar Pedro Martins quinta às 17h no Odonto Centro');
  await unsaved(page).getByRole('button', { name: 'Continuar com Pedro Martins' }).click();
  await expect(page.getByLabel('Início')).toHaveValue('15:00');
  const sent = bookings(page);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(new RegExp(`/semana\\?de=${THURSDAY}$`));
  expect(sent[0]?.origin).toEqual({ kind: 'assistant', edited: false });
  expect(sent[0]?.localStart).toBe('15:00');

  // B is still in the assistant, as the sheet promised.
  await bar(page).click();
  const panel = conversation(page);
  await expect(panel.getByText('Consulta pronta para conferir.')).toBeVisible();
  await expect(panel.locator('.thread__sub')).toHaveText(
    'Quinta, 3 dez · 17:00 – 18:00 · Odonto Centro',
  );
  await expect(panel.getByRole('button', { name: 'Abrir consulta' })).toBeVisible();
  expect(turns.requests).toHaveLength(2);
});
