import type { Locator, Page, Route } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  agendaShown,
  agendar,
  asOwner,
  dentist,
  type Dentist,
  desktopOnly,
  expect,
  isDesktop,
  newContext,
  phoneOnly,
  pinClock,
  seed,
  test,
} from './support.js';

/** The Monday the captures draw: 30 November 2026, with the clock at 10:20. */
const MONDAY = '2026-11-30';

/** The workplace colours by position, as `src/shared/workplace.ts` has them. */
const COLOURS = ['rgb(124, 92, 255)', 'rgb(201, 138, 0)', 'rgb(19, 138, 130)'];

/** `--muted`, the colour of an ended appointment. */
const MUTED = 'rgb(91, 84, 128)';

interface Week {
  who: Dentist;
  ids: Record<string, string>;
}

/**
 * Moves a running clock forward to `time` on `day` in São Paulo and lets it run on from there.
 * The clock is not left paused: the app's query library delivers its results on a timer.
 */
async function jumpTo(page: Page, day: string, time: string): Promise<void> {
  await page.clock.pauseAt(new Date(`${day}T${time}-03:00`));
  await page.clock.resume();
}

/** A clock that runs from `time` on the captures' Monday, for the tests that move it forward. */
async function runClock(page: Page, time: string): Promise<void> {
  await page.clock.install({ time: new Date(`${MONDAY}T${time}-03:00`) });
}

/**
 * The Monday of capture 04, booked in three workplaces: Ana ended, Carlos in progress at 10:20,
 * Juliana, Marcos and Beatriz after. Signed in, with the clock at `time` in São Paulo.
 */
async function monday(page: Page, time: string | null = '10:20'): Promise<Week> {
  // With `null` the test runs its own clock, installed before this.
  if (time !== null) {
    await pinClock(page, MONDAY, time);
  }
  const who = await dentist(page);
  const rows = [
    { patientName: 'Ana Souza', localStart: '08:30', workplace: 0 },
    { patientName: 'Carlos Lima', localStart: '10:00', workplace: 0, patientPhone: '11900000001' },
    {
      patientName: 'Juliana Rocha',
      localStart: '11:30',
      workplace: 1,
      patientPhone: '11900000002',
    },
    {
      patientName: 'Marcos Pereira',
      localStart: '14:00',
      workplace: 2,
      patientPhone: '11900000003',
    },
    { patientName: 'Beatriz Alves', localStart: '15:30', workplace: 2 },
  ];
  const ids: Record<string, string> = {};
  for (const row of rows) {
    ids[row.patientName] = await seed(page, who, { ...row, localDate: MONDAY });
  }
  return { who, ids };
}

async function open(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  if (path.startsWith('/consulta/')) {
    // The phone's appointment screen has no tabs: it is shown once its name is.
    await expect(consulta(page).getByRole('heading', { level: 1 })).toBeVisible();
  } else {
    await agendaShown(page);
  }
}

/** The text colour of an element: an ended appointment's is the muted one. */
function colour(locator: Locator): Promise<string> {
  return locator.evaluate((element) => getComputedStyle(element).color);
}

/** Today's part of the agenda: the whole screen on the phone, the left panel on the desktop. */
function today(page: Page): Locator {
  return isDesktop() ? page.getByRole('complementary', { name: 'Hoje' }) : page.locator('main');
}

/** The week's label: over the title on the phone, in the header on the desktop. */
function weekLabel(page: Page): Locator {
  return page.locator(isDesktop() ? '.topbar__label' : '.agenda__line');
}

/** The day headings of the week on screen, in order. */
function dayNames(page: Page): Locator {
  return page.locator('[id^="dia-"]');
}

/** An appointment in the week: a row on the phone, a card on the desktop. */
function inWeek(page: Page, name: string): Locator {
  return isDesktop()
    ? page.getByTestId('week-card').filter({ hasText: name })
    : page.locator('.week__row').filter({ hasText: name });
}

/** Where an opened appointment is drawn: the screen on the phone, the side panel on the desktop. */
function consulta(page: Page): Locator {
  return isDesktop() ? page.getByRole('dialog', { name: 'Consulta' }) : page.locator('main');
}

const card = (page: Page) => today(page).locator('.now-card');
const loader = (page: Page) => page.getByRole('status');
const failure = (page: Page) => page.getByRole('alert');
const free = (page: Page) => page.getByText('Livre', { exact: true });

/** The `from=…&to=…` of every `GET /appointments` the page sends from now on. */
function reads(page: Page): () => string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (request.method() === 'GET' && url.pathname === '/appointments') {
      sent.push(url.search.slice(1));
    }
  });
  return () => sent;
}

/** Holds every request to `pattern` until `release` is called. */
async function hold(page: Page, pattern: string): Promise<() => Promise<void>> {
  const held: Route[] = [];
  let open = false;
  await page.route(pattern, async (route) => {
    if (open) {
      await route.continue();
    } else {
      held.push(route);
    }
  });
  return async () => {
    open = true;
    await Promise.all(held.map((route) => route.continue()));
  };
}

const APPOINTMENTS = '**/appointments?*';

async function fail(page: Page, pattern: string): Promise<void> {
  await page.route(pattern, (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'internal_error', title: 'Internal error', status: 500 }),
    }),
  );
}

/** The page goes to the background and comes back, as when the phone is unlocked. */
async function hideAndShow(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const state of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    }
  });
}

// S1 - Hoje on the phone

test("Hoje shows the date line of the tenant's zone, the title and the tabs", async ({ page }) => {
  phoneOnly();
  // 22:30 on Wednesday in São Paulo, already Thursday in UTC.
  await page.clock.setFixedTime(new Date('2026-12-03T01:30:00Z'));
  await dentist(page, ['Clínica Bela Vista']);

  await expect(page.locator('.agenda__line')).toHaveText('Quarta, 2 de dezembro');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');
  const tabs = page.getByRole('navigation', { name: 'Visão' });
  await expect(tabs.getByRole('link', { name: 'Hoje' })).toHaveAttribute('aria-current', 'page');
  await expect(tabs.getByRole('link', { name: 'Semana' })).not.toHaveAttribute('aria-current');
  await expect(page.getByText('Cancelados')).toHaveCount(0);

  // 00:30 on Thursday in São Paulo.
  await page.clock.setFixedTime(new Date('2026-12-03T03:30:00Z'));
  await open(page);
  await expect(page.locator('.agenda__line')).toHaveText('Quinta, 3 de dezembro');
});

test("yesterday's appointment still running is on Hoje until it ends", async ({ page }) => {
  phoneOnly();
  await pinClock(page, '2026-12-02', '00:15');
  const who = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '23:30',
    durationMinutes: 90,
  });
  await seed(page, who, {
    patientName: 'Renata Costa',
    localDate: '2026-12-01',
    localStart: '22:00',
  });

  await open(page);
  await expect(card(page)).toHaveCount(1);
  await expect(card(page)).toContainText('Agora');
  await expect(card(page)).toContainText('23:30 – 01:00');
  await expect(card(page)).toContainText('Paulo Mendes');
  await expect(page.getByText('Renata Costa')).toHaveCount(0);

  await pinClock(page, '2026-12-02', '01:00');
  await open(page);
  await expect(page.getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(page.getByText('Paulo Mendes')).toHaveCount(0);
  await expect(page.getByText('Renata Costa')).toHaveCount(0);
});

