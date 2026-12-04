import type { Locator, Page, Request } from '@playwright/test';
import { COLOURS, inWeek } from './agenda-support.js';
import { asOwner, type Dentist, expect, isDesktop } from './support.js';

/**
 * Ends the dentist's session in the database, as an expiry would, once the page's own loads are
 * done.
 */
export async function endSession(page: Page, who: Dentist): Promise<void> {
  await page.waitForLoadState('networkidle');
  await asOwner((client) =>
    client.query('delete from sessions where tenant_id = $1', [who.tenantId]),
  );
}

export interface Stored {
  patient_name: string;
  local_date: string;
  local_start: string;
  duration_minutes: number;
  status: string;
  workplace_id: string;
}

/** The appointment as the database holds it. */
export async function stored(id: string): Promise<Stored> {
  return asOwner(async (client) => {
    const result = await client.query<Stored>(
      `select patient_name, to_char(local_date, 'YYYY-MM-DD') as local_date,
              to_char(local_start, 'HH24:MI') as local_start, duration_minutes, status,
              workplace_id
         from appointments where id = $1`,
      [id],
    );
    const row = result.rows[0];
    if (row === undefined) {
      throw new Error(`no appointment ${id}`);
    }
    return row;
  });
}

/** Sets a status through the API, as an earlier visit would have. */
export async function setStatus(
  page: Page,
  id: string,
  status: 'scheduled' | 'cancelled' | 'missed',
): Promise<void> {
  const response = await page.request.patch(`/appointments/${id}`, {
    data: { status, overlapConfirmed: true },
  });
  expect(response.status()).toBe(200);
}

/** Every `PATCH /appointments/<id>` body the page sends, in order. */
export function patches(page: Page): () => Record<string, unknown>[] {
  const sent: Record<string, unknown>[] = [];
  page.on('request', (request: Request) => {
    if (
      request.method() === 'PATCH' &&
      new URL(request.url()).pathname.startsWith('/appointments/')
    ) {
      sent.push(request.postDataJSON() as Record<string, unknown>);
    }
  });
  return () => sent;
}

/** The cancel message: "Consulta de <name> cancelada. O horário ficou livre." with "Desfazer". */
export function cancelledMessage(page: Page): Locator {
  return page.getByRole('status').filter({ hasText: 'O horário ficou livre.' });
}

/** The overlap sheet. */
export function overlapSheet(page: Page): Locator {
  return page
    .getByRole('dialog')
    .filter({ has: page.getByRole('heading', { name: 'Esse horário já tem consulta' }) });
}

/** The one-tap failure line. */
/** A one-tap change refused as it is: the appointment changed elsewhere. */
export function tapRefused(page: Page): Locator {
  return page
    .getByRole('alert')
    .filter({ hasText: 'Esta consulta já tinha mudado. Confira como ela está agora.' });
}

export function tapFailure(page: Page): Locator {
  return page
    .getByRole('alert')
    .filter({ hasText: 'Não conseguimos confirmar. Confira a conexão e tente de novo.' });
}

/**
 * The colour an appointment's place is drawn with in the week: the dot of the phone's row, the
 * stripe of the desktop's card.
 */
export async function weekColour(page: Page, name: string): Promise<string> {
  const row = inWeek(page, name);
  if (isDesktop()) {
    const shadow = await row.evaluate((element) => getComputedStyle(element).boxShadow);
    return COLOURS.find((colour) => shadow.includes(colour)) ?? shadow;
  }
  return row
    .getByTestId('workplace-dot')
    .evaluate((element) => getComputedStyle(element).backgroundColor);
}

/** Juliana Rocha's edit form on the captures' Monday. */
export function editPathOf(id: string, day = '2026-11-30'): string {
  return `/consulta/${id}/editar?dia=${day}`;
}

/** The edit form is on screen with its stored values loaded. */
export async function editShown(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Editar consulta' })).toBeVisible();
}

export const localChips = (page: Page) =>
  page.getByRole('group', { name: 'Local' }).getByRole('button');
