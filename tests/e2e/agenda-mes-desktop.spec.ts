import type { Page } from '@playwright/test';
import { APPOINTMENTS, fail, failure, hold, loader, open } from './agenda-support.js';
import { setStatus } from './changes-support.js';
import { dentist, type Dentist, desktopOnly, expect, pinClock, seed, test } from './support.js';

// FRY-69 S1 - the month on the desktop (month-screens 04)

/** The captures' today: Monday 14 December 2026. */
const TODAY = '2026-12-14';

const header = (page: Page) => page.getByRole('banner');
const tabs = (page: Page) => header(page).getByRole('navigation', { name: 'Visão' });
const label = (page: Page) => header(page).getByRole('heading', { level: 1 });
const hoje = (page: Page) => header(page).getByRole('link', { name: 'Hoje', exact: true });
const grid = (page: Page) => page.getByRole('region', { name: 'Dias do mês' });
const cell = (page: Page, name: string) => grid(page).getByRole('button', { name, exact: true });
const cells = (page: Page) => grid(page).locator('.dmonth__days > *');
const chosen = (page: Page) => page.getByRole('complementary', { name: 'Dia escolhido' });

/** `count` appointments on `localDate`, at 08:00, 09:00 and on, named `<prefix> 1`, `<prefix> 2`... */
async function book(
  page: Page,
  who: Dentist,
  localDate: string,
  count: number,
  prefix = 'Paciente',
): Promise<string[]> {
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

/** December with 7 on Fri 18, 5 today, 3 on Tue 1, 1 on Tue 29, one missed on Tue 8, and one kept and three cancelled on Tue 15. */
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

const style = (page: Page, name: string, property: string) =>
  cell(page, name).evaluate(
    (element, key) => getComputedStyle(element).getPropertyValue(key),
    property,
  );

test('"Mês" in the header opens the month, and "Semana" goes back (criteria 1, 10)', async ({
  page,
}) => {
  desktopOnly();
  await december(page);
  await open(page, '/semana?de=2027-02-01');
  await expect(tabs(page).getByRole('link')).toHaveText(['Semana', 'Mês']);

  // From another week, "Mês" opens the current month (Q6).
  await tabs(page).getByRole('link', { name: 'Mês' }).click();
  await expect(page).toHaveURL(/\/mes$/);
  await expect(label(page)).toHaveText('Dezembro 2026');
  await expect(tabs(page).getByRole('link', { name: 'Mês' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(tabs(page).getByRole('link', { name: 'Semana' })).not.toHaveAttribute(
    'aria-current',
  );
  await expect(grid(page)).toBeVisible();
  await expect(page.getByPlaceholder(/Peça ao assistente/)).toBeVisible();

  await tabs(page).getByRole('link', { name: 'Semana' }).click();
  await expect(page).toHaveURL(/\/semana$/);
  await expect(label(page)).toHaveText('14 – 19 dez');
});

test('the month is laid out Monday to Sunday with only its own days (criterion 2)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);

  await open(page, '/mes?de=2026-12');
  await expect(grid(page).locator('.dmonth__heads span')).toHaveText([
    'Seg',
    'Ter',
    'Qua',
    'Qui',
    'Sex',
    'Sáb',
    'Dom',
  ]);
  // The 1st under "Ter", 5 rows.
  await expect(cells(page)).toHaveCount(35);
  await expect(cells(page).nth(0)).not.toHaveAttribute('aria-label');
  await expect(cells(page).nth(1)).toHaveAttribute('aria-label', 'Ter 1, livre');

  await open(page, '/mes?de=2027-02');
  await expect(cells(page)).toHaveCount(28);
  await expect(cells(page).nth(0)).toHaveAttribute('aria-label', 'Seg 1, livre');

  await open(page, '/mes?de=2026-08');
  await expect(cells(page)).toHaveCount(42);
  await expect(cells(page).nth(5)).toHaveAttribute('aria-label', 'Sáb 1, livre');
});

test('each day shows its count and shade, with the legend and no patient name (criteria 3, 4)', async ({
  page,
}) => {
  desktopOnly();
  await december(page);
  await open(page, '/mes');

  await expect(cell(page, 'Sex 18, 7 consultas')).toContainText('7 consultas');
  await expect(cell(page, 'Qua 23, livre')).toContainText('livre');
  await expect(cell(page, 'Ter 29, 1 consulta')).toContainText('1 consulta');
  await expect(cell(page, 'Ter 1, 3 consultas')).toContainText('3 consultas');
  await expect(cell(page, 'Seg 14, 5 consultas, hoje')).toBeVisible();
  // Missed counts, cancelled does not (FRY-63 Q6).
  await expect(cell(page, 'Ter 8, 1 consulta')).toBeVisible();
  await expect(cell(page, 'Ter 15, 1 consulta')).toBeVisible();

  expect(await style(page, 'Qua 23, livre', 'border-top-style')).toBe('dashed');
  expect(await style(page, 'Ter 29, 1 consulta', 'background-color')).toBe('rgb(236, 230, 255)');
  expect(await style(page, 'Ter 1, 3 consultas', 'background-color')).toBe('rgb(185, 168, 255)');
  expect(await style(page, 'Sex 18, 7 consultas', 'background-color')).toBe('rgb(75, 54, 184)');
  expect(await style(page, 'Sex 18, 7 consultas', 'color')).toBe('rgb(255, 255, 255)');

  await expect(grid(page)).not.toContainText('Paciente');
  await expect(grid(page)).not.toContainText('Faltou');
  await expect(page.getByRole('list', { name: 'Legenda' }).getByRole('listitem')).toHaveText([
    'Livre',
    '1–2',
    '3–4',
    '5 ou mais',
  ]);
  await expect(page.getByText('Clique num dia para ver as consultas ao lado.')).toBeVisible();
});

test('the arrows step a month and "Hoje" shows only off the current month (criteria 5, 6)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);
  await open(page, '/mes');
  await expect(hoje(page)).toHaveCount(0);

  await header(page).getByRole('link', { name: 'Próximo mês' }).click();
  await expect(page).toHaveURL(/\/mes\?de=2027-01$/);
  await expect(label(page)).toHaveText('Janeiro 2027');
  await expect(hoje(page)).toBeVisible();

  await header(page).getByRole('link', { name: 'Mês anterior' }).click();
  await header(page).getByRole('link', { name: 'Mês anterior' }).click();
  await expect(page).toHaveURL(/\/mes\?de=2026-11$/);
  await expect(label(page)).toHaveText('Novembro 2026');

  await hoje(page).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/mes$/);
  await expect(label(page)).toHaveText('Dezembro 2026');
  await expect(cell(page, 'Seg 14, livre, hoje')).toHaveAttribute('aria-pressed', 'true');
  await expect(hoje(page)).toHaveCount(0);
  await expect(label(page)).toBeFocused();
});

test('a day is always chosen: the address, else today or the 1st (criterion 7)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);
  const pressed = grid(page).locator('[aria-pressed="true"]');

  await open(page, '/mes');
  await expect(pressed).toHaveAttribute('aria-label', 'Seg 14, livre, hoje');
  await open(page, '/mes?de=2027-02');
  await expect(pressed).toHaveAttribute('aria-label', 'Seg 1, livre');
  await open(page, '/mes/dia?dia=2027-01-06');
  await expect(label(page)).toHaveText('Janeiro 2027');
  await expect(pressed).toHaveAttribute('aria-label', 'Qua 6, livre');
  await open(page, '/mes?de=2026-13');
  await expect(label(page)).toHaveText('Dezembro 2026');
  await expect(pressed).toHaveAttribute('aria-label', 'Seg 14, livre, hoje');
  await open(page, '/mes/dia?dia=2026-12-40');
  await expect(label(page)).toHaveText('Dezembro 2026');
  await expect(pressed).toHaveAttribute('aria-label', 'Seg 14, livre, hoje');
  await expect(pressed).toHaveCount(1);

  // A click chooses the day by its address.
  await cell(page, 'Sex 18, livre').click();
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-18$/);
  await expect(pressed).toHaveAttribute('aria-label', 'Sex 18, livre');
  await expect(chosen(page).getByRole('heading', { level: 2 })).toHaveText('Sexta, 18 de dezembro');
});