test('Hoje shows the card in progress, Depois and Mais cedo', async ({ page }) => {
  phoneOnly();
  await monday(page);
  await open(page);

  // The appointment in progress.
  await expect(card(page)).toHaveCount(1);
  await expect(card(page).locator('.now-card__badge')).toHaveText('Agora');
  await expect(card(page).locator('.now-card__range')).toHaveText('10:00 – 11:00');
  await expect(card(page).getByRole('link', { name: 'Carlos Lima' })).toBeVisible();
  await expect(card(page)).toContainText('Clínica Bela Vista');
  const call = card(page).getByRole('link', { name: 'Ligar' });
  await expect(call).toHaveAttribute('href', 'tel:+5511900000001');
  const chat = card(page).getByRole('link', { name: 'WhatsApp' });
  await expect(chat).toHaveAttribute('href', 'https://wa.me/5511900000001');
  await expect(chat).toHaveAttribute('target', '_blank');
  await expect(chat).toHaveAttribute('rel', 'noopener noreferrer');

  // Depois: the upcoming ones, in the order read.
  await expect(page.getByText('Depois', { exact: true })).toBeVisible();
  const later = page.getByRole('list', { name: 'Depois' }).getByRole('listitem');
  await expect(later).toHaveCount(3);
  await expect(later.locator('.row__time')).toHaveText(['11:30', '14:00', '15:30']);
  await expect(later.locator('.row__name')).toHaveText([
    'Juliana Rocha',
    'Marcos Pereira',
    'Beatriz Alves',
  ]);
  await expect(later.locator('.row__place')).toHaveText([
    'Odonto Centro',
    'Consultório Jardins',
    'Consultório Jardins · sem telefone',
  ]);
  const dots = later.getByTestId('workplace-dot');
  await expect(dots.nth(0)).toHaveCSS('background-color', COLOURS[1] ?? '');
  await expect(dots.nth(1)).toHaveCSS('background-color', COLOURS[2] ?? '');

  // A row with a phone has the two icon links; one without has none.
  const juliana = later.nth(0);
  await expect(juliana.getByRole('link', { name: 'Ligar para Juliana Rocha' })).toHaveAttribute(
    'href',
    'tel:+5511900000002',
  );
  const whatsapp = juliana.getByRole('link', { name: 'Abrir WhatsApp de Juliana Rocha' });
  await expect(whatsapp).toHaveAttribute('href', 'https://wa.me/5511900000002');
  await expect(whatsapp).toHaveAttribute('target', '_blank');
  await expect(whatsapp).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(later.nth(2).getByRole('link')).toHaveText(['Beatriz Alves']);

  // Mais cedo: one ended appointment is named, several are counted.
  const earlier = page.getByRole('button', { name: /^Mais cedo/ });
  await expect(earlier.locator('.earlier__line')).toHaveText('Mais cedo: 08:30 Ana Souza');
  await expect(earlier.locator('.earlier__toggle')).toHaveText('Ver');
  await expect(page.getByText('Ana Souza', { exact: true })).toHaveCount(0);

  await pinClock(page, MONDAY, '12:00');
  await open(page);
  await expect(card(page)).toContainText('Juliana Rocha');
  await expect(earlier.locator('.earlier__line')).toHaveText('Mais cedo: 2 consultas');
});

