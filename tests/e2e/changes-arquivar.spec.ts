import type { Page } from '@playwright/test';
import { COLOURS, consulta, inWeek, MONDAY, monday, open, today } from './agenda-support.js';
import {
  cancelledMessage,
  editPathOf,
  editShown,
  localChips,
  setStatus,
  stored,
  weekColour,
} from './changes-support.js';
import {
  agendaShown,
  asOwner,
  dayIn,
  dentist,
  type Dentist,
  expect,
  isDesktop,
  locaisNames,
  locaisRows,
  nameFirstWorkplace,
  openForm,
  phoneOnly,
  seed,
  test,
} from './support.js';

// S4 - archive a workplace

const archiveSheet = (page: Page) =>
  page.getByRole('dialog').filter({ has: page.getByRole('heading', { name: /^Arquivar / }) });

async function archivedAt(id: string): Promise<unknown> {
  return asOwner(async (client) => {
    const result = await client.query('select archived_at from workplaces where id = $1', [id]);
    return (result.rows[0] as { archived_at: unknown } | undefined)?.archived_at;
  });
}

async function ajustes(page: Page): Promise<void> {
  await page.goto('/ajustes');
  await expect(page.getByRole('heading', { name: 'Locais' })).toBeVisible();
  await expect(locaisNames(page).first()).toBeVisible();
}

test('Arquivar warns with the future appointments and archives only when confirmed', async ({
  page,
}) => {
  const who = await dentist(page);
  const odonto = who.workplaces[1]?.id ?? '';
  const future: string[] = [];
  for (const offset of [1, 2, 3, 4]) {
    future.push(
      await seed(page, who, {
        patientName: `Paciente ${String(offset)}`,
        localDate: dayIn(offset),
        localStart: '09:00',
        workplace: 1,
      }),
    );
  }
  // Never counted: one past, one at another place.
  await seed(page, who, {
    patientName: 'Antiga',
    localDate: dayIn(-1),
    localStart: '09:00',
    workplace: 1,
  });
  const bela = await seed(page, who, {
    patientName: 'Outra',
    localDate: dayIn(1),
    localStart: '10:00',
    workplace: 0,
  });
  await ajustes(page);

  await page.getByRole('button', { name: 'Arquivar Odonto Centro' }).click();
  const sheet = archiveSheet(page);
  await expect(sheet.getByRole('heading', { name: 'Arquivar Odonto Centro?' })).toBeVisible();
  await expect(sheet.locator('strong')).toHaveText('Há 4 consultas futuras nesse local.');
  await expect(sheet.getByRole('paragraph')).toHaveText([
    'Há 4 consultas futuras nesse local. Elas continuam na agenda, com o nome do local.',
    'Depois de arquivado, o local não aparece para novas consultas nem para mover consultas. Para voltar a usar, adicione de novo pelo nome.',
  ]);
  await expect(sheet.getByRole('button')).toHaveText(['Arquivar mesmo assim', 'Manter local']);
  expect(await archivedAt(odonto)).toBeNull();
  if (isDesktop()) {
    const box = await sheet.boundingBox();
    const width = page.viewportSize()?.width ?? 0;
    expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - width / 2)).toBeLessThan(2);
  }

  // Manter local: nothing changes.
  await sheet.getByRole('button', { name: 'Manter local' }).click();
  await expect(archiveSheet(page)).toHaveCount(0);
  await expect(locaisNames(page)).toHaveText([
    'Clínica Bela Vista',
    'Odonto Centro',
    'Consultório Jardins',
  ]);
  expect(await archivedAt(odonto)).toBeNull();

  // One left ahead: the singular.
  for (const id of future.slice(1)) {
    await setStatus(page, id, 'cancelled');
  }
  await page.getByRole('button', { name: 'Arquivar Odonto Centro' }).click();
  await expect(archiveSheet(page).locator('strong')).toHaveText(
    'Há 1 consulta futura nesse local.',
  );
  await archiveSheet(page).getByRole('button', { name: 'Arquivar mesmo assim' }).click();

  await expect(archiveSheet(page)).toHaveCount(0);
  await expect(locaisNames(page)).toHaveText(['Clínica Bela Vista', 'Consultório Jardins']);
  expect(await archivedAt(odonto)).not.toBeNull();

  // Gone from the booking form's and the edit form's Local.
  await page.goto('/');
  await agendaShown(page);
  await openForm(page);
  await expect(localChips(page)).toHaveText(['Clínica Bela Vista', 'Consultório Jardins']);
  await page.goto(editPathOf(bela, dayIn(1)));
  await editShown(page);
  await expect(localChips(page)).toHaveText(['Clínica Bela Vista', 'Consultório Jardins']);
});