test('the chosen day has the índigo outline, today the yellow one (criterion 8)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);

  await open(page, '/mes/dia?dia=2026-12-18');
  expect(await style(page, 'Sex 18, livre', 'outline-color')).toBe('rgb(42, 30, 92)');
  expect(await style(page, 'Sex 18, livre', 'outline-width')).toBe('3px');
  expect(await style(page, 'Seg 14, livre, hoje', 'outline-color')).toBe('rgb(255, 201, 74)');
  expect(await style(page, 'Seg 14, livre, hoje', 'outline-width')).toBe('3px');
  expect(await style(page, 'Sáb 19, livre', 'outline-style')).toBe('none');

  // Today chosen: the índigo one only.
  await open(page, '/mes');
  expect(await style(page, 'Seg 14, livre, hoje', 'outline-color')).toBe('rgb(42, 30, 92)');

  // A month without today outlines only the chosen day.
  await open(page, '/mes?de=2027-01');
  await expect(grid(page).locator('.dmonth__day--today')).toHaveCount(0);
  expect(await style(page, 'Sex 1, livre', 'outline-color')).toBe('rgb(42, 30, 92)');
});

test('while the month loads, or when its read fails, no day is shown free (criterion 9)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);
  const release = await hold(page, APPOINTMENTS);

  await page.goto('/mes');
  await expect(loader(page)).toBeVisible();
  await expect(label(page)).toHaveText('Dezembro 2026');
  await expect(grid(page)).toHaveCount(0);
  await expect(chosen(page)).toHaveCount(0);
  await expect(page.getByText('livre')).toHaveCount(0);
  await release();
  await expect(cell(page, 'Qua 23, livre')).toBeVisible();

  await page.unrouteAll();
  await fail(page, APPOINTMENTS);
  await page.goto('/mes?de=2027-01');
  await expect(failure(page)).toContainText('Não foi possível carregar sua agenda');
  await expect(failure(page).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  await expect(grid(page)).toHaveCount(0);
  await expect(chosen(page)).toHaveCount(0);
});
