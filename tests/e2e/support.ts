import { randomUUID } from 'node:crypto';
import { test as base, type Browser, type BrowserContext, type Page } from '@playwright/test';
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
  url.pathname = '/fairy_e2e';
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

/** Primeiro uso: names the first workplace and waits for the day list (AD-009). */
export async function nameFirstWorkplace(page: Page, name: string): Promise<void> {
  await page.getByLabel('Nome do local').fill(name);
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByRole('heading', { name: 'Hoje' })).toBeVisible();
}
