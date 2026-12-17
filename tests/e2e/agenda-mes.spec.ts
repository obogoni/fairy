import type { Page } from '@playwright/test';
import { APPOINTMENTS, fail, failure, hold, loader, open, weekLabel } from './agenda-support.js';
import { setStatus } from './changes-support.js';
import {
  dentist,
  type Dentist,
  desktopOnly,
  expect,
  phoneOnly,
  pinClock,
  seed,
  test,
} from './support.js';

// FRY-63 S1 - the month on the phone (month-screens 01)

/** The captures' today: Monday 14 December 2026. */
const TODAY = '2026-12-14';

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Visão' });
const grid = (page: Page) => page.getByRole('region', { name: 'Dias do mês' });
const day = (page: Page, label: string) =>
  grid(page).getByRole('link', { name: label, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const line = (page: Page) => page.locator('.agenda__line');

/** `count` appointments on `localDate`, at 08:00, 09:00 and on, named `<prefix> 1`, `<prefix> 2`... */
async function book(
  page: Page,
  who: Dentist,
  localDate: string,
  count: number,
  prefix = 'Paciente',
) {
  const ids: string[] = [];
  for (let index = 0; index < count; index++) {
    ids.push(
      await seed(page, who, {
        patientName: `${prefix} ${String(index + 1)}`,
        localDate,
        localStart: `${String(8 + index).padStart(2, '0')}:00`,
        durationMinutes: 30,
      }),
    );
  }
  return ids;
}

/** December with 7 on Fri 18, 5 today, 3 on Tue 1, 1 on Tue 29, and one missed and three cancelled on Tue 15. */
async function december(page: Page): Promise<Dentist> {
  await pinClock(page, TODAY, '10:00');
  const who = await dentist(page, ['Clínica Bela Vista']);
  await book(page, who, '2026-12-18', 7);
  await book(page, who, TODAY, 5);
  await book(page, who, '2026-12-01', 3);
  await book(page, who, '2026-12-29', 1);
  const [missed] = await book(page, who, '2026-12-08', 1, 'Faltou');
  const fifteenth = await book(page, who, '2026-12-15', 4, 'Cancelada');
  for (const id of fifteenth.slice(1)) {
    await setStatus(page, id, 'cancelled');
  }
  await setStatus(page, missed ?? '', 'missed');
  return who;
}

const background = (page: Page, label: string) =>
  day(page, label).evaluate((element) => getComputedStyle(element).backgroundColor);

test('"Mês" opens the month: counts, shades, today and no patient name (criteria 1-5)', async ({
  page,
}) => {
  phoneOnly();
  await december(page);
  await open(page, '/');

  await tabs(page).getByRole('link', { name: 'Mês' }).click();

  await expect(page).toHaveURL(/\/mes$/);
  await expect(title(page)).toHaveText('Dezembro');
  await expect(line(page)).toHaveText('2026');
  await expect(tabs(page).getByRole('link', { name: 'Mês' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(tabs(page).getByRole('link', { name: 'Hoje' })).not.toHaveAttribute('aria-current');

  // 31 days, from Tuesday 1, and nothing else.
  await expect(grid(page).getByRole('link')).toHaveCount(31);
  await expect(grid(page).getByRole('link').first()).toHaveAccessibleName('Ter 1, 3 consultas');
  await expect(day(page, 'Sex 18, 7 consultas')).toContainText('7');
  await expect(day(page, 'Seg 14, 5 consultas, hoje')).toBeVisible();
  await expect(day(page, 'Ter 29, 1 consulta')).toBeVisible();
  // One missed counts, three cancelled do not.
  await expect(day(page, 'Ter 15, 1 consulta')).toBeVisible();
  await expect(day(page, 'Ter 8, 1 consulta')).toBeVisible();
  await expect(day(page, 'Qua 23, livre')).toHaveText('23');

  expect(await background(page, 'Ter 29, 1 consulta')).toBe('rgb(236, 230, 255)');
  expect(await background(page, 'Ter 1, 3 consultas')).toBe('rgb(185, 168, 255)');
  expect(await background(page, 'Sex 18, 7 consultas')).toBe('rgb(75, 54, 184)');
  expect(await day(page, 'Sex 18, 7 consultas').evaluate((e) => getComputedStyle(e).color)).toBe(
    'rgb(255, 255, 255)',
  );
  expect(await background(page, 'Qua 23, livre')).toBe('rgba(0, 0, 0, 0)');
  expect(await day(page, 'Qua 23, livre').evaluate((e) => getComputedStyle(e).borderTopStyle)).toBe(
    'dashed',
  );

  // Only today has the yellow outline.
  const outlines = await grid(page)
    .getByRole('link')
    .evaluateAll((links) => links.map((link) => getComputedStyle(link).outlineColor));
  expect(outlines.filter((colour) => colour === 'rgb(255, 201, 74)')).toHaveLength(1);
  expect(
    await day(page, 'Seg 14, 5 consultas, hoje').evaluate((e) => getComputedStyle(e).outlineColor),
  ).toBe('rgb(255, 201, 74)');

  await expect(page.getByRole('list', { name: 'Legenda' })).toHaveText(
    ['Livre', '1–2', '3–4', '5 ou mais'].join(''),
  );
  await expect(
    page.getByText('Quanto mais escuro, mais cheio o dia. Toque num dia para abrir a agenda dele.'),
  ).toBeVisible();
  await expect(page.locator('main')).not.toContainText('Paciente');
  await expect(page.locator('main')).not.toContainText('Faltou');

  // The assistant bar stays (criterion 10).
  await expect(page.getByRole('button', { name: /Peça ao assistente/ })).toBeVisible();

  await tabs(page).getByRole('link', { name: 'Semana' }).click();
  await expect(page).toHaveURL(/\/semana$/);
  await tabs(page).getByRole('link', { name: 'Mês' }).click();
  await tabs(page).getByRole('link', { name: 'Hoje' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(title(page)).toHaveText('Hoje');
});

test('the arrows move a month, and a bad month opens this one (criteria 2, 4, 6, 8)', async ({
  page,
}) => {
  phoneOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);
  await open(page, '/mes');

  await page.getByRole('link', { name: 'Próximo mês' }).click();
  await expect(page).toHaveURL(/\/mes\?de=2027-01$/);
  await expect(title(page)).toHaveText('Janeiro');
  await expect(line(page)).toHaveText('2027');
  // No day of January is today.
  await expect(grid(page).getByRole('link', { name: /hoje$/ })).toHaveCount(0);

  await page.getByRole('link', { name: 'Mês anterior' }).click();
  await page.getByRole('link', { name: 'Mês anterior' }).click();
  await expect(page).toHaveURL(/\/mes\?de=2026-11$/);
  await expect(title(page)).toHaveText('Novembro');
  await expect(line(page)).toHaveText('2026');

  // February 2027 starts on a Monday: four full weeks, nothing empty.
  await open(page, '/mes?de=2027-02');
  await expect(grid(page).getByRole('link')).toHaveCount(28);
  await expect(grid(page).getByRole('link').first()).toHaveAccessibleName('Seg 1, livre');
  await expect(grid(page).locator('.month__empty')).toHaveCount(0);

  await open(page, '/mes?de=2026-13');
  await expect(title(page)).toHaveText('Dezembro');
  await expect(line(page)).toHaveText('2026');
});

test('while the month loads, or when its read fails, no day is shown free (criterion 7)', async ({
  page,
}) => {
  phoneOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);
  const release = await hold(page, APPOINTMENTS);

  await page.goto('/mes');
  await expect(loader(page)).toBeVisible();
  await expect(title(page)).toHaveText('Dezembro');
  await expect(grid(page)).toHaveCount(0);
  await expect(page.getByRole('link', { name: /livre$/ })).toHaveCount(0);
  await release();
  await expect(day(page, 'Qua 23, livre')).toBeVisible();

  await page.unrouteAll();
  await fail(page, APPOINTMENTS);
  await page.goto('/mes?de=2027-01');
  await expect(failure(page)).toContainText('Não foi possível carregar sua agenda');
  await expect(failure(page).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  await expect(grid(page)).toHaveCount(0);
});

test('the desktop has no "Mês", and a month address opens the week (criterion 9)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, '2026-12-16', '10:00');
  await dentist(page, ['Clínica Bela Vista']);
  await open(page, '/');
  await expect(page.getByRole('link', { name: 'Mês' })).toHaveCount(0);

  await page.goto('/mes?de=2026-12');
  await expect(page).toHaveURL(/\/semana$/);
  await expect(weekLabel(page)).toHaveText('14 – 19 dez');

  await page.goto('/mes?de=2027-02');
  await expect(page).toHaveURL(/\/semana\?de=2027-02-01$/);
  await expect(weekLabel(page)).toHaveText('1 – 6 fev');
  await expect(page.getByRole('link', { name: 'Mês' })).toHaveCount(0);
});