test('a place with nothing ahead still asks before archiving', async ({ page }) => {
  phoneOnly();
  const who = await dentist(page);
  const jardins = who.workplaces[2]?.id ?? '';
  await seed(page, who, {
    patientName: 'Antiga',
    localDate: dayIn(-2),
    localStart: '09:00',
    workplace: 2,
  });
  await ajustes(page);

  await page.getByRole('button', { name: 'Arquivar Consultório Jardins' }).click();
  const sheet = archiveSheet(page);
  await expect(sheet.getByRole('heading', { name: 'Arquivar Consultório Jardins?' })).toBeVisible();
  await expect(sheet.getByText(/^Há /)).toHaveCount(0);
  await expect(sheet.getByRole('paragraph')).toHaveText([
    'Depois de arquivado, o local não aparece para novas consultas nem para mover consultas. Para voltar a usar, adicione de novo pelo nome.',
  ]);
  await expect(sheet.getByRole('button')).toHaveText(['Arquivar', 'Manter local']);
  expect(await archivedAt(jardins)).toBeNull();

  await sheet.getByRole('button', { name: 'Manter local' }).click();
  await expect(archiveSheet(page)).toHaveCount(0);
  expect(await archivedAt(jardins)).toBeNull();

  await page.getByRole('button', { name: 'Arquivar Consultório Jardins' }).click();
  await archiveSheet(page).getByRole('button', { name: 'Arquivar', exact: true }).click();
  await expect(archiveSheet(page)).toHaveCount(0);
  await expect(locaisNames(page)).toHaveText(['Clínica Bela Vista', 'Odonto Centro']);
  expect(await archivedAt(jardins)).not.toBeNull();
  await page.goto('/');
  await agendaShown(page);
  await openForm(page);
  await expect(localChips(page)).toHaveText(['Clínica Bela Vista', 'Odonto Centro']);
});

test("an archived place's appointments keep its name and colour and can still change", async ({
  page,
}) => {
  const { who, ids } = await monday(page);
  const odonto = who.workplaces[1]?.id ?? '';
  const id = ids['Juliana Rocha'] ?? '';
  expect(
    (
      await page.request.post(`/workplaces/${odonto}/archive`, { data: { confirmed: true } })
    ).status(),
  ).toBe(200);

  // Hoje, Semana and its screen.
  await open(page);
  // The patient's name and, beside it, the place.
  const hojeRow = today(page).getByText('Juliana Rocha', { exact: true }).locator('..');
  await expect(hojeRow).toContainText('Odonto Centro');
  await expect(hojeRow.getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    COLOURS[1] ?? '',
  );
  await open(page, `/semana?de=${MONDAY}`);
  await expect(inWeek(page, 'Juliana Rocha')).toContainText('Odonto Centro');
  expect(await weekColour(page, 'Juliana Rocha')).toBe(COLOURS[1]);
  await open(page, `/consulta/${id}?dia=${MONDAY}`);
  const screen = consulta(page);
  await expect(screen.locator('.consulta__place')).toHaveText('Odonto Centro');
  await expect(screen.locator('.consulta__place').getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    COLOURS[1] ?? '',
  );

  // Corrected and moved within it, to 07:00: started by 10:20.
  await screen.getByRole('link', { name: 'Corrigir nome, telefone ou duração' }).click();
  await editShown(page);
  await page.getByLabel('Paciente').fill('Juliana Rocha Lima');
  await page.getByLabel('Início').fill('07:00');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page).toHaveURL(new RegExp(`/consulta/${id}\\?dia=${MONDAY}$`));
  await expect(consulta(page).locator('.consulta__place')).toHaveText('Odonto Centro');
  expect(await stored(id)).toMatchObject({
    patient_name: 'Juliana Rocha Lima',
    local_start: '07:00',
    workplace_id: odonto,
  });

  // Faltou and Desfazer falta.
  await consulta(page).getByRole('button', { name: 'Faltou', exact: true }).click();
  await expect(consulta(page).locator('.consulta__badge')).toHaveText('Faltou');
  await consulta(page).getByRole('button', { name: 'Desfazer falta' }).click();
  await expect(consulta(page).getByRole('button', { name: 'Cancelar consulta' })).toBeVisible();
  expect((await stored(id)).status).toBe('scheduled');

  // Cancelled and restored from the message.
  await consulta(page).getByRole('button', { name: 'Cancelar consulta' }).click();
  await cancelledMessage(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(cancelledMessage(page)).toHaveCount(0);
  expect((await stored(id)).status).toBe('scheduled');

  // Cancelled and restored from Cancelados, where it keeps its place.
  await open(page, `/consulta/${id}?dia=${MONDAY}`);
  await consulta(page).getByRole('button', { name: 'Cancelar consulta' }).click();
  await expect(cancelledMessage(page)).toBeVisible();
  await page.goto(`/cancelados?dia=${MONDAY}`);
  const row = page
    .getByRole('list', { name: 'Cancelados' })
    .getByRole('listitem')
    .filter({ hasText: 'Juliana Rocha Lima' });
  await expect(row.getByText('Odonto Centro', { exact: true })).toBeVisible();
  await expect(row.getByTestId('workplace-dot')).toHaveCSS('background-color', COLOURS[1] ?? '');
  await row.getByRole('button', { name: 'Desfazer o cancelamento de Juliana Rocha Lima' }).click();
  await expect(row).toHaveCount(0);
  expect((await stored(id)).status).toBe('scheduled');
});

