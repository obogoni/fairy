import type { Page, Request } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  agendaShown,
  asOwner,
  dayIn,
  dentist,
  type Dentist,
  desktopOnly,
  expect,
  invite,
  nameFirstWorkplace,
  newIdentity,
  openForm,
  pinToday,
  seed,
  signInAtIssuer,
  test,
} from './support.js';

async function fill(page: Page, name: string, start: string): Promise<void> {
  await page.getByLabel('Paciente').fill(name);
  await page.getByLabel('Início').fill(start);
}

/** Every booking body the page sends, in order. */
function bookings(page: Page): () => Record<string, unknown>[] {
  const sent: Record<string, unknown>[] = [];
  page.on('request', (request: Request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/appointments') {
      sent.push(request.postDataJSON() as Record<string, unknown>);
    }
  });
  return () => sent;
}

async function stored(who: Dentist): Promise<{ patient_name: string; submission_id: string }[]> {
  return asOwner(async (client) => {
    const result = await client.query<{ patient_name: string; submission_id: string }>(
      'select patient_name, submission_id from appointments where tenant_id = $1 order by created_at',
      [who.tenantId],
    );
    return result.rows;
  });
}

async function draft(page: Page): Promise<Record<string, unknown> | null> {
  const raw = await page.evaluate(() => sessionStorage.getItem('fairy.booking-draft'));
  return raw === null ? null : (JSON.parse(raw) as Record<string, unknown>);
}

/**
 * Ends the dentist's session in the database, as an expiry would. It waits for the page's own
 * loads first: a session does not expire in the instant the form opens and refetches.
 */
async function endSession(page: Page, who: Dentist): Promise<void> {
  await page.waitForLoadState('networkidle');
  await asOwner((client) =>
    client.query('delete from sessions where tenant_id = $1', [who.tenantId]),
  );
}

const sheet = (page: Page) => page.getByRole('dialog');

/** The appointment is in the agenda: the week lists it whatever the time of day is. */
async function inAgenda(page: Page, name: string): Promise<void> {
  await page.goto('/semana');
  await expect(page.getByText(name).first()).toBeVisible();
}

// S2 - booking in one screen

