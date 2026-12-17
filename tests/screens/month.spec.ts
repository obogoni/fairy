import type { Page } from '@playwright/test';
import { open } from '../e2e/agenda-support.js';
import { setStatus } from '../e2e/changes-support.js';
import { dentist, expect, isDesktop, phoneOnly, pinClock, seed, test } from '../e2e/support.js';
import { shoot } from './shoot.js';

// Mês (month-screens 01-05): December 2026, today Monday 14 at 10:00 in São Paulo, with busy,
// quiet and free days. Names are invented (D4).

const TODAY = '2026-12-14';
const BUSY = '2026-12-18';
const FREE = '2026-12-23';

const NAMES = [
  'Ana Souza',
  'Carlos Lima',
  'Juliana Rocha',
  'Marcos Pereira',
  'Beatriz Alves',
  'Paulo Mendes',
  'Clara Ribeiro',
];

/** `count` appointments on `localDate` from 08:00, an hour apart, across the three places. */
async function book(
  page: Page,
  localDate: string,
  count: number,
  who: Awaited<ReturnType<typeof dentist>>,
) {
  const ids: string[] = [];
  for (let index = 0; index < count; index++) {
    ids.push(
      await seed(page, who, {
        patientName: NAMES[index % NAMES.length] ?? 'Ana Souza',
        localDate,
        localStart: `${String(8 + index).padStart(2, '0')}:00`,
        workplace: index % 3,
        patientPhone: `1190000000${String(index % 10)}`,
      }),
    );
  }
  return ids;
}

/** 7 on Fri 18, 5 today, 3 on Tue 1, 2 on Wed 9, 1 on Tue 29, one missed on Tue 8. */
async function december(page: Page): Promise<void> {
  await pinClock(page, TODAY, '10:00');
  const who = await dentist(page);
  await book(page, BUSY, 7, who);
  await book(page, TODAY, 5, who);
  await book(page, '2026-12-01', 3, who);
  await book(page, '2026-12-09', 2, who);
  await book(page, '2026-12-29', 1, who);
  const [missed] = await book(page, '2026-12-08', 1, who);
  await setStatus(page, missed ?? '', 'missed');
}

const grid = (page: Page) => page.getByRole('region', { name: 'Dias do mês' });

test('Mês', async ({ page }) => {
  await december(page);
  // The desktop draws the month with a busy day chosen (month-screens 04).
  await open(page, isDesktop() ? `/mes/dia?dia=${BUSY}` : '/mes');
  await expect(grid(page)).toBeVisible();

  await shoot(page, 'mes');
});

test('Mês: a day', async ({ page }) => {
  // On the desktop the chosen day is part of the month's picture.
  phoneOnly();
  await december(page);
  await open(page, `/mes/dia?dia=${BUSY}`);
  await expect(page.getByText('7 consultas')).toBeVisible();

  await shoot(page, 'mes-dia');
});

test('Mês: a free day', async ({ page }) => {
  await december(page);
  await open(page, `/mes/dia?dia=${FREE}`);
  await expect(page.getByText('Dia livre', { exact: true })).toBeVisible();

  await shoot(page, 'mes-dia-livre');
});
