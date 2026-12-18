import type { Page } from '@playwright/test';
import { open } from '../e2e/agenda-support.js';
import {
  assistantMonday,
  bar,
  conversation,
  julianas,
  replyBox,
  replySend,
  requestBox,
  rochaToFriday,
  stubTurns,
  THURSDAY,
} from '../e2e/assistant-support.js';
import { expect, isDesktop, test } from '../e2e/support.js';
import { shoot } from './shoot.js';

// The assistant's states (assistant-screens 03-13, 15-17), on the captures' Monday at 10:20, with
// its endpoint stubbed as the e2e tests stub it. Names and messages are invented (D4).

const WRITTEN = 'Marcar Pedro Martins quinta às 15h no Odonto Centro';
const PASTED =
  'Oi doutora! Consegue me encaixar na quinta à tarde? Umas 15h. É a revisão do aparelho';
const MOVE = 'Remarcar a Juliana de quinta para sexta, mesmo horário';
const CANCEL = 'Oi, aqui é a Juliana. Vou precisar desmarcar a de quinta, desculpa';
const TERESA = 'Oi, aqui é a Teresa. Vou precisar desmarcar a de amanhã, desculpa';

/** Opens Hoje and, on the phone, the box; the desktop's box is the bar itself. */
async function openBox(page: Page): Promise<void> {
  await open(page);
  if (!isDesktop()) {
    await bar(page).click();
  }
  await requestBox(page).focus();
}

/** Pastes `text` into the empty box, as from WhatsApp. */
async function paste(page: Page, text: string): Promise<void> {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await openBox(page);
  await page.evaluate((value) => navigator.clipboard.writeText(value), text);
  await page.keyboard.press('ControlOrMeta+V');
  await expect(requestBox(page)).toHaveValue(text);
}

/** Sends what the box holds; a proposal closes the conversation as its screen opens. */
async function send(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
}

async function write(page: Page, text: string): Promise<void> {
  await openBox(page);
  await requestBox(page).fill(text);
  await send(page);
}

// The line over a form the assistant filled in: "Preenchido pelo assistente." or "Remarcação pedida".
const banner = (page: Page) =>
  page
    .getByRole('dialog')
    .getByText(/\. Confira e salve\.$/)
    .locator('..');

test('Aberto', async ({ page }) => {
  await assistantMonday(page);
  await openBox(page);

  await shoot(page, 'assistente-aberto');
});

test('Colando', async ({ page }) => {
  await assistantMonday(page);
  await paste(page, PASTED);

  await shoot(page, 'assistente-colando');
});

test('Lendo', async ({ page }) => {
  await assistantMonday(page);
  await stubTurns(page, { held: { question: 'workplaceId' } });
  await write(page, WRITTEN);
  await expect(conversation(page).getByText('Lendo o pedido', { exact: true })).toBeVisible();

  await shoot(page, 'assistente-lendo');
});

test('Pergunta', async ({ page }) => {
  const { who } = await assistantMonday(page);
  await stubTurns(page, { question: 'workplaceId', choices: who.workplaces.map((w) => w.id) });
  await write(page, 'Marcar Pedro Martins quinta às 15h');
  await expect(conversation(page).locator('.thread__question')).toHaveText('Em qual local?');

  await shoot(page, 'assistente-pergunta');
});

test('Resposta', async ({ page }) => {
  const { who } = await assistantMonday(page);
  await stubTurns(
    page,
    { question: 'workplaceId', choices: who.workplaces.map((w) => w.id) },
    { question: 'patientName' },
    { held: 'nothing' },
  );
  await paste(page, PASTED);
  await send(page);
  const panel = conversation(page);
  await panel.getByRole('button', { name: 'Odonto Centro', exact: true }).click();
  await expect(panel.locator('.thread__question').last()).toHaveText('Qual o nome do paciente?');
  await replyBox(page).fill('Pedro Martins');
  await replySend(page).click();
  await expect(panel.locator('.thread__mine')).toHaveCount(2);

  await shoot(page, 'assistente-resposta');
});

