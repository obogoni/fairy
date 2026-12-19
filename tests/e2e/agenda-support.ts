import type { Locator, Page, Route } from '@playwright/test';
import {
  agendaShown,
  dentist,
  type Dentist,
  expect,
  isDesktop,
  pinClock,
  seed,
} from './support.js';

/** The Monday the captures draw: 30 November 2026, with the clock at 10:20. */
export const MONDAY = '2026-11-30';

/** The workplace colours by position, as `src/shared/workplace.ts` has them. */
export const COLOURS = ['rgb(124, 92, 255)', 'rgb(201, 138, 0)', 'rgb(19, 138, 130)'];

/** `--muted`, the colour of an ended appointment. */
export const MUTED = 'rgb(91, 84, 128)';

export interface Week {
  who: Dentist;
  ids: Record<string, string>;
}

/**
 * Moves a running clock forward to `time` on `day` in São Paulo and lets it run on from there.
 * The clock is not left paused: the app's query library delivers its results on a timer.
 */
export async function jumpTo(page: Page, day: string, time: string): Promise<void> {
  await page.clock.pauseAt(new Date(`${day}T${time}-03:00`));
  await page.clock.resume();
}

/** A clock that runs from `time` on the captures' Monday, for the tests that move it forward. */
export async function runClock(page: Page, time: string): Promise<void> {
  await page.clock.install({ time: new Date(`${MONDAY}T${time}-03:00`) });
}

/**
 * The Monday of capture 04, booked in three workplaces: Ana ended, Carlos in progress at 10:20,
 * Juliana, Marcos and Beatriz after. Signed in, with the clock at `time` in São Paulo.
 */
export async function monday(page: Page, time: string | null = '10:20'): Promise<Week> {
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

export async function open(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  if (path.startsWith('/consulta/')) {
    // The phone's appointment screen has no tabs: it is shown once its name is.
    await expect(consulta(page).getByRole('heading', { level: 1 })).toBeVisible();
  } else {
    await agendaShown(page);
  }
}

/** The text colour of an element: an ended appointment's is the muted one. */
export function colour(locator: Locator): Promise<string> {
  return locator.evaluate((element) => getComputedStyle(element).color);
}

/** Today's part of the agenda: the whole screen on the phone, the left panel on the desktop. */
export function today(page: Page): Locator {
  return isDesktop() ? page.getByRole('complementary', { name: 'Hoje' }) : page.locator('main');
}

/** The week's label: over the title on the phone, in the header on the desktop. */
export function weekLabel(page: Page): Locator {
  return isDesktop() ? deskLabel(page) : page.getByTestId('title-line');
}

/**
 * The week's or month's label in the desktop header, by its role: also behind a side panel or the
 * booking form, where the page is inert.
 */
export function deskLabel(scope: Page | Locator): Locator {
  return scope
    .getByRole('banner', { includeHidden: true })
    .getByRole('heading', { level: 1, includeHidden: true });
}

/** The desktop header, with its "Cancelados": the phone's top row is a banner too. */
export function deskHeader(page: Page): Locator {
  return page
    .getByRole('banner', { includeHidden: true })
    .filter({ has: page.getByRole('link', { name: 'Cancelados', includeHidden: true }) });
}

/** The desktop page around its header, inert while a side panel shows. */
export function deskPage(page: Page): Locator {
  return page.getByRole('banner', { includeHidden: true }).locator('xpath=..');
}

/** The day headings of the week on screen, in order. */
export function dayNames(page: Page): Locator {
  return page.locator('[id^="dia-"]');
}

/** An appointment in the week: a row on the phone, a card on the desktop. */
export function inWeek(page: Page, name: string): Locator {
  return isDesktop()
    ? page.getByTestId('week-card').filter({ hasText: name })
    : page.getByTestId('week-row').filter({ hasText: name });
}

/** Where an opened appointment is drawn: the screen on the phone, the side panel on the desktop. */
export function consulta(page: Page): Locator {
  return isDesktop() ? page.getByRole('dialog', { name: 'Consulta' }) : page.locator('main');
}

export const card = (page: Page) => today(page).getByTestId('today-card');
/**
 * The loader and the failure, in `scope`. On the desktop the week behind a side panel reads its
 * own appointments and can show its own, so a test about the panel passes the panel.
 */
export const loader = (scope: Page | Locator) => scope.getByRole('status');

/** The desktop's week: the page's `main`, also behind a panel that makes the page inert. */
export const deskWeek = (scope: Page | Locator) => scope.getByRole('main', { includeHidden: true });

/** How many week cards are drawn in muted, as an ended appointment's card is. */
export function endedCards(scope: Page | Locator): Promise<number> {
  return scope
    .getByTestId('week-card')
    .evaluateAll(
      (cards, muted) => cards.filter((card) => getComputedStyle(card).color === muted).length,
      MUTED,
    );
}

/** The month grid's weekday heads, "Seg" to "Dom", by their text. */
export const monthHeads = (grid: Locator) => grid.getByText(/^(Seg|Ter|Qua|Qui|Sex|Sáb|Dom)$/);

/**
 * A month grid's shape, read from where its days sit: the weekday head its 1st is under, and how
 * many weeks its days span. Blank cells are found by where the days are, not by a class.
 */
export async function monthShape(grid: Locator): Promise<{ firstUnder: string; weeks: number }> {
  const heads = await monthHeads(grid).evaluateAll((spans) =>
    spans.map((span) => {
      const box = span.getBoundingClientRect();
      return { name: span.textContent, x: box.x + box.width / 2 };
    }),
  );
  const days = await grid.getByRole('link').evaluateAll((links) =>
    links.map((link) => {
      const box = link.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: Math.round(box.y) };
    }),
  );
  const first = days[0];
  if (heads.length !== 7 || first === undefined) {
    throw new Error(`a month grid has 7 heads and some days: ${String(heads.length)} heads`);
  }
  const under = heads.reduce((near, head) =>
    Math.abs(head.x - first.x) < Math.abs(near.x - first.x) ? head : near,
  );
  return { firstUnder: under.name, weeks: new Set(days.map((day) => day.y)).size };
}
export const failure = (scope: Page | Locator) => scope.getByRole('alert');
export const free = (page: Page) => page.getByText('Livre', { exact: true });

/**
 * The `from=…&to=…` of every `GET /appointments` of the agenda the page sends from now on; the
 * reads of cancelled appointments (Hoje's count, Cancelados) are left out.
 */
export function reads(page: Page): () => string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      request.method() === 'GET' &&
      url.pathname === '/appointments' &&
      !url.searchParams.has('status')
    ) {
      sent.push(url.search.slice(1));
    }
  });
  return () => sent;
}

/** Holds every request to `pattern` until `release` is called. */
export async function hold(page: Page, pattern: string): Promise<() => Promise<void>> {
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

export const APPOINTMENTS = '**/appointments?*';

export async function fail(page: Page, pattern: string): Promise<void> {
  await page.route(pattern, (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/problem+json',
      body: JSON.stringify({ type: 'internal_error', title: 'Internal error', status: 500 }),
    }),
  );
}

/** The page goes to the background and comes back, as when the phone is unlocked. */
export async function hideAndShow(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const state of ['hidden', 'visible']) {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    }
  });
}
