import type { Page, Request } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  asOwner,
  expect,
  invite,
  nameFirstWorkplace,
  newIdentity,
  signIn,
  signInAtIssuer,
  test,
  type Identity,
} from './support.js';

/** Today and its neighbours in the tenant's default zone, as the app computes them. */
function dayIn(offset = 0): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    new Date(),
  );
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

function longDate(day: string): string {
  const date = new Date(`${day}T12:00:00Z`);
  return `${WEEKDAYS[date.getUTCDay()] ?? ''}, ${String(date.getUTCDate())} de ${MONTHS[date.getUTCMonth()] ?? ''}`;
}

interface Dentist {
  identity: Identity;
  tenantId: string;
  workplaces: { id: string; name: string }[];
}

/** An invited dentist, signed in, with these workplaces created in order; on the day list. */
async function dentist(
  page: Page,
  names = ['Clínica Bela Vista', 'Odonto Centro', 'Consultório Jardins'],
): Promise<Dentist> {
  const identity = newIdentity();
  await invite(identity.email);
  await signIn(page, identity);
  const [first, ...rest] = names;
  await nameFirstWorkplace(page, first ?? 'Clínica Bela Vista');
  for (const name of rest) {
    expect((await page.request.post('/workplaces', { data: { name } })).status()).toBe(201);
  }
  const session = (await (await page.request.get('/session')).json()) as { tenantId: string };
  const list = (await (await page.request.get('/workplaces')).json()) as {
    workplaces: { id: string; name: string }[];
  };
  return { identity, tenantId: session.tenantId, workplaces: list.workplaces };
}

/** Books through the API, as an earlier visit would have. */
async function seed(
  page: Page,
  who: Dentist,
  fields: { patientName: string; localStart: string; workplace?: number; localDate?: string },
): Promise<string> {
  const response = await page.request.post('/appointments', {
    data: {
      submissionId: randomUUID(),
      patientName: fields.patientName,
      patientPhone: null,
      workplaceId: who.workplaces[fields.workplace ?? 0]?.id,
      localDate: fields.localDate ?? dayIn(),
      localStart: fields.localStart,
      durationMinutes: 60,
      overlapConfirmed: true,
    },
  });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { appointment: { id: string } }).appointment.id;
}

/** The visible "+ Agendar": floating on the phone, in the header on the desktop. */
function agendar(page: Page) {
  return page.getByRole('link', { name: 'Agendar', exact: true }).filter({ visible: true }).first();
}

async function openForm(page: Page): Promise<void> {
  await agendar(page).click();
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
}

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

/** The browser's clock at 2 December 2026, 12:00 in São Paulo, so dated labels never drift. */
async function pinToday(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date('2026-12-02T15:00:00Z'));
}

// S1 - the day list

test("the day list shows today's appointments in start order", async ({ page }) => {
  // 01:30 UTC on the 3rd is still the 2nd in São Paulo: the browser's own date would be wrong.
  await page.clock.setFixedTime(new Date('2026-12-03T01:30:00Z'));
  const who = await dentist(page);
  await seed(page, who, {
    patientName: 'Beatriz Alves',
    localStart: '15:30',
    workplace: 2,
    localDate: '2026-12-02',
  });
  await seed(page, who, {
    patientName: 'Ana Souza',
    localStart: '08:30',
    workplace: 0,
    localDate: '2026-12-02',
  });
  await seed(page, who, {
    patientName: 'Juliana Rocha',
    localStart: '11:30',
    workplace: 1,
    localDate: '2026-12-02',
  });
  await seed(page, who, {
    patientName: 'Tiago Nunes',
    localStart: '08:00',
    localDate: '2026-12-03',
  });

  await page.goto('/');

  await expect(page.getByText('Quarta, 2 de dezembro')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hoje' })).toBeVisible();
  const rows = page.getByRole('list', { name: 'Consultas do dia' }).getByRole('listitem');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('08:30 – 09:30');
  await expect(rows.nth(0)).toContainText('Ana Souza');
  await expect(rows.nth(0)).toContainText('Clínica Bela Vista');
  await expect(rows.nth(1)).toContainText('11:30 – 12:30');
  await expect(rows.nth(1)).toContainText('Juliana Rocha');
  await expect(rows.nth(1)).toContainText('Odonto Centro');
  await expect(rows.nth(2)).toContainText('15:30 – 16:30');
  await expect(rows.nth(2)).toContainText('Beatriz Alves');
  await expect(rows.nth(2)).toContainText('Consultório Jardins');
  await expect(rows.nth(1).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    'rgb(201, 138, 0)',
  );
  await expect(page.getByText('Tiago Nunes')).toHaveCount(0);
});

test('the arrows step one day and dia opens that day', async ({ page }) => {
  await pinToday(page);
  const who = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, who, {
    patientName: 'Tiago Nunes',
    localStart: '08:00',
    localDate: '2026-12-03',
  });
  await page.goto('/');

  await page.getByRole('link', { name: 'Próximo dia' }).click();
  await expect(page).toHaveURL(new RegExp(`/\\?dia=2026-12-03$`));
  await expect(page.getByRole('heading', { name: 'Amanhã' })).toBeVisible();
  await expect(page.getByText(longDate('2026-12-03'))).toBeVisible();
  await expect(page.getByText('Tiago Nunes')).toBeVisible();

  await page.getByRole('link', { name: 'Próximo dia' }).click();
  await expect(page).toHaveURL(new RegExp(`/\\?dia=2026-12-04$`));
  await expect(page.getByRole('heading', { name: longDate('2026-12-04') })).toBeVisible();

  await page.goto('/');
  await page.getByRole('link', { name: 'Dia anterior' }).click();
  await expect(page).toHaveURL(new RegExp(`/\\?dia=2026-12-01$`));
  await expect(page.getByRole('heading', { name: 'Ontem' })).toBeVisible();
  await page.getByRole('link', { name: 'Próximo dia' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { name: 'Hoje' })).toBeVisible();

  await page.goto('/?dia=2026-12-10');
  await expect(page.getByRole('heading', { name: 'Quinta, 10 de dezembro' })).toBeVisible();
});

