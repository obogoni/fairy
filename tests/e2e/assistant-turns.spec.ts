import type { Page } from '@playwright/test';
import { COLOURS, open, runClock } from './agenda-support.js';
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

const WRITTEN = 'Marcar Pedro Martins quinta às 15h';
const PASTED =
  'Oi doutora! Consegue me encaixar na quinta à tarde? Umas 15h. É a revisão do aparelho';
const UNAVAILABLE = 'O assistente não está disponível agora.';
const UNAVAILABLE_TEXT =
  'Seu pedido continua aqui. Tente de novo em alguns minutos ou agende pelo formulário.';

/** Pastes `text` into the empty request box, as from WhatsApp, and sends it. */
async function pasteRequest(page: Page, text: string): Promise<void> {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await page.evaluate((value) => navigator.clipboard.writeText(value), text);
  if (!isDesktop()) {
    await bar(page).click();
  }
  await requestBox(page).focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(requestBox(page)).toHaveValue(text);
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(conversation(page)).toBeVisible();
}

const choice = (page: Page, name: string) =>
  conversation(page).getByRole('button', { name, exact: true });

/** After "×", Escape or "Fazer outro pedido": the next request starts from an empty box. */
async function emptyBoxNext(page: Page): Promise<void> {
  await expect(conversation(page)).toHaveCount(0);
  if (isDesktop()) {
    await expect(requestBox(page)).toHaveValue('');
    return;
  }
  await bar(page).click();
  await expect(requestBox(page)).toHaveValue('');
  await expect(conversation(page).locator('.thread')).toHaveCount(0);
  await conversation(page).getByRole('button', { name: 'Fechar' }).click();
}

test('a question shows its choices and the reply box', async ({ page }) => {
  const { who } = await assistantMonday(page);
  const [bela, odonto, jardins] = who.workplaces.map((w) => w.id);
  const turns = await stubTurns(
    page,
    { question: 'workplaceId', choices: [bela ?? '', odonto ?? '', jardins ?? ''] },
    { question: 'localDate', choices: ['2026-11-30', '2026-12-01', '2026-12-07'] },
    { question: 'localStart', choices: ['15:00', '15:30'] },
    { question: 'durationMinutes', choices: ['45', '60'] },
    { question: 'patientName' },
  );
  await sendRequest(page, WRITTEN);
  const panel = conversation(page);

  const asked = panel.locator('.thread__assistant').last();
  await expect(asked.locator('.thread__question')).toHaveText('Em qual local?');
  await expect(asked.getByTestId('assistant-mark')).toBeVisible();
  const names = ['Clínica Bela Vista', 'Odonto Centro', 'Consultório Jardins'];
  await expect(asked.getByRole('button')).toHaveText(names);
  for (const [index, name] of names.entries()) {
    await expect(choice(page, name).locator('.thread__dot')).toHaveCSS(
      'background-color',
      COLOURS[index] ?? '',
    );
  }
  // css-lint 8 and 11: outside a card the dot keeps its 10 px; the mark is a round índigo disc.
  await expect(choice(page, 'Odonto Centro').locator('.thread__dot')).toHaveCSS('width', '10px');
  await expect(asked.getByTestId('assistant-mark')).toHaveCSS(
    'background-color',
    'rgb(42, 30, 92)',
  );
  await expect(asked.getByTestId('assistant-mark')).toHaveCSS('border-radius', '50%');
  await expect(asked.getByTestId('assistant-mark')).toHaveCSS('width', '32px');
  await expect(replyBox(page)).toHaveAttribute('placeholder', 'Ou escreva a resposta');
  // The arrow is active under a question (captures 06 and 24); an empty answer sends nothing.
  await expect(replySend(page)).toBeEnabled();
  await replySend(page).click();
  await expect(panel.locator('.thread__mine')).toHaveText([`Você: ${WRITTEN}`]);
  expect(turns.requests).toHaveLength(1);

  await choice(page, 'Odonto Centro').click();
  await expect(panel.locator('.thread__question').last()).toHaveText('Em qual dia?');
  await expect(panel.locator('.thread__assistant').last().getByRole('button')).toHaveText([
    'Hoje',
    'Amanhã',
    'Seg, 7 dez',
  ]);
  // Only the question being asked offers taps.
  await expect(choice(page, 'Odonto Centro')).toHaveCount(0);

  await choice(page, 'Seg, 7 dez').click();
  await expect(panel.locator('.thread__question').last()).toHaveText('Em qual horário?');
  await expect(panel.locator('.thread__assistant').last().getByRole('button')).toHaveText([
    '15:00',
    '15:30',
  ]);
  await choice(page, '15:00').click();
  await expect(panel.locator('.thread__question').last()).toHaveText('Quanto tempo de consulta?');
  await expect(panel.locator('.thread__assistant').last().getByRole('button')).toHaveText([
    '45 min',
    '60 min',
  ]);
  await choice(page, '45 min').click();
  await expect(panel.locator('.thread__question').last()).toHaveText('Qual o nome do paciente?');
  await expect(panel.locator('.thread__mine')).toHaveText([
    `Você: ${WRITTEN}`,
    'Você: Odonto Centro',
    'Você: Seg, 7 dez',
    'Você: 15:00',
    'Você: 45 min',
  ]);
  expect(turns.refused).toEqual([]);
});

