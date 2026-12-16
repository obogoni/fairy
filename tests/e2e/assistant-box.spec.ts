import { open } from './agenda-support.js';
import {
  assistantMonday,
  bar,
  conversation,
  replyBox,
  replySend,
  requestBox,
  sendRequest,
  stubTurns,
} from './assistant-support.js';
import { desktopOnly, expect, isDesktop, phoneOnly, test } from './support.js';

const HELP =
  'Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente.';
/** The desktop's help line, with the print by Ctrl+V (capture 21). */
const HELP_DESKTOP =
  'Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente ou um print com Ctrl+V.';
const PASTED =
  'Oi doutora! Consegue me encaixar na quinta à tarde? Umas 15h. É a revisão do aparelho';
const WRITTEN = 'Marcar Pedro Martins quinta às 15h';

const enviar = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: 'Enviar', exact: true });

/** Puts `text` on the clipboard, as copying from WhatsApp would. */
async function copy(page: import('@playwright/test').Page, text: string): Promise<void> {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate((value) => navigator.clipboard.writeText(value), text);
}

test('the phone bar and its plus on Hoje and Semana', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);

  for (const path of ['/', '/semana']) {
    await open(page, path);
    await expect(bar(page)).toBeVisible();
    await expect(bar(page)).toContainText('Peça ao assistente');
    await expect(bar(page)).toContainText('Escreva ou cole do WhatsApp');
    await expect(bar(page).locator('.assistant-mark')).toBeVisible();
    // The bar's image button (FRY-44 ends AD-033), and no floating "Agendar" any more.
    await expect(page.getByRole('button', { name: /print|imagem/i })).toHaveCount(1);
    await expect(page.locator('.fab')).toHaveCount(0);

    const plus = page.getByRole('link', { name: 'Agendar', exact: true });
    await expect(plus).toBeVisible();
    await expect(plus).toHaveText('');
    await plus.click();
    await expect(page).toHaveURL(/\/agendar$/);
    await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
    await page.getByRole('button', { name: 'Fechar' }).click();
    await expect(page).toHaveURL(path === '/' ? /\/$/ : /\/semana$/);
  }
});

