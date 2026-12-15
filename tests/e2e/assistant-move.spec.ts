import type { Page } from '@playwright/test';
import { localChips } from './changes-support.js';
import { open } from './agenda-support.js';
import {
  assistantMonday,
  bar,
  julianas,
  requestBox,
  rochaToFriday,
  stubTurns,
  THURSDAY,
} from './assistant-support.js';
import { expect, isDesktop, test } from './support.js';

const MOVE = 'Remarcar a Juliana de quinta para sexta, mesmo horário';
const BANNER = 'Remarcação pedida na mensagem. Confira e salve.';

const banner = (page: Page) => page.locator('.assisted');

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
  await expect(banner(page).locator('.assistant-mark')).toBeVisible();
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
  await expect(page.locator('.booking__summary')).toHaveText(
    'Era qui 3, 11:30 → agora sex 4, 11:30 · Odonto Centro',
  );
  await expect(form.getByRole('button', { name: 'Salvar alterações' })).toBeVisible();
  if (isDesktop()) {
    // The same centred dialog as the plain edit form, over the week.
    await expect(page.getByRole('dialog', { name: 'Editar consulta' })).toBeVisible();
  }
  expect(turns.refused).toEqual([]);
});