test('Agendar opens Nova consulta with Paciente focused and empty', async ({ page }) => {
  await dentist(page);
  await openForm(page);

  const name = page.getByLabel('Paciente');
  await expect(name).toBeFocused();
  await expect(name).toHaveValue('');
  const phone = page.getByLabel('Telefone');
  await expect(phone).toHaveValue('');
  await expect(phone).toHaveAttribute('placeholder', '(11) 90000-0000');
  await expect(page.getByText('(opcional)')).toBeVisible();
  await expect(page.getByLabel('Início')).toHaveValue('');
  for (const chip of ['Hoje', 'Amanhã', 'Outro dia…']) {
    await expect(page.getByRole('button', { name: chip })).toBeVisible();
  }
  await expect(page.getByRole('button', { name: 'Fechar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Salvar' })).toBeVisible();
  if (test.info().project.name === 'desktop') {
    // A dialog over the agenda.
    await expect(page.getByTestId('agenda-backdrop')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Nova consulta' })).toHaveCSS('width', '480px');
  } else {
    await expect(page.getByTestId('agenda-backdrop')).toBeHidden();
  }

  await fill(page, 'Fernanda Dias', '14:30');
  await expect(page.getByText('Hoje, 14:30 – 15:30 · Clínica Bela Vista')).toBeVisible();
});

test("Duração offers five lengths with the tenant's default selected", async ({ page }) => {
  await dentist(page, ['Clínica Bela Vista']);
  await openForm(page);
  const duration = page.getByLabel('Duração');
  await expect(duration.locator('option')).toHaveText([
    '30 min',
    '45 min',
    '60 min',
    '90 min',
    '120 min',
  ]);
  await expect(duration).toHaveValue('60');

  expect(
    (await page.request.patch('/settings', { data: { defaultDurationMinutes: 45 } })).status(),
  ).toBe(200);
  await page.goto('/');
  await openForm(page);
  await expect(page.getByLabel('Duração')).toHaveValue('45');
  await page.getByLabel('Duração').selectOption('120');
  await expect(page.getByLabel('Duração')).toHaveValue('120');
});

test('a focused field thickens its lilac border and keeps its padding (AD-054)', async ({
  page,
}) => {
  await dentist(page, ['Clínica Bela Vista']);
  await openForm(page);
  const patient = page.getByLabel('Paciente');
  await expect(patient).toBeFocused();
  await expect(patient).toHaveCSS('border-top-width', '2px');
  await expect(patient).toHaveCSS('border-top-color', 'rgb(124, 92, 255)');
  await expect(patient).toHaveCSS('outline-style', 'none');
  await expect(patient).toHaveCSS('padding-left', '16px');

  const duration = page.getByLabel('Duração');
  // Unfocused: the plain border colour (its 1.5 px reads as 1 px at this scale).
  await expect(duration).toHaveCSS('border-top-color', 'rgb(217, 210, 242)');
  await duration.focus();
  await expect(duration).toHaveCSS('border-top-width', '2px');
  await expect(duration).toHaveCSS('border-top-color', 'rgb(124, 92, 255)');
  await expect(duration).toHaveCSS('padding-left', '12px');
  await expect(patient).toHaveCSS('border-top-color', 'rgb(217, 210, 242)');
  await expect(patient).toHaveCSS('padding-left', '16px');
});

test('Local preselects the last workplace saved in this tab, else the first', async ({ page }) => {
  await dentist(page);
  await openForm(page);
  const chips = page.getByRole('group', { name: 'Local' }).getByRole('button');
  await expect(chips).toHaveText(['Clínica Bela Vista', 'Odonto Centro', 'Consultório Jardins']);
  await expect(chips.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(chips.nth(2).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    'rgb(19, 138, 130)',
  );

  await fill(page, 'Fernanda Dias', '09:00');
  await chips.nth(1).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/$/);
  await inAgenda(page, 'Fernanda Dias');

  await openForm(page);
  await expect(chips.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await expect(chips.nth(0)).toHaveAttribute('aria-pressed', 'false');

  await page.evaluate(() => {
    sessionStorage.setItem('fairy.last-workplace', crypto.randomUUID());
  });
  await page.goto('/agendar');
  await expect(chips.nth(0)).toHaveAttribute('aria-pressed', 'true');
});

test('Outro dia picks any date and the chip shows it', async ({ page }) => {
  await pinToday(page);
  await dentist(page, ['Clínica Bela Vista']);
  await openForm(page);

  await page.getByRole('button', { name: 'Amanhã' }).click();
  await expect(page.getByRole('button', { name: 'Amanhã' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Hoje' }).click();
  await expect(page.getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Outro dia…' }).click();
  const date = page.getByLabel('Data da consulta');
  await date.fill('2026-12-10');
  await expect(page.getByRole('button', { name: 'Qui, 10 dez' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-pressed', 'false');

  await date.fill('2025-03-04');
  await expect(page.getByRole('button', { name: 'Ter, 4 mar' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('Paciente').fill('Paciente Antigo');
  await page.getByLabel('Início').fill('10:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2025-03-04$/);
  await expect(page.getByText('Paciente Antigo')).toBeVisible();
});

test('Salvar books and shows the agenda where the booking is', async ({ page }) => {
  // Wednesday 2 December 2026: tomorrow is in this week, the 17th is two weeks ahead.
  await pinToday(page);
  const who = await dentist(page);
  const sent = bookings(page);
  await openForm(page);
  await page.getByRole('button', { name: 'Amanhã' }).click();
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByLabel('Telefone').fill('(11) 98765-4321');
  const submissionId = (await draft(page))?.submissionId;

  await page.getByRole('button', { name: 'Salvar' }).click();

  // Tomorrow: the week, on this week.
  await expect(page).toHaveURL(/\/semana\?de=2026-12-03$/);
  await expect(page.getByText('30 nov – 5 dez')).toBeVisible();
  const thursday = page.getByRole('region', { name: 'Qui 3' });
  await expect(thursday).toContainText('14:30');
  await expect(thursday).toContainText('Fernanda Dias');
  await expect(thursday).toContainText('Clínica Bela Vista');
  expect(sent()).toEqual([
    {
      submissionId,
      patientName: 'Fernanda Dias',
      patientPhone: '11987654321',
      workplaceId: who.workplaces[0]?.id,
      localDate: '2026-12-03',
      localStart: '14:30',
      durationMinutes: 60,
      overlapConfirmed: false,
    },
  ]);
  expect(await stored(who)).toEqual([
    { patient_name: 'Fernanda Dias', submission_id: submissionId },
  ]);
  expect(await draft(page)).toBeNull();

  // Today: Hoje, where the booking is the next appointment.
  await openForm(page);
  await fill(page, 'Gustavo Reis', '16:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('today-card')).toContainText('Gustavo Reis');
  await expect(page.getByTestId('today-card')).toContainText('Próxima');

  // A date in another week: that week.
  await openForm(page);
  await page.getByLabel('Data da consulta').fill('2026-12-17');
  await fill(page, 'Heloísa Lopes', '09:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-12-17$/);
  await expect(page.getByText('14 – 19 dez')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Qui 17' })).toContainText('Heloísa Lopes');
});

test('Salvar with missing fields sends nothing and says what is missing', async ({ page }) => {
  await dentist(page);
  const sent = bookings(page);
  await openForm(page);
  // Tapping the pressed workplace clears the choice.
  await page.getByRole('button', { name: 'Clínica Bela Vista' }).click();
  await page.getByLabel('Paciente').fill('   ');

  await page.getByRole('button', { name: 'Salvar' }).click();

  await expect(page.getByText('Digite o nome do paciente.')).toBeVisible();
  await expect(page.getByText('Escolha o horário.')).toBeVisible();
  await expect(page.getByText('Escolha o local.')).toBeVisible();
  expect(sent()).toEqual([]);

  // A name of invisible characters only is blank too, as the server reads it.
  await page.getByLabel('Paciente').fill('\u200b\u200b');
  await page.getByLabel('Início').fill('14:30');
  await page.getByRole('button', { name: 'Clínica Bela Vista' }).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Digite o nome do paciente.')).toBeVisible();
  await expect(page.getByText('Escolha o horário.')).toHaveCount(0);
  expect(sent()).toEqual([]);
  await expect(page.getByLabel('Paciente')).toHaveAttribute('maxlength', '80');
});

test('a phone without area code is refused before sending', async ({ page }) => {
  await dentist(page, ['Clínica Bela Vista']);
  const sent = bookings(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');

  for (const phone of ['98765-4321', '+55 11 98765-4321']) {
    await page.getByLabel('Telefone').fill(phone);
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByText('Telefone com DDD, só números.')).toBeVisible();
  }
  expect(sent()).toEqual([]);

  await page.getByLabel('Telefone').fill('11 3456-7890');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(sent().map((body) => body.patientPhone)).toEqual(['1134567890']);
});

test('a double tap on Salvar sends once', async ({ page }) => {
  const who = await dentist(page, ['Clínica Bela Vista']);
  const sent = bookings(page);
  let mode: 'pass' | 'hold' | 'abort' = 'hold';
  let release = () => {};
  await page.route('**/appointments', async (route) => {
    if (route.request().method() !== 'POST' || mode === 'pass') {
      await route.continue();
    } else if (mode === 'abort') {
      await route.abort('connectionreset');
    } else {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      await route.continue();
    }
  });
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');

  // Salvar.
  const salvar = page.getByRole('button', { name: 'Salvar', exact: true });
  await salvar.dblclick();
  await expect(salvar).toBeDisabled();
  release();
  await expect(page).toHaveURL(/\/$/);
  expect(sent()).toHaveLength(1);

  // Salvar mesmo assim, over Fernanda Dias's time.
  mode = 'pass';
  await openForm(page);
  await fill(page, 'Marcos Pereira', '14:30');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  const anyway = page.getByRole('button', { name: 'Salvar mesmo assim' });
  await expect(anyway).toBeVisible();
  mode = 'hold';
  await anyway.dblclick();
  await expect(anyway).toBeDisabled();
  // Going back mid-send would show a form whose save is still in flight.
  await expect(page.getByRole('button', { name: 'Voltar e ajustar' })).toBeDisabled();
  release();
  await expect(page).toHaveURL(/\/$/);
  expect(sent()).toHaveLength(3);

  // Tentar de novo, after a save that got no answer.
  mode = 'abort';
  await openForm(page);
  await fill(page, 'Carlos Lima', '09:00');
  await page.getByRole('button', { name: 'Salvar', exact: true }).click();
  const retry = page.getByRole('button', { name: 'Tentar de novo' });
  await expect(retry).toBeVisible();
  mode = 'hold';
  await retry.dblclick();
  await expect(retry).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Voltar ao formulário' })).toBeDisabled();
  release();
  await expect(page).toHaveURL(/\/$/);
  expect(sent()).toHaveLength(5);

  expect((await stored(who)).map((row) => row.patient_name)).toEqual([
    'Fernanda Dias',
    'Marcos Pereira',
    'Carlos Lima',
  ]);
});

test('Fechar discards the draft and returns to where the form was opened', async ({ page }) => {
  await pinToday(page);
  await dentist(page, ['Clínica Bela Vista']);
  await page.goto('/semana?de=2026-12-14');
  await agendaShown(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  const first = (await draft(page))?.submissionId;

  await page.getByRole('button', { name: 'Fechar' }).click();

  await expect(page).toHaveURL(/\/semana\?de=2026-12-14$/);
  await expect(page.getByText('14 – 19 dez')).toBeVisible();
  expect(await draft(page)).toBeNull();
  await openForm(page);
  await expect(page.getByLabel('Paciente')).toHaveValue('');
  await page.getByLabel('Paciente').fill('Outra');
  expect((await draft(page))?.submissionId).not.toBe(first);

  // Opened by its address, with nowhere to return to: Hoje.
  await page.goto('/ajustes');
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  await page.goto('/agendar');
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page).toHaveURL(/\/$/);
  await agendaShown(page);
});

test('the booking dialog sits over the agenda page', async ({ page }) => {
  desktopOnly();
  await pinToday(page);
  const who = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, who, {
    patientName: 'Marcos Pereira',
    localStart: '14:00',
    localDate: '2026-12-02',
  });
  await page.goto('/');
  await agendaShown(page);
  await openForm(page);

  // The page behind is inert, so it is read by its text, not by its roles.
  const behind = page.getByTestId('agenda-backdrop');
  await expect(behind).toHaveAttribute('inert', '');
  await expect(behind).toHaveAttribute('aria-hidden', 'true');
  await expect(behind.locator('h1')).toHaveText('30 nov – 5 dez');
  await expect(behind.locator('aside')).toContainText('Marcos Pereira');
  await expect(behind.locator('main section').first()).toContainText('Seg 30');
  await expect(behind.locator('main')).toContainText('Qua 2 · hoje');

  // A warning sits over the same page.
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(
    sheet(page).getByRole('heading', { name: 'Esse horário já tem consulta' }),
  ).toBeVisible();
  await expect(behind.locator('h1')).toHaveText('30 nov – 5 dez');
  await expect(behind.locator('aside')).toContainText('Marcos Pereira');

  // Opened from another week, that week stays behind.
  await page.goto('/semana?de=2026-12-14');
  await agendaShown(page);
  await openForm(page);
  await expect(page.getByTestId('agenda-backdrop').locator('h1')).toHaveText('14 – 19 dez');
});

// S3 - overlaps

test('an overlap shows every collision and saves nothing', async ({ page }) => {
  const who = await dentist(page);
  await seed(page, who, { patientName: 'Marcos Pereira', localStart: '14:00', workplace: 2 });
  await seed(page, who, { patientName: 'Juliana Rocha', localStart: '15:00', workplace: 1 });
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');

  await page.getByRole('button', { name: 'Salvar' }).click();

  await expect(
    sheet(page).getByRole('heading', { name: 'Esse horário já tem consulta' }),
  ).toBeVisible();
  // Two rows - time, patient, place - then what happens now.
  await expect(sheet(page).getByRole('paragraph')).toHaveText([
    '14:00 – 15:00',
    'Marcos Pereira',
    'Consultório Jardins',
    '15:00 – 16:00',
    'Juliana Rocha',
    'Odonto Centro',
    'Nada foi salvo ainda. Você pode manter as duas consultas ou ajustar o horário.',
  ]);
  expect((await stored(who)).map((row) => row.patient_name)).toEqual([
    'Marcos Pereira',
    'Juliana Rocha',
  ]);
});

test('Salvar mesmo assim keeps both appointments', async ({ page }) => {
  const who = await dentist(page);
  await seed(page, who, { patientName: 'Marcos Pereira', localStart: '14:00', workplace: 2 });
  const sent = bookings(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByRole('button', { name: 'Salvar' }).click();

  await page.getByRole('button', { name: 'Salvar mesmo assim' }).click();

  await expect(page).toHaveURL(/\/$/);
  await inAgenda(page, 'Marcos Pereira');
  await inAgenda(page, 'Fernanda Dias');
  const [first, second] = sent();
  expect(second).toEqual({ ...first, overlapConfirmed: true });
  expect(first?.overlapConfirmed).toBe(false);
});

test('Voltar e ajustar keeps the form and its submission', async ({ page }) => {
  const who = await dentist(page);
  await seed(page, who, { patientName: 'Marcos Pereira', localStart: '14:00', workplace: 2 });
  const sent = bookings(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByLabel('Telefone').fill('(11) 98765-4321');
  await page.getByRole('button', { name: 'Salvar' }).click();

  await page.getByRole('button', { name: 'Voltar e ajustar' }).click();

  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  await expect(page.getByLabel('Telefone')).toHaveValue('(11) 98765-4321');
  await expect(page.getByLabel('Início')).toHaveValue('14:30');
  await page.getByLabel('Início').fill('16:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/$/);
  const [first, second] = sent();
  expect(second?.submissionId).toBe(first?.submissionId);
  expect(second?.overlapConfirmed).toBe(false);
  expect(second?.localStart).toBe('16:00');
});

// S4 - a repeat never duplicates; a lost answer keeps the form

test('a repeated submission shows Já salvo with the stored appointment', async ({ page }) => {
  const who = await dentist(page);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  const typed = await draft(page);
  const submissionId = typed?.submissionId;
  // The first send landed, at 09:00 at Odonto Centro; its answer never came back.
  const id = randomUUID();
  await asOwner((client) =>
    client.query(
      `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
         local_date, local_start, duration_minutes)
       values ($1, $2, $3, $4, 'Fernanda Dias', $5, '09:00', 60)`,
      [id, who.tenantId, submissionId, who.workplaces[1]?.id, dayIn(1)],
    ),
  );

  await page.getByRole('button', { name: 'Salvar' }).click();

  await expect(
    sheet(page).getByRole('heading', { name: 'Essa consulta já estava salva' }),
  ).toBeVisible();
  // What happened, then the row as it is now: when, patient, place.
  await expect(sheet(page).getByRole('paragraph')).toHaveText([
    'O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:',
    'Amanhã, 09:00',
    'Fernanda Dias',
    'Odonto Centro',
  ]);
  // "Corrigir esta consulta" under "Ver na agenda" (captures 11 and 30).
  await expect(sheet(page).getByRole('button')).toHaveText([
    'Ver na agenda',
    'Corrigir esta consulta',
  ]);
  expect(await stored(who)).toHaveLength(1);

  await page.getByRole('button', { name: 'Ver na agenda' }).click();
  await expect(page).toHaveURL(new RegExp(`/semana\\?de=${dayIn(1)}$`));
  await expect(page.getByRole('region').filter({ hasText: 'Fernanda Dias' })).toContainText(
    '09:00',
  );

  // The same send once more, from the form kept in the tab: "Corrigir esta consulta" opens
  // Editar consulta for the stored appointment.
  await page.evaluate((kept) => {
    sessionStorage.setItem('fairy.booking-draft', JSON.stringify(kept));
  }, typed);
  await page.goto('/agendar');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await sheet(page).getByRole('button', { name: 'Corrigir esta consulta' }).click();
  await expect(page).toHaveURL(new RegExp(`/consulta/${id}/editar\\?dia=${dayIn(1)}$`));
  await expect(page.getByRole('heading', { name: 'Editar consulta' })).toBeVisible();
  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  await expect(page.getByLabel('Início')).toHaveValue('09:00');
  await expect(page.getByRole('button', { name: /Odonto Centro/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await stored(who)).toHaveLength(1);
});

test('a save with no answer is never shown as saved', async ({ page }) => {
  const who = await dentist(page, ['Clínica Bela Vista']);
  let mode: 'abort' | '503' | 'hang' = 'abort';
  await page.route('**/appointments', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
    } else if (mode === 'abort') {
      await route.abort('connectionreset');
    } else if (mode === '503') {
      await route.fulfill({
        status: 503,
        contentType: 'application/problem+json',
        body: JSON.stringify({ type: 'service_unavailable', title: 'x', status: 503 }),
      });
    }
    // 'hang': never answered.
  });
  await page.clock.install();
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  const title = sheet(page).getByRole('heading', {
    name: 'Não conseguimos confirmar o salvamento',
  });

  for (const next of ['503', 'hang', null] as const) {
    await page.getByRole('button', { name: 'Salvar' }).click();
    if (mode === 'hang') {
      await expect(page.getByRole('button', { name: 'Salvar' })).toBeDisabled();
      await page.clock.runFor(14_000);
      await expect(title).toHaveCount(0);
      await page.clock.runFor(1_500);
    }
    await expect(title).toBeVisible();
    await expect(
      page.getByText(
        'A conexão caiu antes da resposta. Ainda não conte com essa consulta na agenda.',
      ),
    ).toBeVisible();
    await expect(
      page.getByText(
        'O que você digitou continua aqui. Tentar de novo é seguro: nunca cria a consulta duas vezes.',
      ),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/agendar$/);
    if (next === null) {
      break;
    }
    await page.getByRole('button', { name: 'Voltar ao formulário' }).click();
    mode = next;
  }
  expect(await stored(who)).toHaveLength(0);
});

test('Tentar de novo and Voltar ao formulário keep the submission', async ({ page }) => {
  const who = await dentist(page, ['Clínica Bela Vista']);
  const sent = bookings(page);
  let failing = true;
  await page.route('**/appointments', async (route) => {
    if (route.request().method() === 'POST' && failing) {
      await route.abort('connectionreset');
    } else {
      await route.continue();
    }
  });
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByRole('button', { name: 'Salvar' }).click();

  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(
    sheet(page).getByRole('heading', { name: 'Não conseguimos confirmar o salvamento' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Voltar ao formulário' }).click();
  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  await expect(page.getByLabel('Início')).toHaveValue('14:30');
  await page.getByLabel('Paciente').fill('Fernanda Dias Costa');
  failing = false;
  await page.getByRole('button', { name: 'Salvar' }).click();

  await expect(page).toHaveURL(/\/$/);
  const ids = sent().map((body) => body.submissionId);
  expect(ids).toHaveLength(3);
  expect(new Set(ids).size).toBe(1);
  expect((await stored(who)).map((row) => row.patient_name)).toEqual(['Fernanda Dias Costa']);
});

test('a reload keeps the draft and its submission', async ({ page }) => {
  await dentist(page, ['Clínica Bela Vista']);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByLabel('Telefone').fill('(11) 98765-4321');
  await page.getByRole('button', { name: 'Amanhã' }).click();
  const submissionId = (await draft(page))?.submissionId;

  await page.reload();
  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  await expect(page.getByLabel('Telefone')).toHaveValue('(11) 98765-4321');
  await expect(page.getByLabel('Início')).toHaveValue('14:30');
  await expect(page.getByRole('button', { name: 'Amanhã' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect((await draft(page))?.submissionId).toBe(submissionId);

  await page.goto('/');
  await openForm(page);
  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  expect((await draft(page))?.submissionId).toBe(submissionId);
});

// S5 - a session that ends mid-save

test('a session that ended shows Sua sessão terminou over the form', async ({ page }) => {
  const who = await dentist(page, ['Clínica Bela Vista']);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  await endSession(page, who);

  await page.getByRole('button', { name: 'Salvar' }).click();

  await expect(sheet(page).getByRole('heading', { name: 'Sua sessão terminou' })).toBeVisible();
  await expect(
    page.getByText('Por segurança, entre de novo para salvar. Nada foi salvo ainda.'),
  ).toBeVisible();
  await expect(
    page.getByText(
      'Depois de entrar com a mesma conta, o formulário volta com o que você digitou.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();
  await expect(page).toHaveURL(/\/agendar$/);
  expect(await stored(who)).toHaveLength(0);
});

test('signing in again brings the form back for the same dentist', async ({ page }) => {
  const who = await dentist(page, ['Clínica Bela Vista']);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByLabel('Telefone').fill('(11) 98765-4321');
  const submissionId = (await draft(page))?.submissionId;
  await endSession(page, who);
  await page.getByRole('button', { name: 'Salvar' }).click();

  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await signInAtIssuer(page, who.identity);

  await expect(page).toHaveURL(/\/agendar$/);
  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  await expect(page.getByLabel('Telefone')).toHaveValue('(11) 98765-4321');
  await expect(page.getByLabel('Início')).toHaveValue('14:30');
  expect((await draft(page))?.submissionId).toBe(submissionId);

  // Had the first save landed, the resend says so.
  await asOwner((client) =>
    client.query(
      `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
         local_date, local_start, duration_minutes)
       values ($1, $2, $3, $4, 'Fernanda Dias', $5, '14:30', 60)`,
      [randomUUID(), who.tenantId, submissionId, who.workplaces[0]?.id, dayIn()],
    ),
  );
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(
    sheet(page).getByRole('heading', { name: 'Essa consulta já estava salva' }),
  ).toBeVisible();

  // One that had not landed is booked now.
  await page.getByRole('button', { name: 'Ver na agenda' }).click();
  await openForm(page);
  await fill(page, 'Carlos Lima', '10:00');
  await endSession(page, who);
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await signInAtIssuer(page, who.identity);
  await expect(page.getByLabel('Paciente')).toHaveValue('Carlos Lima');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/$/);
  await inAgenda(page, 'Carlos Lima');
  expect((await stored(who)).map((row) => row.patient_name)).toEqual([
    'Fernanda Dias',
    'Carlos Lima',
  ]);
});

test('another dentist signing in in the tab gets an empty form', async ({ page }) => {
  const who = await dentist(page, ['Clínica Bela Vista']);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  await endSession(page, who);
  await page.getByRole('button', { name: 'Salvar' }).click();

  const other = newIdentity();
  await invite(other.email);
  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await signInAtIssuer(page, other);
  await nameFirstWorkplace(page, 'Odonto Centro');
  await page.goto('/agendar');

  await expect(page.getByLabel('Paciente')).toHaveValue('');
  await expect(page.getByLabel('Início')).toHaveValue('');
  const kept = await draft(page);
  expect(kept === null || kept.patientName !== 'Fernanda Dias').toBe(true);
});

test('Sair de todos os aparelhos forgets the draft', async ({ page }) => {
  await dentist(page, ['Clínica Bela Vista']);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/$/);
  await inAgenda(page, 'Fernanda Dias');
  await openForm(page);
  await fill(page, 'Carlos Lima', '10:00');
  const keys = () =>
    page.evaluate(() => [
      sessionStorage.getItem('fairy.booking-draft'),
      sessionStorage.getItem('fairy.last-workplace'),
    ]);
  expect((await keys()).every((value) => value !== null)).toBe(true);

  await page.goto('/ajustes');
  await page.getByRole('button', { name: 'Sair de todos os aparelhos' }).click();
  await expect(page).toHaveURL(/\/entrar$/);

  expect(await keys()).toEqual([null, null]);
});