test('Agendar', async ({ page }) => {
  const { pedro } = await assistantMonday(page);
  await stubTurns(page, { proposal: { ...pedro, patientPhone: '11987654321' } });
  await write(page, WRITTEN);
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(page.getByLabel('Paciente')).toHaveValue('Pedro Martins');
  await expect(banner(page)).toBeVisible();

  await shoot(page, 'assistente-agendar');
});

test('Substituir', async ({ page }) => {
  const { pedro } = await assistantMonday(page);
  await stubTurns(page, { proposal: pedro });
  // A booking typed and left in the tab.
  await open(page);
  await page.getByRole('link', { name: 'Agendar', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
  await page.getByLabel('Paciente').fill('Fernanda Dias');
  await page.getByLabel('Início').fill('14:30');
  await page.goBack();
  await write(page, WRITTEN);
  await expect(
    page.getByRole('alertdialog', { name: 'Você tem uma consulta sem salvar' }),
  ).toBeVisible();

  await shoot(page, 'assistente-substituir');
});

test('Várias', async ({ page }) => {
  const week = await assistantMonday(page);
  const { rocha, moraes } = await julianas(page, week);
  await stubTurns(page, {
    question: 'appointmentId',
    choices: [rocha.id, moraes.id],
    appointments: [rocha, moraes],
  });
  await write(page, MOVE);
  await expect(conversation(page).locator('.thread__card')).toHaveCount(2);

  await shoot(page, 'assistente-varias');
});

test('Nenhuma', async ({ page }) => {
  await assistantMonday(page);
  await stubTurns(page, { question: 'appointmentId', choices: [] });
  await paste(page, TERESA);
  await send(page);
  await expect(
    conversation(page).getByRole('button', { name: 'Procurar na agenda' }),
  ).toBeVisible();

  await shoot(page, 'assistente-nenhuma');
});

test('Editar', async ({ page }) => {
  const week = await assistantMonday(page);
  const { rocha } = await julianas(page, week);
  await stubTurns(page, { change: rochaToFriday(rocha) });
  await write(page, MOVE);
  await expect(page).toHaveURL(new RegExp(`/consulta/${rocha.id}/editar\\?dia=${THURSDAY}$`));
  await expect(page.getByLabel('Paciente')).toHaveValue('Juliana Rocha');
  await expect(banner(page)).toBeVisible();

  await shoot(page, 'assistente-editar');
});

test('Cancelar', async ({ page }) => {
  const week = await assistantMonday(page);
  const { rocha } = await julianas(page, week);
  await stubTurns(page, {
    change: { kind: 'cancel', appointmentId: rocha.id, localDate: THURSDAY },
  });
  await write(page, CANCEL);
  await expect(page.getByRole('button', { name: 'Não é esta' })).toBeVisible();

  await shoot(page, 'assistente-cancelar');
});

test('Nada', async ({ page }) => {
  await assistantMonday(page);
  await stubTurns(page, 'nothing');
  await paste(page, 'Obrigado, doutora! Até quinta');
  await send(page);
  await expect(
    conversation(page).getByRole('button', { name: 'Fazer outro pedido' }),
  ).toBeVisible();

  await shoot(page, 'assistente-nada');
});

test('Indisponível', async ({ page }) => {
  await assistantMonday(page);
  await stubTurns(page, { status: 503 });
  await write(page, WRITTEN);
  await expect(conversation(page).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();

  await shoot(page, 'assistente-indisponivel');
});

test('Limite', async ({ page }) => {
  await assistantMonday(page);
  await stubTurns(page, { status: 429 });
  await paste(page, PASTED);
  await send(page);
  await expect(conversation(page).locator('.thread__alert-title')).toHaveText(
    'O assistente já leu muitos pedidos hoje.',
  );

  await shoot(page, 'assistente-limite');
});
