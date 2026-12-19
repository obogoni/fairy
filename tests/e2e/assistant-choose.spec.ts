import type { Page } from '@playwright/test';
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

/** Sends `text` from Hoje and waits for the conversation. */
async function send(page: Page, text: string): Promise<void> {
  await open(page);
  if (!isDesktop()) {
    await bar(page).click();
  }
  await requestBox(page).fill(text);
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
}

const cards = (page: Page) => conversation(page).getByRole('list').getByRole('button');

test('MC-23 several matches show Qual consulta? with one card each', async ({ page }) => {
  const week = await assistantMonday(page);
  const { rocha, moraes } = await julianas(page, week);
  const turns = await stubTurns(page, {
    question: 'appointmentId',
    choices: [rocha.id, moraes.id],
    appointments: [rocha, moraes],
  });

  await send(page, MOVE);

  const thread = conversation(page);
  await expect(thread.getByText('Qual consulta?')).toBeVisible();
  await expect(thread.getByText('Encontrei duas com esse nome.')).toBeVisible();
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).nth(0)).toHaveText(/^Juliana RochaQuinta, 3 dez · 11:30Odonto Centro$/);
  await expect(cards(page).nth(1)).toHaveText(
    /^Juliana MoraesQuinta, 3 dez · 16:00Clínica Bela Vista$/,
  );
  await expect(cards(page).nth(0).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    'rgb(201, 138, 0)',
  );
  await expect(cards(page).nth(1).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    'rgb(124, 92, 255)',
  );
  // css-lint 6-8: Siso indigo text, an 8 px dot in a card, and a label hidden in a 1 px clipped box.
  await expect(cards(page).nth(0)).toHaveCSS('color', 'rgb(42, 30, 92)');
  await expect(cards(page).nth(0).getByTestId('workplace-dot')).toHaveCSS('width', '8px');
  await expect(cards(page).nth(0).getByTestId('workplace-dot')).toHaveCSS('height', '8px');
  const replyLabel = thread.locator('label[for="resposta"]');
  await expect(replyLabel).toHaveCSS('width', '1px');
  await expect(replyLabel).toHaveCSS('height', '1px');
  await expect(replyLabel).toHaveCSS('clip-path', 'inset(50%)');
  await expect(thread.getByLabel('Sua resposta')).toHaveAttribute(
    'placeholder',
    'Ou escreva a resposta',
  );
  expect(turns.refused).toEqual([]);
});

test('MC-24 a tapped card sends its id and shows as the dentist answer', async ({ page }) => {
  const week = await assistantMonday(page);
  const { rocha, moraes } = await julianas(page, week);
  const turns = await stubTurns(
    page,
    { question: 'appointmentId', choices: [rocha.id, moraes.id], appointments: [rocha, moraes] },
    { held: { change: rochaToFriday(rocha) } },
  );
  await send(page, MOVE);

  await cards(page).nth(0).click();

  await expect(conversation(page).getByTestId('dentist-line').last()).toHaveText(
    'Você: Juliana Rocha · Qui, 3 dez · 11:30',
  );
  await expect.poll(() => turns.requests.length).toBe(2);
  expect(turns.requests[1]?.message).toEqual({ choice: rocha.id });
  expect(turns.requests[1]?.transcript.at(-1)).toEqual({
    role: 'assistant',
    question: { field: 'appointmentId', choices: [rocha.id, moraes.id] },
  });
  turns.release();
  await expect(page).toHaveURL(new RegExp(`/consulta/${rocha.id}/editar\\?dia=${THURSDAY}$`));
  expect(turns.refused).toEqual([]);
});

const NO_MATCH =
  'Não encontrei consulta marcada com esse nome nas próximas 6 semanas. Escreva o nome como está na agenda.';
const TERESA = 'Oi, aqui é a Teresa. Vou precisar desmarcar a de amanhã, desculpa';

test('MC-25 no match asks for the name as written in the agenda', async ({ page }) => {
  await assistantMonday(page);
  const turns = await stubTurns(page, { question: 'appointmentId', choices: [] });

  await send(page, TERESA);

  const thread = conversation(page);
  await expect(thread.getByText('Qual consulta?')).toBeVisible();
  await expect(thread.getByText(NO_MATCH)).toBeVisible();
  await expect(thread.getByRole('button', { name: 'Procurar na agenda' })).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await expect(thread.getByLabel('Sua resposta')).toHaveAttribute(
    'placeholder',
    'Nome do paciente',
  );
  expect(turns.refused).toEqual([]);
});

test('MC-26 Nenhuma destas asks for the name without a turn, and the name answers the cards', async ({
  page,
}) => {
  const week = await assistantMonday(page);
  const { rocha, moraes } = await julianas(page, week);
  const turns = await stubTurns(
    page,
    { question: 'appointmentId', choices: [rocha.id, moraes.id], appointments: [rocha, moraes] },
    { held: { question: 'appointmentId', choices: [] } },
  );
  await send(page, MOVE);
  await expect(cards(page)).toHaveCount(2);

  await conversation(page).getByRole('button', { name: 'Nenhuma destas' }).click();

  const thread = conversation(page);
  await expect(cards(page)).toHaveCount(0);
  await expect(thread.getByRole('button', { name: 'Nenhuma destas' })).toHaveCount(0);
  await expect(thread.getByText(NO_MATCH)).toBeVisible();
  await expect(thread.getByLabel('Sua resposta')).toHaveAttribute(
    'placeholder',
    'Nome do paciente',
  );
  expect(turns.requests).toHaveLength(1);

  await thread.getByLabel('Sua resposta').fill('Juliana Lima');
  await thread.getByRole('button', { name: 'Enviar resposta' }).click();
  await expect.poll(() => turns.requests.length).toBe(2);
  expect(turns.requests[1]?.message).toEqual({ text: 'Juliana Lima' });
  expect(turns.requests[1]?.transcript).toEqual([
    { role: 'dentist', text: MOVE },
    { role: 'assistant', question: { field: 'appointmentId', choices: [rocha.id, moraes.id] } },
  ]);
  turns.release();
  expect(turns.refused).toEqual([]);
});

test('MC-27 Procurar na agenda shows the week and keeps the conversation', async ({ page }) => {
  await assistantMonday(page);
  await stubTurns(page, { question: 'appointmentId', choices: [] });
  await send(page, TERESA);

  await conversation(page).getByRole('button', { name: 'Procurar na agenda' }).click();

  await expect(page).toHaveURL(/\/semana$/);
  await expect(conversation(page)).toBeHidden();
  if (!isDesktop()) {
    await bar(page).click();
    await expect(conversation(page).getByText(NO_MATCH)).toBeVisible();
    await expect(conversation(page).getByText(TERESA)).toBeVisible();
  }
});
