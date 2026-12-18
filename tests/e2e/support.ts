import { randomUUID } from 'node:crypto';
import {
  test as base,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from '@playwright/test';
import pg from 'pg';

/** A client address of its own, as Cloudflare would send it (CF-Connecting-IP). */
function randomAddress(): string {
  const byte = () => String(1 + Math.floor(Math.random() * 250));
  return `10.${byte()}.${byte()}.${byte()}`;
}

/**
 * Each test, and each extra browser it opens, comes from its own address: the app throttles
 * sign-in to 10 requests a minute per address (door 5), and a suite from one address would hit it.
 */
export const test = base.extend({
  context: async ({ context }, use) => {
    await context.setExtraHTTPHeaders({ 'CF-Connecting-IP': randomAddress() });
    await use(context);
  },
});

import { expect } from '@playwright/test';

export { expect };

export async function newContext(browser: Browser): Promise<BrowserContext> {
  return browser.newContext({ extraHTTPHeaders: { 'CF-Connecting-IP': randomAddress() } });
}

/** The database scripts/e2e-server.mjs created, reached as the owner to arrange rows. */
function ownerUrl(): string {
  const url = new URL(
    process.env.TEST_ADMIN_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres',
  );
  url.pathname = `/${process.env.E2E_DATABASE ?? 'fairy_e2e'}`;
  url.searchParams.set('sslmode', 'disable');
  return url.toString();
}

export async function asOwner<T>(fn: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: ownerUrl() });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export interface Identity {
  sub: string;
  email: string;
  emailVerified?: boolean;
}

/** A fresh fake dentist; fake data only (D4). */
export function newIdentity(overrides: Partial<Identity> = {}): Identity {
  const id = randomUUID().slice(0, 8);
  return { sub: `sub-${id}`, email: `dra.teste.${id}@gmail.com`, ...overrides };
}

export async function invite(email: string): Promise<void> {
  await asOwner((client) =>
    client.query('insert into invitations (id, email) values ($1, $2)', [randomUUID(), email]),
  );
}

/** Fills the mock issuer's sign-in page, standing in for Google's account chooser. */
export async function signInAtIssuer(page: Page, identity: Identity): Promise<void> {
  await page.waitForURL(/\/google\/authorize/);
  await page.locator('input[name="username"]').fill(identity.sub);
  await page
    .locator('textarea[name="claims"]')
    .fill(
      JSON.stringify({ email: identity.email, email_verified: identity.emailVerified ?? true }),
    );
  await page.getByRole('button', { name: 'Sign-in' }).click();
}

/** Opens Fairy signed out and signs in through Entrar. */
export async function signIn(page: Page, identity: Identity, path = '/'): Promise<void> {
  await page.goto(path);
  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await signInAtIssuer(page, identity);
}

/** The projects that lay the app out for the desktop: e2e at 1280 px, screenshots at 1440 px. */
export function isDesktopProject(name: string): boolean {
  return name === 'desktop' || name === 'screens-desktop';
}

/** True in a desktop project; false on the phone ones. */
export function isDesktop(): boolean {
  return isDesktopProject(test.info().project.name);
}

/** A test of the phone's layout skips itself on the desktop, and the other way round. */
export function phoneOnly(): void {
  test.skip(isDesktop(), 'the phone layout');
}

export function desktopOnly(): void {
  test.skip(!isDesktop(), 'the desktop layout');
}

/** The agenda is on screen and has finished its first reads. */
export async function agendaShown(page: Page): Promise<void> {
  await expect(page.getByRole('navigation', { name: 'Visão' })).toBeVisible();
  await expect(page.getByText('Carregando sua agenda')).toHaveCount(0);
}

/** Primeiro uso: names the first workplace and waits for the agenda. */
export async function nameFirstWorkplace(page: Page, name: string): Promise<void> {
  await page.getByLabel('Nome do local').fill(name);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await agendaShown(page);
}

/** Today and its neighbours in the tenant's default zone, as the app computes them. */
export function dayIn(offset = 0): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    new Date(),
  );
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export interface Dentist {
  identity: Identity;
  tenantId: string;
  workplaces: { id: string; name: string }[];
}

/** An invited dentist, signed in, with these workplaces created in order; on the agenda. */
export async function dentist(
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

/** Books through the API, as an earlier visit would have; 60 minutes and no phone unless said. */
export async function seed(
  page: Page,
  who: Dentist,
  fields: {
    patientName: string;
    localStart: string;
    workplace?: number;
    localDate?: string;
    patientPhone?: string;
    durationMinutes?: number;
  },
): Promise<string> {
  const response = await page.request.post('/appointments', {
    data: {
      submissionId: randomUUID(),
      patientName: fields.patientName,
      patientPhone: fields.patientPhone ?? null,
      workplaceId: who.workplaces[fields.workplace ?? 0]?.id,
      localDate: fields.localDate ?? dayIn(),
      localStart: fields.localStart,
      durationMinutes: fields.durationMinutes ?? 60,
      overlapConfirmed: true,
    },
  });
  expect(response.status()).toBe(201);
  return ((await response.json()) as { appointment: { id: string } }).appointment.id;
}

/**
 * The way to the booking form: "+ Agendar", floating on the phone and in the header on the
 * desktop, or "Agendar consulta" on the phone's free day, which has no floating button.
 */
export function agendar(page: Page) {
  return page
    .getByRole('link', { name: /^Agendar( consulta)?$/ })
    .filter({ visible: true })
    .first();
}

export async function openForm(page: Page): Promise<void> {
  await agendar(page).click();
  await expect(page).toHaveURL(/\/agendar$/);
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
}

/** The browser's clock at a time of day in São Paulo (UTC-3), so dated labels never drift. */
export async function pinClock(page: Page, day: string, time: string): Promise<void> {
  await page.clock.setFixedTime(new Date(`${day}T${time}:00-03:00`));
}

/** The browser's clock at Wednesday 2 December 2026, 12:00 in São Paulo. */
export async function pinToday(page: Page): Promise<void> {
  await pinClock(page, '2026-12-02', '12:00');
}

/** Ajustes' LOCAIS rows, in the section its heading names; each reads a name, then "Arquivar". */
export function locaisRows(page: Page): Locator {
  return page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: 'Locais' }) })
    .getByRole('listitem');
}

/**
 * LOCAIS shows exactly `names`, in order: row by row, its name found by its text, so another text
 * in a row (a count, a tag) is never read as a name.
 */
export async function expectLocaisNames(page: Page, names: string[]): Promise<void> {
  const rows = locaisRows(page);
  await expect(rows).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(rows.nth(index).getByText(name, { exact: true })).toBeVisible();
  }
}