test('with nothing in progress the next appointment is the card with Próxima', async ({ page }) => {
  phoneOnly();
  await monday(page, '09:30');
  await open(page);

  await expect(card(page)).toHaveCount(1);
  await expect(card(page).locator('.now-card__badge')).toHaveText('Próxima');
  await expect(card(page)).not.toContainText('Agora');
  await expect(card(page)).toContainText('10:00 – 11:00');
  await expect(card(page)).toContainText('Carlos Lima');
  const later = page.getByRole('list', { name: 'Depois' }).getByRole('listitem');
  await expect(later.locator('.row__name')).toHaveText([
    'Juliana Rocha',
    'Marcos Pereira',
    'Beatriz Alves',
  ]);

  // The last upcoming one is the card, and nothing is left for "Depois".
  await pinClock(page, MONDAY, '15:00');
  await open(page);
  await expect(card(page).locator('.now-card__badge')).toHaveText('Próxima');
  await expect(card(page)).toContainText('Beatriz Alves');
  await expect(page.getByText('Depois', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Depois' })).toHaveCount(0);
});

test('a card without a phone reads sem telefone', async ({ page }) => {
  phoneOnly();
  await monday(page, '15:40');
  await open(page);

  await expect(card(page).locator('.now-card__badge')).toHaveText('Agora');
  await expect(card(page)).toContainText('Beatriz Alves');
  await expect(card(page)).toContainText('sem telefone');
  await expect(card(page).getByRole('link')).toHaveText(['Beatriz Alves']);
});

test('Ver lists the ended appointments and Ocultar folds them', async ({ page }) => {
  phoneOnly();
  await monday(page, '12:00');
  await open(page);

  const fold = page.getByRole('button', { name: /^Mais cedo/ });
  const list = page.getByRole('list', { name: 'Mais cedo' });
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await expect(list).toHaveCount(0);

  await fold.getByText('Ver').click();

  await expect(fold).toHaveAttribute('aria-expanded', 'true');
  await expect(fold.locator('.earlier__toggle')).toHaveText('Ocultar');
  const rows = list.getByRole('listitem');
  await expect(rows.locator('.row__name')).toHaveText(['Ana Souza', 'Carlos Lima']);
  await expect(rows.locator('.row__time')).toHaveText(['08:30', '10:00']);
  await expect(rows.nth(0)).toHaveClass(/row--ended/);
  await expect(rows.nth(1)).toHaveClass(/row--ended/);
  // Greyed: the muted colour, not the one of a row of "Depois".
  const upcoming = page.getByRole('list', { name: 'Depois' }).locator('.row__name').first();
  expect(await colour(rows.nth(0).locator('.row__name'))).toBe(MUTED);
  expect(await colour(rows.nth(1).locator('.row__time'))).toBe(MUTED);
  expect(await colour(upcoming)).not.toBe(MUTED);
  await expect(rows.nth(0).locator('.row__place')).toHaveText('Clínica Bela Vista · sem telefone');
  await expect(rows.nth(0).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    COLOURS[0] ?? '',
  );
  await expect(rows.nth(1).getByRole('link', { name: 'Ligar para Carlos Lima' })).toHaveAttribute(
    'href',
    'tel:+5511900000001',
  );
  await expect(
    rows.nth(1).getByRole('link', { name: 'Abrir WhatsApp de Carlos Lima' }),
  ).toHaveAttribute('href', 'https://wa.me/5511900000001');

  await fold.getByText('Ocultar').click();
  await expect(list).toHaveCount(0);
  await expect(fold.locator('.earlier__toggle')).toHaveText('Ver');

  // Opened again, Hoje shows it folded.
  await fold.getByText('Ver').click();
  await expect(list).toBeVisible();
  await page.getByRole('link', { name: 'Semana', exact: true }).click();
  await expect(page).toHaveURL(/\/semana$/);
  await page.getByRole('link', { name: 'Hoje', exact: true }).click();
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await expect(list).toHaveCount(0);
});

test('a free day shows Dia livre, the next appointment and when the agenda was read', async ({
  page,
}) => {
  // A running clock: the time of the read and the time on the clock come apart below.
  await page.clock.install({ time: new Date('2026-12-02T07:30:00-03:00') });
  const who = await dentist(page);
  await seed(page, who, {
    patientName: 'Tiago Nunes',
    localDate: '2026-12-03',
    localStart: '08:00',
  });
  await seed(page, who, {
    patientName: 'Lúcia Freitas',
    localDate: '2026-12-10',
    localStart: '08:00',
  });
  await jumpTo(page, '2026-12-02', '07:42:00');
  await open(page);

  await expect(today(page).getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(today(page).getByText('Nenhuma consulta hoje, em nenhum local.')).toBeVisible();
  await expect(today(page).getByRole('link', { name: 'Agendar consulta' })).toBeVisible();
  await expect(today(page).locator('.next')).toHaveText('Próxima: amanhã, 08:00 · Tiago Nunes');
  await expect(today(page).locator('.next strong')).toHaveText('amanhã, 08:00');
  await expect(today(page).getByText('Agenda atualizada às 07:42')).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  if (!isDesktop()) {
    await expect(page.locator('.fab')).toHaveCount(0);
  }

  // Five minutes on, with no new read, it is still the time of the last one.
  await page.waitForLoadState('networkidle');
  const sent = reads(page);
  await page.clock.fastForward('05:00');
  await page.clock.fastForward(16_000);
  await expect(today(page).getByText('Agenda atualizada às 07:42')).toBeVisible();
  expect(sent()).toEqual([]);
  // A new read gives its own time.
  await hideAndShow(page);
  await expect(today(page).getByText('Agenda atualizada às 07:47')).toBeVisible();
  expect(sent().length).toBeGreaterThan(0);

  // A later day names its date.
  await jumpTo(page, '2026-12-06', '09:05:00');
  await open(page);
  await expect(today(page).getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(today(page).locator('.next')).toHaveText(
    'Próxima: Qui, 10/12, 08:00 · Lúcia Freitas',
  );
  await expect(today(page).getByText('Agenda atualizada às 09:05')).toBeVisible();
});

test('Dia livre with nothing ahead shows no Próxima line', async ({ page }) => {
  phoneOnly();
  await pinClock(page, '2026-12-02', '07:42');
  const who = await dentist(page, ['Clínica Bela Vista']);
  await open(page);

  await expect(page.getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(page.locator('.next')).toHaveCount(0);
  await expect(page.getByText('Próxima')).toHaveCount(0);
  await expect(page.getByText('Agenda atualizada às 07:42')).toBeVisible();

  // 41 days ahead is past what Hoje reads.
  await seed(page, who, {
    patientName: 'Tiago Nunes',
    localDate: '2027-01-12',
    localStart: '08:00',
  });
  await open(page);
  await expect(page.getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(page.getByText('Próxima')).toHaveCount(0);

  // 40 days ahead is the last day it reads.
  await seed(page, who, {
    patientName: 'Lúcia Freitas',
    localDate: '2027-01-11',
    localStart: '09:00',
  });
  await open(page);
  await expect(page.locator('.next')).toHaveText('Próxima: Seg, 11/01, 09:00 · Lúcia Freitas');
});

test('once every appointment has ended Hoje says so', async ({ page }) => {
  phoneOnly();
  const { who } = await monday(page, '18:00');
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });
  await open(page);

  await expect(card(page)).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
  await expect(page.getByText('Sem mais consultas hoje.')).toBeVisible();
  await expect(page.locator('.next')).toHaveText('Próxima: amanhã, 09:00 · Paulo Mendes');
  await expect(page.getByText('Agenda atualizada às 18:00')).toBeVisible();
  const fold = page.getByRole('button', { name: /^Mais cedo/ });
  await expect(fold.locator('.earlier__line')).toHaveText('Mais cedo: 5 consultas');
  await fold.click();
  await expect(page.getByRole('list', { name: 'Mais cedo' }).getByRole('listitem')).toHaveCount(5);
});

test('a patient name on Hoje opens the appointment', async ({ page }) => {
  const { ids } = await monday(page);
  await open(page);

  await card(page).getByRole('link', { name: 'Carlos Lima' }).click();

  await expect(page).toHaveURL(
    new RegExp(`/consulta/${ids['Carlos Lima'] ?? ''}\\?dia=2026-11-30$`),
  );
  await expect(consulta(page).getByRole('heading', { level: 1 })).toHaveText('Carlos Lima');

  await open(page);
  await today(page).getByRole('link', { name: 'Marcos Pereira', exact: true }).click();

  await expect(page).toHaveURL(
    new RegExp(`/consulta/${ids['Marcos Pereira'] ?? ''}\\?dia=2026-11-30$`),
  );
  await expect(consulta(page).getByRole('heading', { level: 1 })).toHaveText('Marcos Pereira');
});

test('Agendar from the agenda opens the form with Hoje selected', async ({ page }) => {
  await monday(page);
  const selected = async () => {
    await expect(page).toHaveURL(/\/agendar$/);
    await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hoje', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'Amanhã' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  };

  // From Hoje with appointments.
  await open(page);
  await agendar(page).click();
  await selected();

  // From another week: still today.
  await open(page, '/semana?de=2026-12-14');
  await agendar(page).click();
  await selected();

  // From a free day.
  await pinClock(page, '2026-12-02', '07:42');
  await open(page);
  await today(page).getByRole('link', { name: 'Agendar consulta' }).click();
  await selected();
});

test('the clock moves Próxima to Agora and folds an ended one without a request', async ({
  page,
}) => {
  phoneOnly();
  await runClock(page, '09:50:00');
  await monday(page, null);
  await open(page);
  await expect(card(page).locator('.now-card__badge')).toHaveText('Próxima');
  await expect(card(page)).toContainText('Carlos Lima');
  const fold = page.getByRole('button', { name: /^Mais cedo/ });
  await expect(fold.locator('.earlier__line')).toHaveText('Mais cedo: 08:30 Ana Souza');
  await page.waitForLoadState('networkidle');
  const sent = reads(page);
  let loads = 0;
  page.on('load', () => loads++);

  // 09:59:45, still before the start.
  await page.clock.pauseAt(new Date(`${MONDAY}T09:59:45-03:00`));
  await expect(card(page).locator('.now-card__badge')).toHaveText('Próxima');

  // 30 seconds later the appointment has started, and "now" was read again within them.
  await page.clock.fastForward(30_000);
  await page.clock.resume();
  await expect(card(page).locator('.now-card__badge')).toHaveText('Agora');
  await expect(card(page)).toContainText('Carlos Lima');

  // Past 11:00: it has ended, and the next one takes the card.
  await page.clock.fastForward('01:00:00');
  await expect(card(page).locator('.now-card__badge')).toHaveText('Próxima');
  await expect(card(page)).toContainText('Juliana Rocha');
  await expect(fold.locator('.earlier__line')).toHaveText('Mais cedo: 2 consultas');
  expect(sent()).toEqual([]);
  expect(loads).toBe(0);
});

test('a new day reads the appointments again', async ({ page }) => {
  phoneOnly();
  await runClock(page, '23:50:00');
  const { who } = await monday(page, null);
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });
  await open(page);
  await expect(page.locator('.agenda__line')).toHaveText('Segunda, 30 de novembro');
  await page.waitForLoadState('networkidle');
  const sent = reads(page);

  await page.clock.fastForward('10:30');

  await expect(page.locator('.agenda__line')).toHaveText('Terça, 1 de dezembro');
  await expect.poll(sent).toEqual(['from=2026-11-30&to=2027-01-10']);
  await expect(card(page).locator('.now-card__badge')).toHaveText('Próxima');
  await expect(card(page)).toContainText('Paulo Mendes');
});

// S2 - Semana on the phone

test('the tabs switch between Hoje and Semana and a swipe does nothing', async ({ page }) => {
  phoneOnly();
  await monday(page);
  await open(page);
  const tabs = page.getByRole('navigation', { name: 'Visão' });

  await tabs.getByRole('link', { name: 'Semana' }).click();

  await expect(page).toHaveURL(/\/semana$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana');
  await expect(tabs.getByRole('link', { name: 'Semana' })).toHaveAttribute('aria-current', 'page');
  await expect(tabs.getByRole('link', { name: 'Hoje' })).not.toHaveAttribute('aria-current');
  await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');
  await expect(dayNames(page)).toHaveText([
    'Seg 30 · hoje',
    'Ter 1',
    'Qua 2',
    'Qui 3',
    'Sex 4',
    'Sáb 5',
  ]);

  // A horizontal drag across the list.
  const touch = await page.context().newCDPSession(page);
  const point = (x: number) => [{ x, y: 500 }];
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(340) });
  for (const x of [280, 200, 120, 40]) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(x) });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page).toHaveURL(/\/semana$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana');
  await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');

  await tabs.getByRole('link', { name: 'Hoje' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');
});

test('the week shows Sunday only when it has an appointment', async ({ page }) => {
  await pinClock(page, MONDAY, '10:20');
  const who = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, who, {
    patientName: 'Helena Duarte',
    localDate: '2026-12-06',
    localStart: '10:00',
  });

  await open(page, '/semana');
  await expect(dayNames(page)).toHaveText([
    'Seg 30 · hoje',
    'Ter 1',
    'Qua 2',
    'Qui 3',
    'Sex 4',
    'Sáb 5',
    'Dom 6',
  ]);
  await expect(free(page)).toHaveCount(6);
  await expect(page.getByRole('region', { name: 'Dom 6' })).toContainText('Helena Duarte');

  // The next week has nothing on Sunday.
  await open(page, '/semana?de=2026-12-07');
  await expect(dayNames(page)).toHaveText([
    'Seg 7',
    'Ter 8',
    'Qua 9',
    'Qui 10',
    'Sex 11',
    'Sáb 12',
  ]);
  await expect(free(page)).toHaveCount(6);
});

test("Semana lists every workplace's appointments under their days", async ({ page }) => {
  phoneOnly();
  const { who } = await monday(page);
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
    workplace: 1,
  });
  await seed(page, who, {
    patientName: 'Clara Ribeiro',
    localDate: '2026-12-05',
    localStart: '23:30',
    durationMinutes: 90,
    workplace: 2,
  });
  await open(page, '/semana');

  const mondayRows = page.getByRole('region', { name: 'Seg 30 · hoje' }).getByRole('link');
  await expect(mondayRows.locator('.week__time')).toHaveText([
    '08:30',
    '10:00',
    '11:30',
    '14:00',
    '15:30',
  ]);
  await expect(mondayRows.locator('.week__name')).toHaveText([
    'Ana Souza',
    'Carlos Lima',
    'Juliana Rocha',
    'Marcos Pereira',
    'Beatriz Alves',
  ]);
  await expect(mondayRows.locator('.week__place')).toHaveText([
    'Clínica Bela Vista',
    'Clínica Bela Vista',
    'Odonto Centro',
    'Consultório Jardins',
    'Consultório Jardins',
  ]);
  const dots = mondayRows.getByTestId('workplace-dot');
  await expect(dots.nth(0)).toHaveCSS('background-color', COLOURS[0] ?? '');
  await expect(dots.nth(2)).toHaveCSS('background-color', COLOURS[1] ?? '');
  await expect(dots.nth(3)).toHaveCSS('background-color', COLOURS[2] ?? '');

  // The one in progress says so; the ended one is greyed; the others are neither.
  await expect(mondayRows.locator('.week__now')).toHaveText(['agora']);
  await expect(mondayRows.nth(1)).toContainText('agora');
  await expect(mondayRows.nth(0)).toHaveClass(/week__row--ended/);
  expect(await colour(mondayRows.nth(0).locator('.week__name'))).toBe(MUTED);
  expect(await colour(mondayRows.nth(0).locator('.week__time'))).toBe(MUTED);
  expect(await colour(mondayRows.nth(2).locator('.week__name'))).not.toBe(MUTED);
  await expect(mondayRows.nth(2)).not.toHaveClass(/week__row--ended/);

  await expect(page.getByRole('region', { name: 'Ter 1' }).getByRole('link')).toHaveText([
    /09:00.*Paulo Mendes.*Odonto Centro/,
  ]);
  // Past midnight it still belongs to its own date, and Sunday stays out.
  await expect(page.getByRole('region', { name: 'Sáb 5' }).getByRole('link')).toHaveText([
    /23:30.*Clara Ribeiro.*Consultório Jardins/,
  ]);
  await expect(dayNames(page)).toHaveCount(6);
  for (const day of ['Qua 2', 'Qui 3', 'Sex 4']) {
    await expect(page.getByRole('region', { name: day })).toHaveText(`${day}Livre`);
  }
  await expect(free(page)).toHaveCount(3);
});