test('a question without choices shows the reply box only', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  await stubTurns(page, { question: 'patientName' });
  await sendRequest(page, 'Marcar quinta às 15h no Odonto Centro');

  const panel = conversation(page);
  await expect(panel.locator('.thread__question')).toHaveText('Qual o nome do paciente?');
  await expect(panel.locator('.thread__choice')).toHaveCount(0);
  await expect(replyBox(page)).toBeVisible();
  await expect(replySend(page)).toBeVisible();
});

test('a choice and a typed answer are sent with the last transcript', async ({ page }) => {
  const { who } = await assistantMonday(page);
  const ids = who.workplaces.map((w) => w.id);
  const odonto = ids[1] ?? '';
  const turns = await stubTurns(
    page,
    { question: 'workplaceId', choices: ids },
    { question: 'patientName' },
    { held: 'nothing' },
  );
  await pasteRequest(page, PASTED);
  const panel = conversation(page);

  await choice(page, 'Odonto Centro').click();
  await expect(panel.locator('.thread__mine')).toHaveText(['Você: Odonto Centro']);
  await expect(panel.locator('.thread__question').last()).toHaveText('Qual o nome do paciente?');
  await replyBox(page).fill('Pedro Martins');
  await replySend(page).click();
  await expect(panel.locator('.thread__mine')).toHaveText([
    'Você: Odonto Centro',
    'Você: Pedro Martins',
  ]);
  await expect(replyBox(page)).toHaveValue('');

  const first = { role: 'dentist', text: PASTED };
  const place = { role: 'assistant', question: { field: 'workplaceId', choices: ids } };
  const name = { role: 'assistant', question: { field: 'patientName', choices: [] } };
  expect(turns.requests).toEqual([
    { transcript: [], message: { text: PASTED } },
    { transcript: [first, place], message: { choice: odonto } },
    {
      transcript: [first, place, { role: 'dentist', choice: odonto }, name],
      message: { text: 'Pedro Martins' },
    },
  ]);
  expect(turns.refused).toEqual([]);
});

test('nothing found offers another request and the form', async ({ page }) => {
  await assistantMonday(page);
  const turns = await stubTurns(page, 'nothing');
  await pasteRequest(page, 'Obrigado, doutora! Até quinta');
  const panel = conversation(page);

  const said = panel.locator('.thread__assistant');
  await expect(said.locator('.thread__question')).toHaveText(
    'Não encontrei um pedido de consulta nesta mensagem.',
  );
  await expect(said.locator('.thread__sub')).toHaveText(
    'Ela não pede para marcar, mudar ou cancelar.',
  );
  await expect(said.getByTestId('assistant-mark')).toBeVisible();
  await expect(panel.locator('.assist__foot').getByRole('button')).toHaveText([
    'Fazer outro pedido',
    'Agendar pelo formulário',
  ]);
  await expect(replyBox(page)).toHaveCount(0);

  await panel.getByRole('button', { name: 'Fazer outro pedido' }).click();
  if (isDesktop()) {
    await expect(conversation(page)).toHaveCount(0);
    await expect(requestBox(page)).toBeFocused();
    await expect(requestBox(page)).toHaveValue('');
  } else {
    await expect(conversation(page)).toBeVisible();
    await expect(requestBox(page)).toBeVisible();
    await expect(requestBox(page)).toHaveValue('');
    await expect(conversation(page).locator('.thread')).toHaveCount(0);
  }
  // The conversation ended: the next request starts with no transcript.
  await requestBox(page).fill(WRITTEN);
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(conversation(page).locator('.thread__mine')).toHaveText([`Você: ${WRITTEN}`]);
  expect(turns.requests.at(-1)).toEqual({ transcript: [], message: { text: WRITTEN } });
});