test('archiving the last place leads to Primeiro uso', async ({ page }) => {
  phoneOnly();
  const who: Dentist = await dentist(page, ['Clínica Bela Vista']);
  const day = dayIn(1);
  await seed(page, who, { patientName: 'Fernanda Dias', localDate: day, localStart: '09:00' });
  await ajustes(page);

  await page.getByRole('button', { name: 'Arquivar Clínica Bela Vista' }).click();
  await archiveSheet(page).getByRole('button', { name: 'Arquivar mesmo assim' }).click();

  await expect(page).toHaveURL(/\/primeiro-uso$/);
  await expect(page.getByRole('heading', { name: 'Onde você atende?' })).toBeVisible();
  for (const path of ['/', '/semana', '/agendar', '/ajustes']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/primeiro-uso$/);
    await expect(page.getByRole('heading', { name: 'Onde você atende?' })).toBeVisible();
  }

  // Once a place is added, the agenda still names the archived one.
  await nameFirstWorkplace(page, 'Odonto Centro');
  await open(page, `/semana?de=${day}`);
  await expect(page.locator('.week__row').filter({ hasText: 'Fernanda Dias' })).toContainText(
    'Clínica Bela Vista',
  );
});

test('a name taken only by an archived place is added with the next colour', async ({ page }) => {
  phoneOnly();
  const who = await dentist(page);
  const day = dayIn(1);
  const id = await seed(page, who, {
    patientName: 'Fernanda Dias',
    localDate: day,
    localStart: '09:00',
    workplace: 1,
  });
  await ajustes(page);
  await page.getByRole('button', { name: 'Arquivar Odonto Centro' }).click();
  await archiveSheet(page).getByRole('button', { name: 'Arquivar mesmo assim' }).click();
  await expect(locaisNames(page)).toHaveText(['Clínica Bela Vista', 'Consultório Jardins']);

  await page.getByLabel('Nome do novo local').fill('Odonto Centro');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  await expect(locaisNames(page)).toHaveText([
    'Clínica Bela Vista',
    'Consultório Jardins',
    'Odonto Centro',
  ]);
  await expect(page.getByRole('alert')).toHaveCount(0);
  // The fourth colour: positions count every place, the archived one too.
  await expect(locaisRows(page).nth(2).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    'rgb(194, 65, 122)',
  );
  await page.goto('/');
  await agendaShown(page);
  await openForm(page);
  await expect(localChips(page).nth(2)).toHaveText('Odonto Centro');
  await expect(localChips(page).nth(2).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    'rgb(194, 65, 122)',
  );

  // The archived place's appointment keeps the old colour.
  await open(page, `/consulta/${id}?dia=${day}`);
  await expect(consulta(page).locator('.consulta__place').getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    COLOURS[1] ?? '',
  );
});

test('a failed archive says so and archives nothing', async ({ page }) => {
  phoneOnly();
  const who = await dentist(page);
  const odonto = who.workplaces[1]?.id ?? '';
  await seed(page, who, {
    patientName: 'Fernanda Dias',
    localDate: dayIn(1),
    localStart: '09:00',
    workplace: 1,
  });
  await ajustes(page);
  let failing: 'all' | 'confirmed' = 'all';
  await page.route(`**/workplaces/${odonto}/archive`, async (route) => {
    const confirmed = (route.request().postDataJSON() as { confirmed: boolean }).confirmed;
    if (failing === 'all' || confirmed) {
      await route.fulfill({
        status: 500,
        contentType: 'application/problem+json',
        body: JSON.stringify({ type: 'internal_error', title: 'Internal error', status: 500 }),
      });
    } else {
      await route.continue();
    }
  });
  const line = page
    .getByRole('alert')
    .filter({ hasText: 'Não foi possível arquivar. Tente de novo.' });

  // The first "Arquivar": the line on Ajustes, no sheet.
  await page.getByRole('button', { name: 'Arquivar Odonto Centro' }).click();
  await expect(line).toBeVisible();
  await expect(archiveSheet(page)).toHaveCount(0);
  await expect(locaisNames(page)).toHaveText([
    'Clínica Bela Vista',
    'Odonto Centro',
    'Consultório Jardins',
  ]);
  expect(await archivedAt(odonto)).toBeNull();

  // "Arquivar mesmo assim": the line in the sheet, which stays.
  failing = 'confirmed';
  await page.getByRole('button', { name: 'Arquivar Odonto Centro' }).click();
  await archiveSheet(page).getByRole('button', { name: 'Arquivar mesmo assim' }).click();
  await expect(archiveSheet(page).getByRole('alert')).toHaveText(
    'Não foi possível arquivar. Tente de novo.',
  );
  await expect(archiveSheet(page)).toBeVisible();
  expect(await archivedAt(odonto)).toBeNull();
  await archiveSheet(page).getByRole('button', { name: 'Manter local' }).click();
  await expect(locaisNames(page)).toHaveText([
    'Clínica Bela Vista',
    'Odonto Centro',
    'Consultório Jardins',
  ]);
  expect(await archivedAt(odonto)).toBeNull();
});
