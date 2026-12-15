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

const cards = (page: Page) => conversation(page).locator('.thread__card');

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
  await expect(cards(page).nth(0).locator('.thread__dot')).toHaveCSS(
    'background-color',
    'rgb(201, 138, 0)',
  );
  await expect(cards(page).nth(1).locator('.thread__dot')).toHaveCSS(
    'background-color',
    'rgb(124, 92, 255)',
  );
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

  await expect(conversation(page).locator('.thread__bubble').last()).toHaveText(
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
