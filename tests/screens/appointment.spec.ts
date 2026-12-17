import type { Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { consulta, MONDAY, monday, open } from '../e2e/agenda-support.js';
import {
  cancelledMessage,
  editPathOf,
  editShown,
  endSession,
  setStatus,
} from '../e2e/changes-support.js';
import { asOwner, expect, openForm, test } from '../e2e/support.js';
import { shoot } from './shoot.js';

// The appointment, its form and their sheets (agenda-screens 08-17), on the captures' Monday at
// 10:20. Names and phones are invented (D4).

const sheet = (page: Page) => page.getByRole('dialog').last();

async function fill(page: Page, name: string, start: string): Promise<void> {
  await page.getByLabel('Paciente').fill(name);
  await page.getByLabel('Início').fill(start);
}

/** The draft the form keeps in the tab, with the submission id its next save sends. */
async function submissionOf(page: Page): Promise<string> {
  const raw = await page.evaluate(() => sessionStorage.getItem('fairy.booking-draft'));
  return (JSON.parse(raw ?? '{}') as { submissionId: string }).submissionId;
}

test('Consulta', async ({ page }) => {
  const { ids } = await monday(page);
  await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=${MONDAY}`);

  await shoot(page, 'consulta');
});

test('Agendar', async ({ page }) => {
  await monday(page);
  await open(page);
  await openForm(page);

  await shoot(page, 'agendar');
});

test('Sobreposição', async ({ page }) => {
  await monday(page);
  await open(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(
    sheet(page).getByRole('heading', { name: 'Esse horário já tem consulta' }),
  ).toBeVisible();

  await shoot(page, 'sobreposicao');
});

test('Já salvo', async ({ page }) => {
  const { who } = await monday(page);
  await open(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '17:00');
  // The first send landed, on Tuesday at 09:00 at Odonto Centro; its answer never came back.
  const submissionId = await submissionOf(page);
  await asOwner((client) =>
    client.query(
      `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
         local_date, local_start, duration_minutes)
       values ($1, $2, $3, $4, 'Fernanda Dias', '2026-12-01', '09:00', 60)`,
      [randomUUID(), who.tenantId, submissionId, who.workplaces[1]?.id],
    ),
  );
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(
    sheet(page).getByRole('heading', { name: 'Essa consulta já estava salva' }),
  ).toBeVisible();

  await shoot(page, 'ja-salvo');
});

test('Não confirmado', async ({ page }) => {
  await monday(page);
  await page.route('**/appointments', async (route) => {
    await (route.request().method() === 'POST' ? route.abort('connectionreset') : route.continue());
  });
  await open(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '17:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(
    sheet(page).getByRole('heading', { name: 'Não conseguimos confirmar o salvamento' }),
  ).toBeVisible();

  await shoot(page, 'nao-confirmado');
});

test('Sessão expirada', async ({ page }) => {
  const { who } = await monday(page);
  await open(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '17:00');
  await endSession(page, who);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(sheet(page).getByRole('heading', { name: 'Sua sessão terminou' })).toBeVisible();

  await shoot(page, 'sessao-expirada');
});

test('Editar', async ({ page }) => {
  const { ids } = await monday(page);
  await page.goto(editPathOf(ids['Juliana Rocha'] ?? ''));
  await editShown(page);
  await expect(page.getByLabel('Paciente')).toHaveValue('Juliana Rocha');

  await shoot(page, 'editar');
});

test('Cancelada', async ({ page }) => {
  const { ids } = await monday(page);
  await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=${MONDAY}`);
  await consulta(page).getByRole('button', { name: 'Cancelar consulta' }).click();
  await expect(cancelledMessage(page)).toBeVisible();

  await shoot(page, 'cancelada');
});

test('Cancelados', async ({ page }) => {
  const { ids } = await monday(page);
  await setStatus(page, ids['Juliana Rocha'] ?? '', 'cancelled');
  await setStatus(page, ids['Beatriz Alves'] ?? '', 'cancelled');
  // Not `open`: the phone's Cancelados has no tabs to wait for.
  await page.goto(`/cancelados?dia=${MONDAY}`);
  await expect(
    page.getByRole('button', { name: 'Desfazer o cancelamento de Beatriz Alves' }),
  ).toBeVisible();

  await shoot(page, 'cancelados');
});

test('Faltou', async ({ page }) => {
  const { ids } = await monday(page);
  await setStatus(page, ids['Carlos Lima'] ?? '', 'missed');
  await open(page, `/consulta/${ids['Carlos Lima'] ?? ''}?dia=${MONDAY}`);
  await expect(consulta(page).locator('.consulta__badge')).toHaveText('Faltou');

  await shoot(page, 'faltou');
});