test('the bar opens the empty box', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  await open(page);

  await bar(page).click();
  const sheet = conversation(page);
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { name: 'Assistente' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Fechar' })).toBeVisible();
  const box = requestBox(page);
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('');
  await expect(box).toHaveAttribute(
    'placeholder',
    'Ex.: marcar Pedro na quinta às 15h no Odonto Centro',
  );
  await expect(sheet.getByText(HELP, { exact: true })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Colar mensagem' })).toBeVisible();
  await expect(enviar(page)).toBeDisabled();
  await expect(
    sheet.getByText('O assistente preenche a consulta. Nada é salvo sem você.', { exact: true }),
  ).toBeVisible();
  // Screenshots (FRY-44) ends AD-033: "Anexar print" is in the box, as capture 03 draws it.
  await expect(sheet.getByText('Anexar print')).toHaveCount(1);
  await expect(sheet.getByRole('button', { name: /print|imagem/i })).toHaveCount(1);

  await sheet.getByRole('button', { name: 'Fechar' }).click();
  await expect(sheet).toHaveCount(0);
});

test('the desktop bar under the header shows its help line on focus', async ({ page }) => {
  desktopOnly();
  await assistantMonday(page);
  await open(page);

  const box = requestBox(page);
  await expect(box).toBeVisible();
  await expect(box).toHaveAttribute(
    'placeholder',
    'Peça ao assistente. Ex.: marcar Pedro na quinta às 15h no Odonto Centro',
  );
  await expect(enviar(page)).toBeVisible();
  // The bar's image button (FRY-44 ends AD-033), as capture 21 draws it.
  await expect(page.getByRole('button', { name: /print|imagem/i })).toHaveCount(1);
  // Under the header, above today and the week.
  const header = await page.locator('.topbar').boundingBox();
  const field = await box.boundingBox();
  const todayPanel = await page.getByRole('complementary', { name: 'Hoje' }).boundingBox();
  expect(field?.y).toBeGreaterThan((header?.y ?? 0) + (header?.height ?? 0));
  expect((field?.y ?? 0) + (field?.height ?? 0)).toBeLessThan(todayPanel?.y ?? 0);

  await expect(page.getByText(HELP_DESKTOP, { exact: true })).toHaveCount(0);
  await box.focus();
  await expect(page.getByText(HELP_DESKTOP, { exact: true })).toBeVisible();
  // The help line names Ctrl+V for a print (FRY-44 ends AD-033).
  await expect(page.getByText(/Ctrl\+V/)).toHaveCount(1);
  // Only while the bar is empty (AD-037).
  await box.fill('Marcar');
  await expect(page.getByText(HELP_DESKTOP, { exact: true })).toHaveCount(0);
  await box.fill('');
  await expect(page.getByText(HELP_DESKTOP, { exact: true })).toBeVisible();
  await page.getByRole('complementary', { name: 'Hoje' }).click({ position: { x: 5, y: 5 } });
  await expect(page.getByText(HELP_DESKTOP, { exact: true })).toHaveCount(0);
});

test('Enviar is enabled for 1 to 4,000 characters', async ({ page }) => {
  await assistantMonday(page);
  const turns = await stubTurns(page, 'nothing');
  await open(page);
  if (!isDesktop()) {
    await bar(page).click();
  }
  const box = requestBox(page);
  const tooLong = page.getByText('Mensagem longa demais. Corte um pedaço antes de enviar.');

  await box.fill('');
  await expect(enviar(page)).toBeDisabled();
  await box.fill('   ');
  await expect(enviar(page)).toBeDisabled();
  await box.fill('obrigado');
  await expect(enviar(page)).toBeEnabled();
  await box.fill('a'.repeat(4000));
  await expect(enviar(page)).toBeEnabled();
  await expect(tooLong).toHaveCount(0);
  await box.fill('a'.repeat(4001));
  await expect(enviar(page)).toBeDisabled();
  await expect(tooLong).toBeVisible();
  // Enter in the desktop bar sends nothing either.
  await box.press('Enter');
  await box.fill(`  ${'a'.repeat(4000)}  `);
  await expect(enviar(page)).toBeEnabled();
  await expect(tooLong).toHaveCount(0);
  expect(turns.requests).toEqual([]);
});

test("Colar mensagem pastes the clipboard's text and marks it", async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { held: 'nothing' });
  await open(page);
  await copy(page, PASTED);

  await bar(page).click();
  const sheet = conversation(page);
  await sheet.getByRole('button', { name: 'Colar mensagem' }).click();
  await expect(requestBox(page)).toHaveValue(PASTED);
  await expect(sheet.getByText('Mensagem colada', { exact: true })).toBeVisible();
  await expect(
    sheet.getByText('Dá para acrescentar algo antes de enviar, como “é para a filha dela”.', {
      exact: true,
    }),
  ).toBeVisible();
  // "Print" beside a pasted message (FRY-44 ends AD-033), as capture 04 draws it.
  await expect(sheet.getByText('Print', { exact: true })).toHaveCount(1);
  await expect(enviar(page)).toBeEnabled();

  await enviar(page).click();
  await expect(sheet.locator('.thread__pasted')).toContainText('Mensagem colada');
  await expect(sheet.locator('.thread__pasted-text')).toHaveText(PASTED);
  expect(turns.requests).toEqual([{ transcript: [], message: { text: PASTED } }]);
});

test('a keyboard paste into an empty box marks it, and emptying the box unmarks it', async ({
  page,
}) => {
  await assistantMonday(page);
  await stubTurns(page, { held: 'nothing' });
  await open(page);
  await copy(page, PASTED);
  if (!isDesktop()) {
    await bar(page).click();
  }
  const box = requestBox(page);
  const mark = page.getByText('Mensagem colada', { exact: true });

  if (!isDesktop()) {
    await box.focus();
    await page.keyboard.press('ControlOrMeta+V');
    await expect(box).toHaveValue(PASTED);
    await expect(mark).toBeVisible();
    // Emptied: no longer pasted.
    await box.fill('');
    await expect(mark).toHaveCount(0);
    // A paste into a box that holds text is part of what the dentist writes.
    await box.fill('Marcar ');
    await box.press('End');
    await page.keyboard.press('ControlOrMeta+V');
    await expect(box).toHaveValue(`Marcar ${PASTED}`);
    await expect(mark).toHaveCount(0);
    await box.fill('');
    await box.focus();
    await page.keyboard.press('ControlOrMeta+V');
    await expect(mark).toBeVisible();
    await enviar(page).click();
    await expect(conversation(page).locator('.thread__pasted-text')).toHaveText(PASTED);
    return;
  }

  // The desktop bar draws no mark; the conversation shows the message as pasted.
  await box.focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(box).toHaveValue(PASTED);
  await box.fill('');
  await box.fill(WRITTEN);
  await box.press('Enter');
  await expect(conversation(page).locator('.thread__mine')).toHaveText(`Você: ${WRITTEN}`);
  await expect(conversation(page).locator('.thread__pasted')).toHaveCount(0);
  await page.keyboard.press('Escape');

  await box.focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(box).toHaveValue(PASTED);
  await box.press('Enter');
  await expect(conversation(page).locator('.thread__pasted-text')).toHaveText(PASTED);
  await expect(conversation(page).locator('.thread__pasted')).toContainText('Mensagem colada');
});