test('the day list says when it is loading, empty or could not load', async ({ page }) => {
  await dentist(page, ['Clínica Bela Vista']);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let fail = false;
  await page.route('**/appointments?*', async (route) => {
    if (fail) {
      await route.fulfill({
        status: 503,
        contentType: 'application/problem+json',
        body: JSON.stringify({ type: 'service_unavailable', title: 'x', status: 503 }),
      });
      return;
    }
    await held;
    await route.continue();
  });

  await page.goto('/');
  await expect(page.locator('main.day').getByRole('status')).toHaveText('Carregando…');
  release();
  await expect(page.getByText('Nenhuma consulta neste dia.')).toBeVisible();
  await expect(page.locator('.day__empty').getByRole('link', { name: 'Agendar' })).toBeVisible();

  fail = true;
  await page.goto('/?dia=2026-12-10');
  await expect(page.getByText('Não foi possível carregar.')).toBeVisible();
  await expect(page.getByText('Nenhuma consulta neste dia.')).toHaveCount(0);
  fail = false;
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByText('Nenhuma consulta neste dia.')).toBeVisible();
});

test('the header offers Agendar and never Cancelados', async ({ page }) => {
  await dentist(page, ['Clínica Bela Vista']);
  await page.goto('/');

  const header = page.getByRole('banner');
  await expect(header.getByRole('link', { name: 'Siso, ir para a agenda' })).toBeVisible();
  await expect(header.getByRole('link', { name: 'Ajustes' })).toBeVisible();
  await expect(page.getByText('Cancelados')).toHaveCount(0);
  const inHeader = header.getByRole('link', { name: 'Agendar', exact: true });
  const floating = page.locator('.fab');
  if (test.info().project.name === 'desktop') {
    await expect(inHeader).toBeVisible();
    await expect(floating).toBeHidden();
  } else {
    await expect(inHeader).toBeHidden();
    await expect(floating).toBeVisible();
    await expect(floating).toHaveCSS('position', 'fixed');
  }
});