test('an unavailable assistant keeps the request and tries again', async ({ page }) => {
  await assistantMonday(page);
  const turns = await stubTurns(page);
  for (const answer of [{ status: 503 }, { status: 500 }, { status: 400 }, 'failed'] as const) {
    turns.answer(answer, { held: { question: 'workplaceId' } });
    const before = turns.requests.length;
    await sendRequest(page, WRITTEN);
    const panel = conversation(page);

    const alert = panel.locator('.thread__alert');
    await expect(alert.locator('.thread__alert-title'), JSON.stringify(answer)).toHaveText(
      UNAVAILABLE,
    );
    await expect(alert.locator('.thread__alert-body')).toHaveText(UNAVAILABLE_TEXT);
    await expect(panel.locator('.thread__mine')).toHaveText([`Você: ${WRITTEN}`]);
    await expect(panel.locator('.assist__foot').getByRole('button')).toHaveText([
      'Agendar pelo formulário',
      'Tentar de novo',
    ]);

    await panel.getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(panel.getByText('Lendo o pedido', { exact: true })).toBeVisible();
    await expect(alert).toHaveCount(0);
    expect(turns.requests.slice(before)).toEqual([
      { transcript: [], message: { text: WRITTEN } },
      { transcript: [], message: { text: WRITTEN } },
    ]);
    turns.release();
    await expect(panel.locator('.thread__question')).toHaveText('Em qual local?');
    await panel.getByRole('button', { name: 'Fechar' }).click();
  }

  // A failed answer to a question is sent again as it was, transcript included.
  const places = await placeIds(page);
  turns.answer({ question: 'workplaceId', choices: places }, { status: 503 }, 'nothing');
  await sendRequest(page, WRITTEN);
  const panel = conversation(page);
  await choice(page, 'Odonto Centro').click();
  await expect(panel.locator('.thread__alert-title')).toHaveText(UNAVAILABLE);
  const failed = turns.requests.at(-1);
  expect(failed?.message).toEqual({ choice: places[1] });
  expect(failed?.transcript).toHaveLength(2);
  await panel.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(panel.locator('.thread__question').last()).toHaveText(
    'Não encontrei um pedido de consulta nesta mensagem.',
  );
  expect(turns.requests.at(-1)).toEqual(failed);
  await expect(panel.locator('.thread__mine')).toHaveText([
    `Você: ${WRITTEN}`,
    'Você: Odonto Centro',
  ]);
});

/** The tenant's workplace ids, in creation order. */
async function placeIds(page: Page): Promise<string[]> {
  const list = (await (await page.request.get('/workplaces')).json()) as {
    workplaces: { id: string }[];
  };
  return list.workplaces.map((w) => w.id);
}

