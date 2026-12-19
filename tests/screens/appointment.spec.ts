import type { Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { consulta, hold, loader, MONDAY, monday, open } from '../e2e/agenda-support.js';
import { storedDraft } from '../e2e/assistant-support.js';
import {
  cancelledMessage,
  editPathOf,
  editShown,
  endSession,
  setStatus,
  tapFailure,
  tapRefused,
} from '../e2e/changes-support.js';
import { asOwner, expect, isDesktop, openForm, test } from '../e2e/support.js';
import { shoot } from './shoot.js';

// The appointment, its form and their sheets (agenda-screens 08-17), on the captures' Monday at
// 10:20. Names and phones are invented (D4).

const sheet = (page: Page) => page.getByRole('dialog').last();

async function fill(page: Page, name: string, start: string): Promise<void> {
  await page.getByLabel('Paciente').fill(name);
  await page.getByLabel('Início').fill(start);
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
  // The first send landed as typed; its answer never came back.
  const submissionId = (await storedDraft(page))?.submissionId;
  await asOwner((client) =>
    client.query(
      `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
         local_date, local_start, duration_minutes)
       values ($1, $2, $3, $4, 'Fernanda Dias', $5, '17:00', 60)`,
      [randomUUID(), who.tenantId, submissionId, who.workplaces[0]?.id, MONDAY],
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

test('Recusado', async ({ page }) => {
  await monday(page);
  await page.route('**/appointments', async (route) => {
    await (route.request().method() === 'POST'
      ? route.fulfill({
          status: 409,
          contentType: 'application/problem+json',
          body: JSON.stringify({
            type: 'workplace_archived',
            title: 'workplace_archived',
            status: 409,
          }),
        })
      : route.continue());
  });
  await open(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '17:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Não foi possível salvar. Confira os campos.')).toBeVisible();

  await shoot(page, 'recusado');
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

/** Cancels Juliana Rocha from her screen, then answers the undo's PATCH with `status`. */
async function undoAnswered(page: Page, status: number): Promise<void> {
  const { ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  await open(page, `/consulta/${id}?dia=${MONDAY}`);
  await consulta(page).getByRole('button', { name: 'Cancelar consulta' }).click();
  await expect(cancelledMessage(page)).toBeVisible();
  await page.route(`**/appointments/${id}`, async (route) => {
    await route.fulfill({
      status,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'error', title: 'Error', status }),
    });
  });
  await cancelledMessage(page).getByRole('button', { name: 'Desfazer' }).click();
}

// The toast's two other messages (FRY-71 criterion 4), so its conversion is proven on all three.
test('Desfazer não confirmado', async ({ page }) => {
  await undoAnswered(page, 500);
  await expect(
    page.getByRole('alert').getByRole('button', { name: 'Tentar de novo' }),
  ).toBeVisible();

  await shoot(page, 'desfazer-nao-confirmado');
});

test('Desfazer recusado', async ({ page }) => {
  await undoAnswered(page, 404);
  await expect(
    page.getByRole('alert').filter({ hasText: 'Esta consulta já tinha mudado.' }),
  ).toBeVisible();

  await shoot(page, 'desfazer-recusado');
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

// Neither state is drawn; each is pictured so Cancelados keeps its look through FRY-78.
test('Cancelados vazio', async ({ page }) => {
  await monday(page);
  await page.goto(`/cancelados?dia=${MONDAY}`);
  await expect(page.getByText('Nenhuma consulta cancelada neste dia.')).toBeVisible();

  await shoot(page, 'cancelados-vazio');
});

test('Cancelados carregando', async ({ page }) => {
  await monday(page);
  await hold(page, '**/appointments?*status=cancelled*');
  await page.goto(`/cancelados?dia=${MONDAY}`);
  // On desktop the week behind the panel loads too: wait until Cancelados' loader is the only one.
  const panel = isDesktop()
    ? page.getByRole('dialog', { name: 'Cancelados' })
    : page.locator('main');
  await expect(loader(panel)).toBeVisible();
  await expect(loader(page)).toHaveCount(1);

  await shoot(page, 'cancelados-carregando');
});

test('Faltou', async ({ page }) => {
  const { ids } = await monday(page);
  await setStatus(page, ids['Carlos Lima'] ?? '', 'missed');
  await open(page, `/consulta/${ids['Carlos Lima'] ?? ''}?dia=${MONDAY}`);
  await expect(consulta(page).getByTestId('faltou-badge')).toHaveText('Faltou');

  await shoot(page, 'faltou');
});

/** Consulta with "Cancelar consulta" tapped and its change answered with `status`. */
async function tapAnswered(page: Page, status: number): Promise<void> {
  const { ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  await page.route(`**/appointments/${id}`, async (route) => {
    if (route.request().method() === 'GET') {
      await route.continue();
      return;
    }
    await route.fulfill({
      status,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'error', title: 'Error', status }),
    });
  });
  await open(page, `/consulta/${id}?dia=${MONDAY}`);
  await consulta(page).getByRole('button', { name: 'Cancelar consulta' }).click();
}

// The one-tap lines are not drawn; each is pictured so FRY-81 keeps their look.
test('Consulta não confirmada', async ({ page }) => {
  await tapAnswered(page, 500);
  await expect(tapFailure(page)).toBeVisible();

  await shoot(page, 'consulta-nao-confirmado');
});

test('Consulta recusada', async ({ page }) => {
  await tapAnswered(page, 409);
  await expect(tapRefused(page)).toBeVisible();

  await shoot(page, 'consulta-recusado');
});
