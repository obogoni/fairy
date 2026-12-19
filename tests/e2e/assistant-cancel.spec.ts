import type { Page } from '@playwright/test';
import { consulta, inWeek, open } from './agenda-support.js';
import {
  assistantMonday,
  bar,
  conversation,
  julianas,
  requestBox,
  stubTurns,
  THURSDAY,
} from './assistant-support.js';
import { cancelledMessage, patches } from './changes-support.js';
import { expect, isDesktop, test } from './support.js';

const CANCEL = 'Oi, aqui é a Juliana. Vou precisar desmarcar a de quinta, desculpa';
const NO_MATCH =
  'Não encontrei consulta marcada com esse nome nas próximas 6 semanas. Escreva o nome como está na agenda.';

const card = (page: Page) =>
  page.getByRole('region', { name: 'Pedido para cancelar esta consulta.' });

/** Sends `text` from Hoje; the proposal closes the conversation as the appointment opens. */
async function send(page: Page, text: string): Promise<void> {
  await open(page);
  if (!isDesktop()) {
    await bar(page).click();
  }
  await requestBox(page).fill(text);
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
}

async function proposeCancel(page: Page) {
  const week = await assistantMonday(page);
  const { rocha } = await julianas(page, week);
  const turns = await stubTurns(page, {
    change: { kind: 'cancel', appointmentId: rocha.id, localDate: THURSDAY },
  });
  await send(page, CANCEL);
  await expect(page).toHaveURL(new RegExp(`/consulta/${rocha.id}\\?dia=${THURSDAY}$`));
  return { rocha, turns };
}

test('MC-33 a cancel opens the appointment with the card at hand', async ({ page }) => {
  const { turns } = await proposeCancel(page);

  const screen = consulta(page);
  await expect(screen.getByRole('heading', { name: 'Juliana Rocha' })).toBeVisible();
  await expect(card(page)).toBeVisible();
  await expect(card(page).getByTestId('assistant-mark')).toBeVisible();
  await expect(card(page)).toContainText(
    'Confira o dia e o horário. O horário fica livre, e dá para desfazer.',
  );
  await expect(card(page).getByRole('button', { name: 'Cancelar consulta' })).toBeVisible();
  await expect(card(page).getByRole('button', { name: 'Não é esta' })).toBeVisible();
  expect(turns.refused).toEqual([]);
});

test("MC-34 under the card the screen is today's, without the list's Cancelar consulta", async ({
  page,
}) => {
  await proposeCancel(page);

  const screen = consulta(page);
  await expect(screen.getByRole('button', { name: 'Cancelar consulta' })).toHaveCount(1);
  await expect(
    screen.getByTestId('consulta-changes').getByRole('button', { name: 'Cancelar consulta' }),
  ).toHaveCount(0);
  await expect(screen.getByRole('link', { name: 'Mover para outro horário' })).toBeVisible();
  await expect(
    screen.getByRole('link', { name: 'Corrigir nome, telefone ou duração' }),
  ).toBeVisible();
  await expect(screen.getByRole('button', { name: /Faltou/ })).toBeVisible();
  await expect(screen.getByTestId('consulta-phone')).toHaveText('(11) 90000-0002');
  await expect(screen.getByRole('link', { name: /Ligar/ })).toBeVisible();
  await expect(screen.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
});

test("MC-35 the card's Cancelar consulta cancels with origin and offers the undo", async ({
  page,
}) => {
  const sent = patches(page);
  const { rocha } = await proposeCancel(page);

  await card(page).getByRole('button', { name: 'Cancelar consulta' }).click();

  await expect.poll(() => sent().length).toBe(1);
  expect(sent()[0]).toEqual({
    status: 'cancelled',
    overlapConfirmed: false,
    origin: { kind: 'assistant', edited: false },
  });
  await expect(cancelledMessage(page)).toContainText('Consulta de Juliana Rocha cancelada.');
  await expect(cancelledMessage(page).getByRole('button', { name: 'Desfazer' })).toBeVisible();
  await expect(page).not.toHaveURL(new RegExp(rocha.id));
});

test('MC-36 Não é esta reopens the conversation asking for the name', async ({ page }) => {
  const { turns } = await proposeCancel(page);
  turns.answer({ question: 'appointmentId', choices: [] });

  await card(page).getByRole('button', { name: 'Não é esta' }).click();

  await expect(page).toHaveURL(/\/$/);
  const thread = conversation(page);
  await expect(thread).toBeVisible();
  await expect(thread.getByText(NO_MATCH)).toBeVisible();
  await expect(thread.getByLabel('Sua resposta')).toHaveAttribute(
    'placeholder',
    'Nome do paciente',
  );

  await thread.getByLabel('Sua resposta').fill('Juliana Lima');
  await thread.getByRole('button', { name: 'Enviar resposta' }).click();
  await expect.poll(() => turns.requests.length).toBe(2);
  expect(turns.requests[1]).toEqual({
    transcript: [
      { role: 'dentist', text: CANCEL },
      { role: 'assistant', question: { field: 'appointmentId', choices: [] } },
    ],
    message: { text: 'Juliana Lima' },
  });
  expect(turns.refused).toEqual([]);
});

test('MC-37 the same appointment opened from the agenda shows no card', async ({ page }) => {
  await proposeCancel(page);
  await expect(card(page)).toBeVisible();

  // Back to the week inside the app, while the conversation still holds the cancel.
  await page.goBack();
  if (!isDesktop()) {
    await page.getByRole('link', { name: 'Semana' }).click();
  }
  await inWeek(page, 'Juliana Rocha').filter({ hasText: '11:30' }).last().click();

  await expect(consulta(page).getByRole('heading', { name: 'Juliana Rocha' })).toBeVisible();
  await expect(consulta(page)).toContainText('Quinta, 3 dez');
  await expect(card(page)).toHaveCount(0);
  await expect(
    consulta(page)
      .getByTestId('consulta-changes')
      .getByRole('button', { name: 'Cancelar consulta' }),
  ).toBeVisible();
});