test('a turn with no answer in 35 seconds is unavailable', async ({ page }) => {
  phoneOnly();
  await runClock(page, '10:20');
  await assistantMonday(page, null);
  await stubTurns(page, 'hang');
  await sendRequest(page, WRITTEN);
  const panel = conversation(page);
  await expect(panel.getByText('Lendo o pedido', { exact: true })).toBeVisible();

  await page.clock.fastForward(34_900);
  await expect(panel.getByText('Lendo o pedido', { exact: true })).toBeVisible();
  await expect(panel.locator('.thread__alert')).toHaveCount(0);
  await page.clock.fastForward(200);
  await expect(panel.locator('.thread__alert-title')).toHaveText(UNAVAILABLE);
  await expect(panel.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
});

test('the daily cap keeps the request and offers the form only', async ({ page }) => {
  await assistantMonday(page);
  await stubTurns(page, { status: 429 });
  await pasteRequest(page, PASTED);
  const panel = conversation(page);

  const alert = panel.locator('.thread__alert');
  await expect(alert.locator('.thread__alert-title')).toHaveText(
    'O assistente já leu muitos pedidos hoje.',
  );
  await expect(alert.locator('.thread__alert-body')).toHaveText(
    'Ele volta amanhã. Seu pedido continua aqui, e o formulário funciona como sempre.',
  );
  await expect(alert).not.toContainText(/\d/);
  await expect(panel.locator('.thread__pasted-text')).toHaveText(PASTED);
  await expect(panel.locator('.assist__foot').getByRole('button')).toHaveText([
    'Agendar pelo formulário',
  ]);
});

test('a turn answered 401 signs out', async ({ page }) => {
  phoneOnly();
  await assistantMonday(page);
  const turns = await stubTurns(page, { status: 401 });
  await open(page);
  await bar(page).click();
  await requestBox(page).fill(WRITTEN);
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect.poll(() => turns.answered).toBe(1);

  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();
  await expect(conversation(page)).toHaveCount(0);
});

test('Agendar pelo formulário opens the form and keeps the conversation', async ({ page }) => {
  await assistantMonday(page);
  await stubTurns(page, { status: 503 });

  // A booking typed and left in the tab.
  await open(page);
  await page.getByRole('link', { name: 'Agendar', exact: true }).click();
  await page.getByLabel('Paciente').fill('Fernanda Dias');
  await page.goBack();

  await sendRequest(page, WRITTEN);
  await conversation(page).getByRole('button', { name: 'Agendar pelo formulário' }).click();
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  await expect(page.getByText('Preenchido pelo assistente. Confira e salve.')).toHaveCount(0);

  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page).toHaveURL(/\/$/);
  const panel = conversation(page);
  await expect(panel).toBeVisible();
  await expect(panel.locator('.thread__alert-title')).toHaveText(UNAVAILABLE);
  await expect(panel.locator('.thread__mine')).toHaveText([`Você: ${WRITTEN}`]);
});

test('Preencher sem o assistente abandons the turn', async ({ page }) => {
  phoneOnly();
  const { pedro } = await assistantMonday(page);
  const turns = await stubTurns(page, { held: { proposal: pedro } });
  await sendRequest(page, WRITTEN);

  await conversation(page).getByRole('button', { name: 'Preencher sem o assistente' }).click();
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(page.getByLabel('Paciente')).toHaveValue('');
  turns.release();
  await expect.poll(() => turns.answered).toBe(1);
  await expect(page.getByLabel('Paciente')).toHaveValue('');
  await expect(page.getByLabel('Início')).toHaveValue('');
  await expect(
    page
      .getByRole('dialog')
      .getByText(/\. Confira e salve\.$/)
      .locator('..'),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/\/agendar$/);

  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page).toHaveURL(/\/$/);
  await emptyBoxNext(page);
});

test('the close button and Escape end the conversation', async ({ page }) => {
  await assistantMonday(page);
  const turns = await stubTurns(page, { held: { question: 'patientName' } });

  await sendRequest(page, WRITTEN);
  await conversation(page).getByRole('button', { name: 'Fechar' }).click();
  turns.release();
  await expect.poll(() => turns.answered).toBe(1);
  await emptyBoxNext(page);

  turns.answer({ question: 'patientName' });
  await sendRequest(page, WRITTEN);
  await expect(conversation(page).locator('.thread__question')).toHaveText(
    'Qual o nome do paciente?',
  );
  await page.keyboard.press('Escape');
  await emptyBoxNext(page);
  if (!isDesktop()) {
    // Escape closes the empty box too.
    await bar(page).click();
    await page.keyboard.press('Escape');
    await expect(conversation(page)).toHaveCount(0);
  }
});