test('Colar mensagem with nothing to read only focuses the box', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  await open(page);
  const sheet = conversation(page);
  const box = requestBox(page);
  const colar = sheet.getByRole('button', { name: 'Colar mensagem' });

  // Permission refused.
  await page.context().clearPermissions();
  await bar(page).click();
  await colar.click();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('');
  await expect(sheet.getByText('Mensagem colada', { exact: true })).toHaveCount(0);
  await expect(sheet.getByText(HELP, { exact: true })).toBeVisible();

  // Empty, as an image-only clipboard reads.
  await copy(page, '');
  await sheet.getByRole('button', { name: 'Fechar' }).click();
  await bar(page).click();
  await colar.click();
  await expect(box).toBeFocused();
  await expect(box).toHaveValue('');
  await expect(sheet.getByText('Mensagem colada', { exact: true })).toHaveCount(0);
});

test('Enviar sends the request and shows it while reading', async ({ page }) => {
  await assistantMonday(page);
  const turns = await stubTurns(page, { held: { question: 'workplaceId' } });

  await sendRequest(page, WRITTEN);

  const panel = conversation(page);
  await expect(panel.locator('.thread__mine')).toHaveText(`Você: ${WRITTEN}`);
  await expect(panel.getByText('Lendo o pedido', { exact: true })).toBeVisible();
  await expect(
    panel.locator('.thread__reading').locator('..').locator('.assistant-mark'),
  ).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Preencher sem o assistente' })).toBeVisible();
  expect(turns.requests).toEqual([{ transcript: [], message: { text: WRITTEN } }]);
  if (isDesktop()) {
    // The bar empties and the conversation is a side panel over the week.
    await expect(requestBox(page)).toHaveValue('');
    const box = await panel.boundingBox();
    expect(box?.width).toBe(440);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBe(page.viewportSize()?.width);
    await expect(page.locator('.desk__week')).toBeVisible();
  }
  turns.release();
  await expect(panel.getByText('Em qual local?')).toBeVisible();
  expect(turns.refused).toEqual([]);
});

test('while a turn reads the reply box types but sends nothing', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { held: { question: 'patientName' } });
  await sendRequest(page, WRITTEN);

  await replyBox(page).fill('Pedro Martins');
  await expect(replyBox(page)).toHaveValue('Pedro Martins');
  await expect(replySend(page)).toBeDisabled();
  await replyBox(page).press('Enter');
  await expect(conversation(page).getByText('Lendo o pedido')).toBeVisible();
  expect(turns.requests).toHaveLength(1);

  turns.answer('nothing');
  turns.release();
  await expect(conversation(page).getByText('Qual o nome do paciente?')).toBeVisible();
  await expect(replyBox(page)).toHaveValue('Pedro Martins');
  await expect(replySend(page)).toBeEnabled();
  expect(turns.requests).toHaveLength(1);
});

test('the bar shows on Hoje and Semana only', async ({ page }) => {
  const { ids } = await assistantMonday(page);
  const theBar = () => (isDesktop() ? requestBox(page) : bar(page));

  await open(page, '/');
  await expect(theBar()).toBeVisible();
  await open(page, '/semana');
  await expect(theBar()).toBeVisible();
  await page.goto('/ajustes');
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  await expect(theBar()).toHaveCount(0);
  if (!isDesktop()) {
    await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=2026-11-30`);
    await expect(theBar()).toHaveCount(0);
    await page.goto('/cancelados?dia=2026-11-30');
    await expect(page.getByRole('heading', { name: 'Cancelados' })).toBeVisible();
    await expect(theBar()).toHaveCount(0);
    return;
  }
  // The desktop header's "+ Agendar" still opens the form.
  await open(page, '/');
  await page.getByRole('link', { name: 'Agendar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
});