test('the week label gives its Monday and Saturday', async ({ page }) => {
  await pinClock(page, MONDAY, '10:20');
  const who = await dentist(page, ['Clínica Bela Vista']);

  await open(page, '/semana');
  await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');
  await open(page, '/semana?de=2026-12-07');
  await expect(weekLabel(page)).toHaveText('7 – 12 dez');
  await open(page, '/semana?de=2026-12-28');
  await expect(weekLabel(page)).toHaveText('28 dez – 2 jan');

  // With Sunday on screen the label still ends on Saturday.
  await seed(page, who, {
    patientName: 'Helena Duarte',
    localDate: '2026-12-06',
    localStart: '10:00',
  });
  await open(page, '/semana');
  await expect(dayNames(page)).toHaveCount(7);
  await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');
});

test('the week arrows move seven days and de opens its week', async ({ page }) => {
  await pinClock(page, MONDAY, '10:20');
  await dentist(page, ['Clínica Bela Vista']);
  await open(page, '/semana');

  await page.getByRole('link', { name: 'Próxima semana' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-12-07$/);
  await expect(weekLabel(page)).toHaveText('7 – 12 dez');
  await expect(dayNames(page).first()).toHaveText('Seg 7');

  await page.getByRole('link', { name: 'Semana anterior' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-11-30$/);
  await page.getByRole('link', { name: 'Semana anterior' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-11-23$/);
  await expect(weekLabel(page)).toHaveText('23 – 28 nov');

  // A Thursday and a Sunday open the week they belong to; what is no date opens this week.
  await open(page, '/semana?de=2026-12-10');
  await expect(weekLabel(page)).toHaveText('7 – 12 dez');
  await open(page, '/semana?de=2026-12-13');
  await expect(weekLabel(page)).toHaveText('7 – 12 dez');
  await open(page, '/semana?de=2026-02-30');
  await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');
  await expect(dayNames(page).first()).toHaveText('Seg 30 · hoje');
});

test('an appointment in the week opens its screen', async ({ page }) => {
  const { ids } = await monday(page);
  await open(page, '/semana');

  await inWeek(page, 'Juliana Rocha').click();

  await expect(page).toHaveURL(
    new RegExp(`/consulta/${ids['Juliana Rocha'] ?? ''}\\?dia=2026-11-30$`),
  );
  await expect(consulta(page).getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha');
});

// S3 - the appointment screen

test('the appointment screen shows the place, the patient, the time and the phone', async ({
  page,
}) => {
  const { ids } = await monday(page);
  await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=2026-11-30`);
  const screen = consulta(page);

  await expect(screen.locator('.consulta__place')).toHaveText('Odonto Centro');
  await expect(screen.locator('.consulta__place').getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    COLOURS[1] ?? '',
  );
  await expect(screen.getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha');
  await expect(screen.locator('.consulta__when')).toHaveText(
    'Segunda, 30 nov · 11:30 – 12:30 · 60 min',
  );
  await expect(screen.locator('.consulta__when strong')).toHaveText('11:30 – 12:30');
  await expect(screen.getByText('(11) 90000-0002')).toBeVisible();
  await expect(screen.getByRole('link', { name: 'Ligar' })).toHaveAttribute(
    'href',
    'tel:+5511900000002',
  );
  const chat = screen.getByRole('link', { name: 'WhatsApp' });
  await expect(chat).toHaveAttribute('href', 'https://wa.me/5511900000002');
  await expect(chat).toHaveAttribute('target', '_blank');
  await expect(chat).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(
    screen.getByText('Abre o telefone ou o WhatsApp, sem mensagem pronta.'),
  ).toBeVisible();
  // The actions of the later slices are not here (AD-013).
  await expect(screen.getByRole('button')).toHaveCount(0);
  await expect(screen.getByRole('link')).toHaveText(['Hoje', 'Ligar', 'WhatsApp']);
});

test('an appointment without a phone shows sem telefone and no links', async ({ page }) => {
  phoneOnly();
  const { ids } = await monday(page);
  await open(page, `/consulta/${ids['Ana Souza'] ?? ''}?dia=2026-11-30`);

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ana Souza');
  await expect(page.locator('.consulta__phone')).toHaveText('sem telefone');
  await expect(page.getByRole('link', { name: 'Ligar' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'WhatsApp' })).toHaveCount(0);
  await expect(page.getByText('Abre o telefone')).toHaveCount(0);
});

test('the back link reads Hoje for today and Semana for another day', async ({ page }) => {
  phoneOnly();
  const { who, ids } = await monday(page);
  const tuesday = await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });

  await open(page, `/consulta/${ids['Juliana Rocha'] ?? ''}?dia=2026-11-30`);
  await expect(page.locator('.back')).toHaveText('Hoje');
  await expect(page.locator('.back')).toHaveAttribute('href', '/');
  await page.locator('.back').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');

  await open(page, `/consulta/${tuesday}?dia=2026-12-01`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Paulo Mendes');
  await expect(page.locator('.back')).toHaveText('Semana');
  await expect(page.locator('.back')).toHaveAttribute('href', '/semana?de=2026-12-01');
  await page.locator('.back').click();
  await expect(page).toHaveURL(/\/semana\?de=2026-12-01$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana');
});

test('an appointment that is not there says Consulta não encontrada', async ({ page }) => {
  const { ids } = await monday(page);
  const id = ids['Juliana Rocha'] ?? '';
  const paths = [
    `/consulta/${id}?dia=2026-12-01`,
    `/consulta/${randomUUID()}?dia=2026-11-30`,
    `/consulta/${id}`,
    `/consulta/${id}?dia=2026-02-30`,
  ];
  for (const path of paths) {
    await page.goto(path);
    const screen = consulta(page);
    await expect(screen.getByRole('heading', { level: 1 })).toHaveText('Consulta não encontrada.');
    await expect(screen.getByRole('link', { name: 'Ver agenda' })).toHaveAttribute('href', '/');
    await expect(screen.getByText('Juliana Rocha')).toHaveCount(0);
  }

  await consulta(page).getByRole('link', { name: 'Ver agenda' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(card(page)).toContainText('Carlos Lima');
});

// S4 - today and the week on one desktop page

test('the desktop shows the header, today on the left and the week on the right', async ({
  page,
}) => {
  desktopOnly();
  const { who } = await monday(page);
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
    workplace: 1,
  });

  for (const path of ['/', '/semana']) {
    await open(page, path);

    // The header.
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Siso, ir para a agenda' })).toBeVisible();
    await expect(header.getByRole('navigation', { name: 'Visão' }).getByRole('link')).toHaveText([
      'Hoje',
      'Semana',
    ]);
    await expect(header.getByRole('link', { name: 'Semana anterior' })).toBeVisible();
    await expect(header.getByRole('heading', { level: 1 })).toHaveText('30 nov – 5 dez');
    await expect(header.getByRole('link', { name: 'Próxima semana' })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Agendar', exact: true })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Ajustes' })).toBeVisible();
    await expect(page.getByText('Cancelados')).toHaveCount(0);

    // Today, on the left.
    const left = today(page);
    await expect(card(page)).toHaveCount(1);
    await expect(card(page).locator('.now-card__badge')).toHaveText('Agora');
    await expect(card(page).locator('.now-card__range')).toHaveText('10:00 – 11:00');
    await expect(card(page)).toContainText('Carlos Lima');
    await expect(card(page)).toContainText('Clínica Bela Vista');
    await expect(card(page).getByRole('link', { name: 'Ligar' })).toHaveAttribute(
      'href',
      'tel:+5511900000001',
    );
    await expect(card(page).getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/5511900000001',
    );
    await expect(left.getByText('Depois, hoje')).toBeVisible();
    const later = left.locator('.desk__later-row');
    await expect(later.locator('.desk__later-time')).toHaveText(['11:30', '14:00', '15:30']);
    await expect(later.locator('.desk__later-name')).toHaveText([
      'Juliana Rocha',
      'Marcos Pereira',
      'Beatriz Alves',
    ]);
    await expect(later.locator('.desk__later-place')).toHaveText([
      'Odonto Centro',
      'Consultório Jardins',
      'Consultório Jardins',
    ]);
    await expect(later.getByTestId('workplace-dot').first()).toHaveCSS(
      'background-color',
      COLOURS[1] ?? '',
    );
    // No call icons and no fold on the desktop.
    await expect(left.getByRole('link', { name: /^Ligar para/ })).toHaveCount(0);
    await expect(left.getByRole('link', { name: /^Abrir WhatsApp/ })).toHaveCount(0);
    await expect(page.getByText('Mais cedo')).toHaveCount(0);
    await expect(left.getByText('Ana Souza')).toHaveCount(0);

    // The week, on the right.
    const week = page.getByRole('main');
    const leftBox = await left.boundingBox();
    const weekBox = await week.boundingBox();
    expect((leftBox?.x ?? 0) + (leftBox?.width ?? 0)).toBeLessThanOrEqual(weekBox?.x ?? 0);
    await expect(dayNames(page)).toHaveText([
      'Seg 30 · hoje',
      'Ter 1',
      'Qua 2',
      'Qui 3',
      'Sex 4',
      'Sáb 5',
    ]);
    const todayColumn = week.getByRole('region', { name: 'Seg 30 · hoje' });
    await expect(todayColumn).toHaveClass(/desk__day--today/);
    await expect(week.locator('.desk__day--today')).toHaveCount(1);
    const tuesday = week.getByRole('region', { name: 'Ter 1' });
    expect(
      await todayColumn.evaluate((element) => getComputedStyle(element).backgroundColor),
    ).not.toBe(await tuesday.evaluate((element) => getComputedStyle(element).backgroundColor));
    const cards = todayColumn.getByTestId('week-card');
    await expect(cards.locator('.desk__card-time')).toHaveText([
      '08:30',
      '10:00',
      '11:30',
      '14:00',
      '15:30',
    ]);
    await expect(cards.locator('.desk__card-name')).toHaveText([
      'Ana Souza',
      'Carlos Lima',
      'Juliana Rocha',
      'Marcos Pereira',
      'Beatriz Alves',
    ]);
    await expect(cards.locator('.desk__card-place')).toHaveText([
      'Clínica Bela Vista',
      'Clínica Bela Vista',
      'Odonto Centro',
      'Consultório Jardins',
      'Consultório Jardins',
    ]);
    // The workplace's colour is the card's left edge.
    const edge = (index: number) =>
      cards.nth(index).evaluate((element) => getComputedStyle(element).boxShadow);
    expect(await edge(0)).toContain(COLOURS[0]);
    expect(await edge(2)).toContain(COLOURS[1]);
    expect(await edge(3)).toContain(COLOURS[2]);
    await expect(cards.nth(0)).toHaveClass(/desk__card--ended/);
    expect(await colour(cards.nth(0).locator('.desk__card-name'))).toBe(MUTED);
    expect(await colour(cards.nth(1).locator('.desk__card-name'))).not.toBe(MUTED);
    await expect(week.locator('.desk__card--ended')).toHaveCount(1);
    await expect(tuesday.getByTestId('week-card')).toHaveText([
      /09:00.*Paulo Mendes.*Odonto Centro/,
    ]);
    for (const day of ['Qua 2', 'Qui 3', 'Sex 4', 'Sáb 5']) {
      await expect(week.getByRole('region', { name: day })).toHaveText(`${day}Livre`);
    }
  }
});

test('the header offers Agendar and never Cancelados', async ({ page }) => {
  await monday(page);
  for (const path of ['/', '/semana', '/semana?de=2026-12-14']) {
    await open(page, path);
    await expect(page.getByRole('link', { name: 'Siso, ir para a agenda' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ajustes' })).toBeVisible();
    await expect(agendar(page)).toBeVisible();
    await expect(agendar(page)).toHaveAttribute('href', '/agendar');
    await expect(page.getByText(/Cancelados/)).toHaveCount(0);
  }
});

test('once every appointment has ended the left panel says so', async ({ page }) => {
  desktopOnly();
  const { who } = await monday(page, '18:00');
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });
  await open(page);
  const left = today(page);

  await expect(card(page)).toHaveCount(0);
  await expect(left.getByText('Dia livre')).toHaveCount(0);
  await expect(left.getByText('Depois, hoje')).toHaveCount(0);
  await expect(left.getByText('Sem mais consultas hoje.')).toBeVisible();
  await expect(left.locator('.next')).toHaveText('Próxima: amanhã, 09:00 · Paulo Mendes');
  await expect(left.getByText('Agenda atualizada às 18:00')).toBeVisible();
  await expect(page.getByText('Mais cedo')).toHaveCount(0);
  // The ended ones stay in the week, greyed.
  await expect(page.getByRole('main').locator('.desk__card--ended')).toHaveCount(5);
});

test('the switch keeps Semana selected and Hoje returns to this week', async ({ page }) => {
  desktopOnly();
  await monday(page);
  await open(page);
  const tabs = page.getByRole('navigation', { name: 'Visão' });
  const selected = async () => {
    await expect(tabs.getByRole('link', { name: 'Semana' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(tabs.getByRole('link', { name: 'Hoje' })).not.toHaveAttribute('aria-current');
  };
  await selected();

  await page.getByRole('link', { name: 'Próxima semana' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-12-07$/);
  await expect(weekLabel(page)).toHaveText('7 – 12 dez');
  await expect(dayNames(page).first()).toHaveText('Seg 7');
  await selected();
  // The left panel is still today.
  await expect(card(page)).toContainText('Carlos Lima');
  await expect(today(page).getByText('Depois, hoje')).toBeVisible();

  await tabs.getByRole('link', { name: 'Hoje' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');
  await expect(dayNames(page).first()).toHaveText('Seg 30 · hoje');
  await selected();

  await page.getByRole('link', { name: 'Semana anterior' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-11-23$/);
  await expect(weekLabel(page)).toHaveText('23 – 28 nov');
  await selected();
  await expect(card(page)).toContainText('Carlos Lima');

  await tabs.getByRole('link', { name: 'Semana' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-11-23$/);
});

test("the side panel shows the appointment's week behind it and closes three ways", async ({
  page,
}) => {
  desktopOnly();
  const { who } = await monday(page);
  const later = await seed(page, who, {
    patientName: 'Lúcia Freitas',
    localDate: '2026-12-10',
    localStart: '08:00',
    workplace: 2,
  });
  await open(page);
  const panel = page.getByRole('dialog', { name: 'Consulta' });
  const behind = page.locator('.page');

  // From the week.
  await inWeek(page, 'Juliana Rocha').click();
  await expect(panel.getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha');
  await expect(panel).toContainText('Segunda, 30 nov · 11:30 – 12:30 · 60 min');
  await expect(behind).toHaveAttribute('inert', '');
  await expect(behind.locator('.topbar__label')).toHaveText('30 nov – 5 dez');
  await expect(behind.locator('.desk__week')).toContainText('Marcos Pereira');
  // On the right, over the dimmed page.
  const box = await panel.boundingBox();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBe(1280);
  expect(box?.x ?? 0).toBeGreaterThan(640);
  const dim = page.getByTestId('panel-dim');
  expect(await dim.evaluate((element) => getComputedStyle(element).backgroundColor)).toMatch(
    /^rgba\(.*, 0\.\d+\)$/,
  );

  // Escape.
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await expect(behind).not.toHaveAttribute('inert');

  // From the left panel; a click on the dimmed page.
  await today(page).getByRole('link', { name: 'Marcos Pereira', exact: true }).click();
  await expect(panel.getByRole('heading', { level: 1 })).toHaveText('Marcos Pereira');
  await dim.click({ position: { x: 60, y: 400 } });
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);

  // Another week's appointment has its own week behind it; the back link.
  await page.goto(`/consulta/${later}?dia=2026-12-10`);
  await expect(panel.getByRole('heading', { level: 1 })).toHaveText('Lúcia Freitas');
  await expect(behind.locator('.topbar__label')).toHaveText('7 – 12 dez');
  await expect(behind.locator('.desk__week')).toContainText('Lúcia Freitas');
  await expect(behind.locator('.desk__today')).toContainText('Carlos Lima');
  await panel.getByRole('link', { name: 'Semana' }).click();
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\/semana\?de=2026-12-10$/);
  await expect(weekLabel(page)).toHaveText('7 – 12 dez');
});

test('a narrow desktop scrolls the week sideways, not the page', async ({ page }) => {
  desktopOnly();
  const { who } = await monday(page);
  await seed(page, who, {
    patientName: 'Helena Duarte',
    localDate: '2026-12-06',
    localStart: '10:00',
  });
  const measure = () =>
    page.evaluate(() => {
      const week = document.querySelector('.desk__week');
      const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
      return {
        columns: [...document.querySelectorAll('.desk__day')].map(
          (day) => day.getBoundingClientRect().width,
        ),
        weekScrolls: (week?.scrollWidth ?? 0) > (week?.clientWidth ?? 0),
        pageWidth: document.documentElement.scrollWidth,
        window: window.innerWidth,
        header: box('.topbar'),
        left: box('.desk__today'),
      };
    });

  // 1440 px: seven days fit, as capture 20 draws them.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await expect(dayNames(page)).toHaveCount(7);
  let sizes = await measure();
  expect(sizes.columns).toHaveLength(7);
  expect(Math.min(...sizes.columns)).toBeGreaterThanOrEqual(140);
  expect(sizes.weekScrolls).toBe(false);
  expect(sizes.pageWidth).toBeLessThanOrEqual(1440);

  // 800 px: the columns stop at 140 px and the week scrolls, alone.
  await page.setViewportSize({ width: 800, height: 900 });
  sizes = await measure();
  expect(sizes.window).toBe(800);
  for (const column of sizes.columns) {
    expect(column).toBeCloseTo(140, 0);
  }
  expect(sizes.weekScrolls).toBe(true);
  expect(sizes.pageWidth).toBeLessThanOrEqual(800);
  // The header and the left panel are inside the window.
  expect(sizes.header?.left).toBeGreaterThanOrEqual(0);
  expect(sizes.header?.right).toBeLessThanOrEqual(800);
  expect(sizes.left?.left).toBeGreaterThanOrEqual(0);
  expect(sizes.left?.right ?? 0).toBeLessThan(800);

  await page.locator('.desk__week').evaluate((week) => {
    week.scrollLeft = week.scrollWidth;
  });
  await expect(page.getByRole('region', { name: 'Dom 6' })).toBeInViewport();
  const after = await measure();
  expect(after.header?.left).toBe(sizes.header?.left);
  expect(after.left?.left).toBe(sizes.left?.left);
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
  await expect(card(page)).toBeInViewport();
});

test('767 px is the phone layout and 768 px the desktop one', async ({ page }) => {
  desktopOnly();
  await monday(page);

  await page.setViewportSize({ width: 767, height: 900 });
  await open(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');
  await expect(page.locator('.agenda__bar')).toBeVisible();
  await expect(page.locator('.fab')).toBeVisible();
  await expect(page.locator('.topbar')).toHaveCount(0);
  await expect(page.locator('.desk__week')).toHaveCount(0);

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(page.locator('.topbar')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('30 nov – 5 dez');
  await expect(page.locator('.desk__today')).toBeVisible();
  await expect(page.locator('.desk__week')).toBeVisible();
  await expect(page.locator('.agenda__bar')).toHaveCount(0);
  await expect(page.locator('.fab')).toHaveCount(0);
});

// S5 - loading, failure, and never a stale agenda

test('while it loads the agenda shows the tooth loader and never a free day', async ({ page }) => {
  const { ids } = await monday(page);
  const carlos = `/consulta/${ids['Carlos Lima'] ?? ''}?dia=${MONDAY}`;
  const loading = async () => {
    await expect(loader(page)).toBeVisible();
    await expect(loader(page)).toHaveText('Carregando sua agenda...');
    await expect(loader(page).locator('.loader__tooth')).toBeVisible();
    await expect(page.getByText('Dia livre')).toHaveCount(0);
    await expect(free(page)).toHaveCount(0);
    await expect(page.getByText('Carlos Lima')).toHaveCount(0);
    await expect(failure(page)).toHaveCount(0);
    await expect(page.getByText('Consulta não encontrada.')).toHaveCount(0);
  };

  // Each of the three reads, held in turn; the week and the appointment are views of their own
  // on the phone.
  for (const [pattern, path] of [
    [APPOINTMENTS, '/'],
    [APPOINTMENTS, '/semana'],
    [APPOINTMENTS, carlos],
    ['**/workplaces', '/'],
    ['**/workplaces', carlos],
    ['**/settings', '/'],
  ] as const) {
    const release = await hold(page, pattern);
    await page.goto(path);
    await loading();
    await release();
    await expect(loader(page)).toHaveCount(0);
    await expect(page.getByText('Carlos Lima').first()).toBeVisible();
    await page.unroute(pattern);
  }
});

test('the loader loops in 1.6 seconds and stands still under reduced motion', async ({ page }) => {
  phoneOnly();
  await monday(page);
  await hold(page, APPOINTMENTS);
  await page.goto('/');
  await expect(loader(page)).toBeVisible();
  const parts = ['.loader__tooth', '.loader__shadow', '.loader__star', '.loader__shine'];
  const animation = (selector: string) =>
    loader(page)
      .locator(selector)
      .first()
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          name: style.animationName,
          duration: style.animationDuration,
          count: style.animationIterationCount,
        };
      });

  // The view's own loader, once the settings and workplaces are read.
  await expect(page.locator('.agenda__line')).toBeVisible();
  const names: string[] = [];
  for (const part of parts) {
    await expect.poll(() => animation(part)).toMatchObject({ duration: '1.6s', count: 'infinite' });
    names.push((await animation(part)).name);
  }
  expect(names).toEqual(['loader-bob', 'loader-shadow', 'loader-twinkle', 'loader-shine']);
  // Both stars twinkle.
  await expect(loader(page).locator('.loader__star')).toHaveCount(2);
  expect(
    await loader(page)
      .locator('.loader__star')
      .nth(1)
      .evaluate((element) => getComputedStyle(element).animationDuration),
  ).toBe('1.6s');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const part of [...parts, '.loader__dot']) {
    expect((await animation(part)).name).toBe('none');
  }
  expect(
    await loader(page).evaluate((element) =>
      element.getAnimations({ subtree: true }).map((running) => running.playState),
    ),
  ).toEqual([]);
});

test('a failed read shows the failure and nothing of the agenda', async ({ page }) => {
  const { ids } = await monday(page);
  const carlos = `/consulta/${ids['Carlos Lima'] ?? ''}?dia=${MONDAY}`;
  const failed = async () => {
    await expect(failure(page)).toBeVisible();
    await expect(failure(page).getByRole('heading')).toHaveText(
      'Não foi possível carregar sua agenda',
    );
    await expect(failure(page)).toContainText(
      'Isso não quer dizer que o dia está livre. Confira a conexão e tente de novo.',
    );
    await expect(failure(page).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
    await expect(
      page.getByText(
        'Para não te mandar ao lugar errado, o Siso não mostra uma agenda antiga quando não consegue atualizar.',
      ),
    ).toHaveCount(1);
    await expect(page.getByText('Não foi possível carregar sua agenda')).toHaveCount(1);
    for (const name of ['Ana Souza', 'Carlos Lima', 'Juliana Rocha', 'Marcos Pereira']) {
      await expect(page.getByText(name)).toHaveCount(0);
    }
    await expect(page.locator('.now-card')).toHaveCount(0);
    await expect(page.getByText('Dia livre')).toHaveCount(0);
    await expect(free(page)).toHaveCount(0);
    await expect(loader(page)).toHaveCount(0);
  };

  // The appointments answer 500: the date is known, the agenda is not.
  await fail(page, APPOINTMENTS);
  await page.goto('/');
  await failed();
  if (isDesktop()) {
    await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');
  } else {
    await expect(page.locator('.agenda__line')).toHaveText('Segunda, 30 de novembro');
    await page.goto('/semana');
    await failed();
  }
  // The appointment screen fails the same way, and never says the appointment is not there.
  await page.goto(carlos);
  await failed();
  await expect(page.getByText('Consulta não encontrada.')).toHaveCount(0);
  await page.unroute(APPOINTMENTS);

  await fail(page, '**/workplaces');
  await page.goto('/');
  await failed();
  await page.goto(carlos);
  await failed();
  await expect(page.getByText('Consulta não encontrada.')).toHaveCount(0);
  await page.unroute('**/workplaces');

  // Without the settings "today" is unknown: the failure, with no date line.
  await fail(page, '**/settings');
  await page.goto('/');
  await failed();
  await expect(weekLabel(page)).toHaveCount(0);
  await expect(page.getByText(/de novembro|nov –/)).toHaveCount(0);
});

test('a read with no answer for 15 seconds shows the failure', async ({ page }) => {
  phoneOnly();
  await runClock(page, '10:20:00');
  await monday(page, null);
  await hold(page, APPOINTMENTS);
  const asked = page.waitForRequest(APPOINTMENTS);
  await page.goto('/');
  await asked;
  // The clock stops half a second after the read was sent, give or take the time to ask for it.
  const sentAt = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(sentAt + 400);
  await expect(loader(page)).toBeVisible();

  // 14.4 seconds after it was sent: still waiting.
  await page.clock.fastForward(14_000);
  await page.clock.resume();
  await expect(loader(page)).toBeVisible();
  await expect(failure(page)).toHaveCount(0);
  await page.waitForTimeout(100);
  await expect(failure(page)).toHaveCount(0);

  // One second later: the failure.
  await page.clock.fastForward(900);
  await expect(failure(page)).toBeVisible();
  await expect(failure(page).getByRole('heading')).toHaveText(
    'Não foi possível carregar sua agenda',
  );
  await expect(loader(page)).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
});

test('on the desktop a failed week read fails the whole page', async ({ page }) => {
  desktopOnly();
  await monday(page);
  // Only the week's read fails; today's 42 days answer.
  await fail(page, '**/appointments?from=2026-11-30&to=2026-12-06');
  const sent = reads(page);
  await page.goto('/');

  await expect(failure(page)).toBeVisible();
  await expect.poll(sent).toContain('from=2026-11-29&to=2027-01-09');
  await expect(page.locator('.desk__today')).toHaveCount(0);
  await expect(page.locator('.desk__week')).toHaveCount(0);
  await expect(page.locator('.now-card')).toHaveCount(0);
  await expect(page.getByText('Carlos Lima')).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
  await expect(free(page)).toHaveCount(0);
});

test('Tentar de novo shows the loader, reads again and shows the agenda', async ({ page }) => {
  await monday(page);
  let mode: 'fail' | 'hold' | 'pass' = 'fail';
  const held: Route[] = [];
  await page.route(APPOINTMENTS, async (route) => {
    if (mode === 'fail') {
      await route.fulfill({ status: 500, contentType: 'application/problem+json', body: '{}' });
    } else if (mode === 'hold') {
      held.push(route);
    } else {
      await route.continue();
    }
  });
  await page.goto('/');
  await expect(failure(page)).toBeVisible();
  const sent = reads(page);

  mode = 'hold';
  await page.getByRole('button', { name: 'Tentar de novo' }).click();

  await expect(loader(page)).toBeVisible();
  await expect(failure(page)).toHaveCount(0);
  await expect.poll(() => sent().length).toBeGreaterThan(0);
  expect(sent()).toContain('from=2026-11-29&to=2027-01-09');
  await expect(page.getByText('Carlos Lima')).toHaveCount(0);

  mode = 'pass';
  await Promise.all(held.map((route) => route.continue()));
  await expect(loader(page)).toHaveCount(0);
  await expect(card(page)).toContainText('Carlos Lima');
  await expect(failure(page)).toHaveCount(0);
});

test('coming back to the page reads again and a failed refresh replaces the agenda', async ({
  page,
}) => {
  await monday(page);
  await open(page);
  await expect(card(page)).toContainText('Carlos Lima');
  await page.waitForLoadState('networkidle');
  const paths: string[] = [];
  page.on('request', (request) => paths.push(new URL(request.url()).pathname));

  // The refresh is in flight: what was on screen stays.
  const release = await hold(page, APPOINTMENTS);
  await hideAndShow(page);
  await expect.poll(() => paths).toContain('/appointments');
  expect(paths).toContain('/settings');
  expect(paths).toContain('/workplaces');
  await expect(card(page)).toContainText('Carlos Lima');
  await expect(loader(page)).toHaveCount(0);
  await expect(failure(page)).toHaveCount(0);
  await release();
  await page.unroute(APPOINTMENTS);
  await page.waitForLoadState('networkidle');
  await expect(card(page)).toContainText('Carlos Lima');

  // The connection drops while the page is in the background.
  await page.route(APPOINTMENTS, (route) => route.abort('internetdisconnected'));
  await hideAndShow(page);
  await expect(failure(page)).toBeVisible();
  await expect(page.getByText('Carlos Lima')).toHaveCount(0);
  await expect(page.locator('.now-card')).toHaveCount(0);
  await expect(page.getByText('Juliana Rocha')).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
});

test('opening a view again repeats its reads', async ({ page }) => {
  phoneOnly();
  await monday(page);
  await open(page);
  await page.waitForLoadState('networkidle');
  const sent = reads(page);
  const hoje = 'from=2026-11-29&to=2027-01-09';
  const week = 'from=2026-11-30&to=2026-12-06';
  const count = (range: string) => sent().filter((query) => query === range).length;

  await page.getByRole('link', { name: 'Semana', exact: true }).click();
  await expect(inWeek(page, 'Juliana Rocha')).toBeVisible();
  await expect.poll(() => count(week)).toBe(1);

  // Hoje again: read again, with the list already on screen meanwhile.
  const release = await hold(page, APPOINTMENTS);
  await page.getByRole('link', { name: 'Hoje', exact: true }).click();
  await expect.poll(() => count(hoje)).toBe(1);
  await expect(card(page)).toContainText('Carlos Lima');
  await expect(loader(page)).toHaveCount(0);
  await release();
  await page.unroute(APPOINTMENTS);

  await page.getByRole('link', { name: 'Semana', exact: true }).click();
  await expect.poll(() => count(week)).toBe(2);
  await expect(inWeek(page, 'Juliana Rocha')).toBeVisible();
});

// S6 - what the day list left behind

test('dia on the start page is ignored and an unknown path shows Hoje', async ({ page }) => {
  phoneOnly();
  await monday(page);
  for (const path of ['/?dia=2026-12-10', '/qualquer/coisa']) {
    await open(page, path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');
    await expect(page.locator('.agenda__line')).toHaveText('Segunda, 30 de novembro');
    await expect(card(page)).toContainText('Carlos Lima');
    await expect(page.getByText(/Dia anterior|Próximo dia/)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Dia anterior|Próximo dia/ })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Consultas do dia' })).toHaveCount(0);
  }
});

// S8 - isolation and privacy

test("another tenant's appointments never show in the agenda", async ({ page, browser }) => {
  phoneOnly();
  await pinClock(page, MONDAY, '09:00');
  const mine = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, mine, { patientName: 'Ana Souza', localDate: MONDAY, localStart: '10:00' });
  const other = await newContext(browser);
  const otherPage = await other.newPage();
  const theirs = await dentist(otherPage, ['Odonto Centro']);
  const theirId = await seed(otherPage, theirs, {
    patientName: 'Bruno Outro',
    localDate: MONDAY,
    localStart: '10:00',
  });
  await other.close();

  await open(page);
  await expect(card(page)).toHaveCount(1);
  await expect(card(page)).toContainText('Ana Souza');
  await expect(page.getByText('Bruno Outro')).toHaveCount(0);
  await expect(page.getByText('Odonto Centro')).toHaveCount(0);

  await open(page, '/semana');
  await expect(page.locator('.week__row')).toHaveText([/Ana Souza/]);
  await expect(page.getByText('Bruno Outro')).toHaveCount(0);

  await page.goto(`/consulta/${theirId}?dia=${MONDAY}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Consulta não encontrada.');
  await expect(page.getByText('Bruno Outro')).toHaveCount(0);
});

test("no patient data reaches a Fairy address or the browser's storage", async ({ page }) => {
  const { ids } = await monday(page);
  const secrets = [
    'Ana',
    'Souza',
    'Carlos',
    'Lima',
    'Juliana',
    'Rocha',
    'Marcos',
    'Pereira',
    'Beatriz',
    'Alves',
    '11900000001',
    '11900000002',
    '11900000003',
  ];
  const phones = ['11900000001', '11900000002', '11900000003'];
  const addresses: string[] = [];
  page.on('request', (request) => addresses.push(request.url()));
  page.on('framenavigated', (frame) => addresses.push(frame.url()));

  /** Every attribute value on the page that carries a patient's phone. */
  const phoneAttributes = () =>
    page.evaluate((digits) => {
      const found: string[] = [];
      for (const element of document.querySelectorAll('*')) {
        for (const attribute of element.attributes) {
          if (digits.some((phone) => attribute.value.includes(phone))) {
            found.push(`${attribute.name}=${attribute.value}`);
          }
        }
      }
      return found;
    }, phones);
  const check = async () => {
    await page.waitForLoadState('networkidle');
    for (const attribute of await phoneAttributes()) {
      expect(attribute).toMatch(/^href=(tel:\+55|https:\/\/wa\.me\/55)1190000000\d$/);
    }
    const stored = await page.evaluate(() =>
      JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]),
    );
    for (const secret of secrets) {
      expect(stored).not.toContain(secret);
    }
  };

  await open(page);
  await expect(card(page)).toContainText('Carlos Lima');
  await check();
  if (isDesktop()) {
    await expect(inWeek(page, 'Juliana Rocha')).toBeVisible();
  } else {
    await page.getByRole('button', { name: /^Mais cedo/ }).click();
    await check();
    await page.getByRole('link', { name: 'Semana', exact: true }).click();
  }
  await inWeek(page, 'Juliana Rocha').click();
  await expect(consulta(page).getByText('(11) 90000-0002')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/consulta/${ids['Juliana Rocha'] ?? ''}\\?dia=`));
  await check();
  await page.goto('/semana?de=2026-12-07');
  await agendaShown(page);
  await check();

  // The addresses asked of Fairy name ids and dates only.
  const origin = new URL(page.url()).origin;
  const own = addresses.filter((address) => address.startsWith(origin)).map(decodeURIComponent);
  expect(own.length).toBeGreaterThan(5);
  for (const address of own) {
    for (const secret of secrets) {
      expect(address).not.toContain(secret);
    }
  }
  // And nothing was asked of anyone else.
  expect(
    addresses.filter((address) => /^https?:/.test(address) && !address.startsWith(origin)),
  ).toEqual([]);
});

test('each view reads the range the plan gives it', async ({ page }) => {
  const { ids } = await monday(page);
  await page.waitForLoadState('networkidle');
  const sent = reads(page);
  const hoje = 'from=2026-11-29&to=2027-01-09';
  /** The ranges read since the last call, each once, sorted. */
  let seen = 0;
  const since = async () => {
    await page.waitForLoadState('networkidle');
    const ranges = [...new Set(sent().slice(seen))].sort();
    seen = sent().length;
    return ranges;
  };

  await open(page);
  expect(await since()).toEqual(
    isDesktop() ? [hoje, 'from=2026-11-30&to=2026-12-06'].sort() : [hoje],
  );

  await open(page, '/semana?de=2026-12-10');
  expect(await since()).toEqual(
    isDesktop()
      ? [hoje, 'from=2026-12-07&to=2026-12-13'].sort()
      : ['from=2026-12-07&to=2026-12-13'],
  );

  await page.goto(`/consulta/${ids['Juliana Rocha'] ?? ''}?dia=2026-11-30`);
  await expect(consulta(page).getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha');
  expect(await since()).toEqual(
    isDesktop()
      ? [hoje, 'from=2026-11-30&to=2026-12-06'].sort()
      : ['from=2026-11-30&to=2026-11-30'],
  );
});

test('a session that ended while the agenda refreshes shows Entrar', async ({ page }) => {
  phoneOnly();
  const { who } = await monday(page);
  await open(page);
  await expect(card(page)).toContainText('Carlos Lima');
  await page.waitForLoadState('networkidle');
  await asOwner((client) =>
    client.query('delete from sessions where tenant_id = $1', [who.tenantId]),
  );

  await hideAndShow(page);

  await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();
  await expect(failure(page)).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
  await expect(page.getByText('Carlos Lima')).toHaveCount(0);
});