test('a new request from the desktop bar starts a new conversation', async ({ page }) => {
  desktopOnly();
  const { pedro } = await assistantMonday(page);
  const turns = await stubTurns(page, { proposal: pedro }, { question: 'workplaceId' });

  await open(page);
  await requestBox(page).fill(WRITTEN);
  await requestBox(page).press('Enter');
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(
    page
      .getByRole('dialog')
      .getByText(/\. Confira e salve\.$/)
      .locator('..'),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(conversation(page)).toHaveCount(0);

  await requestBox(page).fill('Remarcar a Ana para sexta');
  await requestBox(page).press('Enter');
  const panel = conversation(page);
  await expect(panel.locator('.thread__mine')).toHaveText(['Você: Remarcar a Ana para sexta']);
  await expect(panel.locator('.thread__question')).toHaveText('Em qual local?');
  expect(turns.requests.at(-1)).toEqual({
    transcript: [],
    message: { text: 'Remarcar a Ana para sexta' },
  });
  await expect(panel.getByRole('button', { name: 'Abrir consulta' })).toHaveCount(0);
});

test('the conversation is announced and works with the keyboard', async ({ page }) => {
  const { who, pedro } = await assistantMonday(page);
  const ids = who.workplaces.map((w) => w.id);
  const turns = await stubTurns(
    page,
    { question: 'workplaceId', choices: ids },
    { status: 503 },
    { held: { status: 503 } },
  );
  const announcer = page.getByTestId('announcer');
  await expect(announcer).toHaveAttribute('aria-live', 'polite');

  // The bar and Enviar, by keyboard.
  await open(page);
  if (isDesktop()) {
    await requestBox(page).focus();
    await page.keyboard.type(WRITTEN);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Enviar', exact: true })).toBeFocused();
  } else {
    await bar(page).focus();
    await page.keyboard.press('Enter');
    await expect(requestBox(page)).toBeFocused();
    await page.keyboard.type(WRITTEN);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Enviar', exact: true })).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(announcer).toHaveText('Em qual local?');

  // A choice by keyboard.
  const odonto = choice(page, 'Odonto Centro');
  for (
    let tab = 0;
    tab < 6 && !(await odonto.evaluate((e) => e === document.activeElement));
    tab++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(odonto).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(announcer).toHaveText(UNAVAILABLE);

  // The same failure again is announced again.
  const retry = conversation(page).getByRole('button', { name: 'Tentar de novo' });
  await retry.focus();
  await page.keyboard.press('Enter');
  await expect(announcer).toHaveText('');
  turns.release();
  await expect(announcer).toHaveText(UNAVAILABLE);

  // "×" by keyboard.
  const close = conversation(page).getByRole('button', { name: 'Fechar' });
  await close.focus();
  await page.keyboard.press('Enter');
  await expect(conversation(page)).toHaveCount(0);

  // The reply box by keyboard, and the hand-off announced.
  await stubTurns(page, { question: 'patientName' }, { proposal: pedro });
  await sendRequest(page, WRITTEN);
  await expect(announcer).toHaveText('Qual o nome do paciente?');
  await replyBox(page).focus();
  await page.keyboard.type('Pedro Martins');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(announcer).toHaveText('Preenchido pelo assistente. Confira e salve.');
});

test('nothing of the conversation is kept in storage or the address', async ({ page }) => {
  phoneOnly();
  const { who, pedro } = await assistantMonday(page);
  const ids = who.workplaces.map((w) => w.id);
  await stubTurns(
    page,
    { question: 'workplaceId', choices: ids },
    { question: 'patientName' },
    { proposal: pedro },
  );
  const request = 'Marcar uma revisão de aparelho na quinta às 15h';
  const said = [request, 'é o Pedro Martins', 'Em qual local?', 'Qual o nome do paciente?'];
  const kept = async () => {
    const stores = await page.evaluate(() =>
      [sessionStorage, localStorage].flatMap((store) =>
        Object.keys(store).map((key) => `${key}=${store.getItem(key) ?? ''}`),
      ),
    );
    return [...stores, decodeURIComponent(page.url())].join('\n');
  };

  await sendRequest(page, request);
  await choice(page, 'Odonto Centro').click();
  await expect(conversation(page).locator('.thread__question').last()).toHaveText(
    'Qual o nome do paciente?',
  );
  for (const text of said) {
    expect(await kept()).not.toContain(text);
  }
  await replyBox(page).fill('é o Pedro Martins');
  await replySend(page).click();
  await expect(page).toHaveURL(/\/agendar$/);
  // Nova consulta writes the draft once it has read the session and the workplaces.
  await expect(
    page
      .getByRole('dialog')
      .getByText(/\. Confira e salve\.$/)
      .locator('..'),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => sessionStorage.getItem('fairy.booking-draft')))
    .not.toBeNull();
  for (const text of said) {
    expect(await kept()).not.toContain(text);
  }
  const draft = await page.evaluate(() => sessionStorage.getItem('fairy.booking-draft'));
  expect(Object.keys(JSON.parse(draft ?? '{}') as object).sort()).toEqual(
    [
      'tenantId',
      'submissionId',
      'patientName',
      'patientPhone',
      'day',
      'localStart',
      'durationMinutes',
      'workplaceId',
      'proposal',
    ].sort(),
  );
  expect(Object.keys((JSON.parse(draft ?? '{}') as { proposal: object }).proposal).sort()).toEqual(
    [
      'patientName',
      'patientPhone',
      'workplaceId',
      'localDate',
      'localStart',
      'durationMinutes',
    ].sort(),
  );
});