test('Agendar from a day opens the form on that day', async ({ page }) => {
  await pinToday(page);
  await dentist(page, ['Clínica Bela Vista']);

  await page.goto('/');
  await openForm(page);
  await expect(page.getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/?dia=2026-12-03');
  await openForm(page);
  await expect(page.getByRole('button', { name: 'Amanhã' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.goto('/?dia=2026-12-10');
  await openForm(page);
  await expect(page.getByRole('button', { name: 'Qui, 10/12' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('a dia that is not a real date shows today', async ({ page }) => {
  await dentist(page, ['Clínica Bela Vista']);
  for (const dia of ['2026-02-30', 'ontem', '2026-13-01']) {
    await page.goto(`/?dia=${dia}`);
    await expect(page.getByRole('heading', { name: 'Hoje' })).toBeVisible();
    await expect(page.getByText(longDate(dayIn()))).toBeVisible();
  }
});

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
    // A dialog over the day list.
    await expect(page.locator('.booking__backdrop')).toBeVisible();
    await expect(page.locator('.booking__form')).toHaveCSS('width', '480px');
  } else {
    await expect(page.locator('.booking__backdrop')).toBeHidden();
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

test('Local preselects the last workplace saved in this tab, else the first', async ({ page }) => {
  await dentist(page);
  await openForm(page);
  const chips = page.getByRole('group', { name: 'Local' }).getByRole('button');
  await expect(chips).toHaveText(['Clínica Bela Vista', 'Odonto Centro', 'Consultório Jardins']);
  await expect(chips.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(chips.nth(2).locator('.dot')).toHaveCSS('background-color', 'rgb(19, 138, 130)');

  await fill(page, 'Fernanda Dias', '09:00');
  await chips.nth(1).click();
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Fernanda Dias')).toBeVisible();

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
  await expect(page.getByRole('button', { name: 'Qui, 10/12' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-pressed', 'false');

  await date.fill('2025-03-04');
  await expect(page.getByRole('button', { name: 'Ter, 04/03' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('Paciente').fill('Paciente Antigo');
  await page.getByLabel('Início').fill('10:00');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page).toHaveURL(/\/\?dia=2025-03-04$/);
  await expect(page.getByText('Paciente Antigo')).toBeVisible();
});

test('Salvar books and shows the day of the booking', async ({ page }) => {
  const who = await dentist(page);
  const sent = bookings(page);
  await openForm(page);
  await page.getByRole('button', { name: 'Amanhã' }).click();
  await fill(page, 'Fernanda Dias', '14:30');
  await page.getByLabel('Telefone').fill('(11) 98765-4321');
  const submissionId = (await draft(page))?.submissionId;

  await page.getByRole('button', { name: 'Salvar' }).click();

  await expect(page).toHaveURL(new RegExp(`/\\?dia=${dayIn(1)}$`));
  await expect(page.getByRole('heading', { name: 'Amanhã' })).toBeVisible();
  const row = page.getByRole('listitem').filter({ hasText: 'Fernanda Dias' });
  await expect(row).toContainText('14:30 – 15:30');
  await expect(row).toContainText('Clínica Bela Vista');
  expect(sent()).toEqual([
    {
      submissionId,
      patientName: 'Fernanda Dias',
      patientPhone: '11987654321',
      workplaceId: who.workplaces[0]?.id,
      localDate: dayIn(1),
      localStart: '14:30',
      durationMinutes: 60,
      overlapConfirmed: false,
    },
  ]);
  expect(await stored(who)).toEqual([
    { patient_name: 'Fernanda Dias', submission_id: submissionId },
  ]);
  expect(await draft(page)).toBeNull();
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

test('Fechar discards the draft and returns to the day', async ({ page }) => {
  await dentist(page, ['Clínica Bela Vista']);
  await page.goto(`/?dia=${dayIn(1)}`);
  await openForm(page);
  await fill(page, 'Fernanda Dias', '14:30');
  const first = (await draft(page))?.submissionId;

  await page.getByRole('button', { name: 'Fechar' }).click();

  await expect(page).toHaveURL(new RegExp(`/\\?dia=${dayIn(1)}$`));
  await expect(page.getByRole('heading', { name: 'Amanhã' })).toBeVisible();
  expect(await draft(page)).toBeNull();
  await openForm(page);
  await expect(page.getByLabel('Paciente')).toHaveValue('');
  await page.getByLabel('Paciente').fill('Outra');
  expect((await draft(page))?.submissionId).not.toBe(first);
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
  const rows = sheet(page).locator('.sheet__row');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('14:00 – 15:00');
  await expect(rows.nth(0)).toContainText('Marcos Pereira');
  await expect(rows.nth(0)).toContainText('Consultório Jardins');
  await expect(rows.nth(1)).toContainText('15:00 – 16:00');
  await expect(rows.nth(1)).toContainText('Juliana Rocha');
  await expect(
    page.getByText(
      'Nada foi salvo ainda. Você pode manter as duas consultas ou ajustar o horário.',
    ),
  ).toBeVisible();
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
  await expect(page.getByText('Marcos Pereira')).toBeVisible();
  await expect(page.getByText('Fernanda Dias')).toBeVisible();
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
  const submissionId = (await draft(page))?.submissionId;
  // The first send landed, at 09:00 at Odonto Centro; its answer never came back.
  await asOwner((client) =>
    client.query(
      `insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
         local_date, local_start, duration_minutes)
       values ($1, $2, $3, $4, 'Fernanda Dias', $5, '09:00', 60)`,
      [randomUUID(), who.tenantId, submissionId, who.workplaces[1]?.id, dayIn(1)],
    ),
  );

  await page.getByRole('button', { name: 'Salvar' }).click();

  await expect(
    sheet(page).getByRole('heading', { name: 'Essa consulta já estava salva' }),
  ).toBeVisible();
  await expect(
    page.getByText('O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:'),
  ).toBeVisible();
  const row = sheet(page).locator('.sheet__row');
  await expect(row).toContainText('Amanhã, 09:00');
  await expect(row).toContainText('Fernanda Dias');
  await expect(row).toContainText('Odonto Centro');
  await expect(page.getByText('Corrigir esta consulta')).toHaveCount(0);
  expect(await stored(who)).toHaveLength(1);

  await page.getByRole('button', { name: 'Ver na agenda' }).click();
  await expect(page).toHaveURL(new RegExp(`/\\?dia=${dayIn(1)}$`));
  await expect(
    page.getByRole('list', { name: 'Consultas do dia' }).getByText('Fernanda Dias'),
  ).toBeVisible();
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
  await expect(page.getByText('Carlos Lima')).toBeVisible();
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
  await expect(page.getByText('Fernanda Dias')).toBeVisible();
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
