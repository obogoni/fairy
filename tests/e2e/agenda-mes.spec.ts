import type { Page } from '@playwright/test';
import {
  APPOINTMENTS,
  colour as textColour,
  fail,
  failure,
  hold,
  loader,
  monthShape,
  MUTED,
  open,
} from './agenda-support.js';
import { setStatus } from './changes-support.js';
import { dentist, type Dentist, expect, phoneOnly, pinClock, seed, test } from './support.js';

// FRY-63 S1 - the month on the phone (month-screens 01)

/** The captures' today: Monday 14 December 2026. */
const TODAY = '2026-12-14';

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Visão' });
const grid = (page: Page) => page.getByRole('region', { name: 'Dias do mês' });
const day = (page: Page, label: string) =>
  grid(page).getByRole('link', { name: label, exact: true });
const title = (page: Page) => page.getByRole('heading', { level: 1 });
const line = (page: Page) => page.getByTestId('title-line');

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

// FRY-79: hovering keeps each day's and each row's colour, as month.css's :hover rules did.
test('a day of the month and a row of a day keep their colour under the pointer (FRY-79 criterion 12)', async ({
  page,
}) => {
  phoneOnly();
  await december(page);
  await open(page, '/mes');

  const colour = (label: string) =>
    day(page, label).evaluate((element) => getComputedStyle(element).color);
  for (const [label, expected] of [
    ['Qua 23, livre', 'rgb(91, 84, 128)'],
    ['Sex 18, 7 consultas', 'rgb(255, 255, 255)'],
    ['Ter 1, 3 consultas', 'rgb(42, 30, 92)'],
  ] as const) {
    await day(page, label).hover();
    expect(await colour(label)).toBe(expected);
  }

  await open(page, '/mes/dia?dia=2026-12-18');
  const row = page.getByRole('list', { name: 'Consultas' }).getByRole('link').first();
  await row.hover();
  expect(
    await row.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.color, style.textDecorationLine];
    }),
  ).toEqual(['rgb(42, 30, 92)', 'none']);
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
  expect(await monthShape(grid(page))).toEqual({ firstUnder: 'Seg', weeks: 4 });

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

// FRY-63 S2 - a day opened from the month (month-screens 02 and 03)

const rows = (page: Page) => page.getByRole('list', { name: 'Consultas' }).getByRole('link');

test('a day opens its appointments in order, and a row opens the appointment and comes back (criteria 11, 12, 16)', async ({
  page,
}) => {
  phoneOnly();
  await pinClock(page, TODAY, '10:00');
  const who = await dentist(page, ['Clínica Bela Vista', 'Odonto Centro']);
  await seed(page, who, {
    patientName: 'Renata Costa',
    localDate: '2026-12-18',
    localStart: '11:00',
    workplace: 1,
  });
  await seed(page, who, {
    patientName: 'Tiago Nunes',
    localDate: '2026-12-18',
    localStart: '08:00',
  });
  const [cancelled] = await book(page, who, '2026-12-18', 1, 'Cancelada');
  await setStatus(page, cancelled ?? '', 'cancelled');
  await open(page, '/mes');

  await day(page, 'Sex 18, 2 consultas').click();

  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-18$/);
  await expect(title(page)).toHaveText('Sexta, 18');
  await expect(page.getByRole('link', { name: 'Dezembro' })).toBeVisible();
  await expect(tabs(page).getByRole('link', { name: 'Mês' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByText('2 consultas', { exact: true })).toBeVisible();
  await expect(rows(page)).toHaveText([
    /^08:00Tiago NunesClínica Bela Vista$/,
    /^11:00Renata CostaOdonto Centro$/,
  ]);
  await expect(page.getByRole('button', { name: /Peça ao assistente/ })).toBeVisible();
  // Capture 02's sizes: a 28 px way back and 60 px rows.
  expect((await page.getByRole('link', { name: 'Dezembro' }).boundingBox())?.height).toBe(28);
  expect((await rows(page).first().boundingBox())?.height).toBe(60);

  await rows(page).filter({ hasText: 'Renata Costa' }).click();
  await expect(page).toHaveURL(/\/consulta\/.+\?dia=2026-12-18$/);
  const back = page.getByRole('link', { name: 'Sexta, 18' });
  await expect(back).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-18$/);
  await expect(title(page)).toHaveText('Sexta, 18');

  // Opened from Semana, the appointment keeps AD-042's way back.
  await open(page, '/semana?de=2026-12-14');
  await page.getByTestId('week-row').filter({ hasText: 'Renata Costa' }).click();
  await expect(page.getByRole('link', { name: 'Semana' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sexta, 18' })).toHaveCount(0);
});

test('today opened from the month is the day screen, greying the ended and tagging the missed (criteria 11, 12)', async ({
  page,
}) => {
  phoneOnly();
  await pinClock(page, TODAY, '10:00');
  const who = await dentist(page, ['Clínica Bela Vista']);
  const ana = await seed(page, who, {
    patientName: 'Ana Souza',
    localDate: TODAY,
    localStart: '08:00',
  });
  await seed(page, who, { patientName: 'Bruno Dias', localDate: TODAY, localStart: '14:00' });
  await setStatus(page, ana, 'missed');
  await open(page, '/mes');

  await day(page, 'Seg 14, 2 consultas, hoje').click();

  await expect(title(page)).toHaveText('Segunda, 14');
  await expect(rows(page).filter({ hasText: 'Ana Souza' })).toContainText('Faltou');
  // Ended: its time and name greyed; the one still to come is not.
  const anaRow = rows(page).filter({ hasText: 'Ana Souza' });
  const brunoRow = rows(page).filter({ hasText: 'Bruno Dias' });
  expect(await textColour(anaRow.getByTestId('row-time'))).toBe(MUTED);
  expect(await textColour(anaRow.getByTestId('row-name'))).toBe(MUTED);
  expect(await textColour(brunoRow.getByTestId('row-time'))).not.toBe(MUTED);
  expect(await textColour(brunoRow.getByTestId('row-name'))).not.toBe(MUTED);
});

test('a free day says so with its weekday, what comes next, and steps a day at a time (criteria 13-15)', async ({
  page,
}) => {
  phoneOnly();
  await pinClock(page, TODAY, '10:00');
  const who = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, who, { patientName: 'Ana Souza', localDate: '2026-12-28', localStart: '08:30' });
  await seed(page, who, {
    patientName: 'Tiago Nunes',
    localDate: '2026-12-15',
    localStart: '08:00',
  });
  await open(page, '/mes');

  await day(page, 'Qua 23, livre').click();
  await expect(title(page)).toHaveText('Quarta, 23');
  await expect(page.getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(page.getByText('Nenhuma consulta nesta quarta, em nenhum local.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Agendar consulta' })).toBeVisible();
  await expect(page.getByTestId('next-line')).toHaveText('Próxima: seg 28, 08:30 · Ana Souza');

  // Saturday: "neste".
  await page.getByRole('link', { name: 'Próximo dia' }).click();
  await page.getByRole('link', { name: 'Próximo dia' }).click();
  await page.getByRole('link', { name: 'Próximo dia' }).click();
  await expect(page).toHaveURL(/dia=2026-12-26$/);
  await expect(page.getByText('Nenhuma consulta neste sábado, em nenhum local.')).toBeVisible();

  // Today, free, with the next one tomorrow.
  await open(page, `/mes/dia?dia=${TODAY}`);
  await expect(page.getByText('Nenhuma consulta nesta segunda, em nenhum local.')).toBeVisible();
  await expect(page.getByTestId('next-line')).toHaveText('Próxima: amanhã, 08:00 · Tiago Nunes');

  // A day before today: no "Próxima".
  await page.getByRole('link', { name: 'Dia anterior' }).click();
  await expect(title(page)).toHaveText('Domingo, 13');
  await expect(page.getByText('Nenhuma consulta neste domingo, em nenhum local.')).toBeVisible();
  await expect(page.getByTestId('next-line')).toHaveCount(0);

  // Across the year, and back to that month.
  await open(page, '/mes/dia?dia=2026-12-31');
  await page.getByRole('link', { name: 'Próximo dia' }).click();
  await expect(title(page)).toHaveText('Sexta, 1');
  await page.getByRole('link', { name: 'Janeiro' }).click();
  await expect(page).toHaveURL(/\/mes\?de=2027-01$/);
  await expect(title(page)).toHaveText('Janeiro');
});

test('while the day loads, or when its read fails, it is never "Dia livre"; a bad day opens the month (criteria 17, 18)', async ({
  page,
}) => {
  phoneOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);
  const release = await hold(page, APPOINTMENTS);
  await page.goto('/mes/dia?dia=2026-12-23');
  await expect(loader(page)).toBeVisible();
  await expect(title(page)).toHaveText('Quarta, 23');
  await expect(page.getByText('Dia livre')).toHaveCount(0);
  await release();
  await expect(page.getByText('Dia livre')).toBeVisible();

  await page.unrouteAll();
  await fail(page, APPOINTMENTS);
  await page.goto('/mes/dia?dia=2026-12-24');
  await expect(failure(page).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  await expect(page.getByText('Dia livre')).toHaveCount(0);

  await page.unrouteAll();
  await page.goto('/mes/dia?dia=2026-12-40');
  await expect(page).toHaveURL(/\/mes$/);
  await expect(title(page)).toHaveText('Dezembro');
});

// FRY-63 S3 - book on a free day (criterion 19)

const dayChips = (page: Page) => page.getByRole('group', { name: 'Dia' }).getByRole('button');

test('"Agendar consulta" on a free day of the month opens the form on that day', async ({
  page,
}) => {
  phoneOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);

  await open(page, '/mes/dia?dia=2026-12-23');
  await page.getByRole('link', { name: 'Agendar consulta' }).click();
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
  await expect(dayChips(page)).toHaveText(['Hoje', 'Amanhã', 'Qua, 23 dez']);
  await expect(dayChips(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-23$/);

  // Today, free, from the month: "Hoje".
  await open(page, `/mes/dia?dia=${TODAY}`);
  await page.getByRole('link', { name: 'Agendar consulta' }).click();
  await expect(dayChips(page).nth(0)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fechar' }).click();

  // Hoje's free day and the round "+" still start on today.
  await open(page, '/');
  await page.getByRole('link', { name: 'Agendar consulta' }).click();
  await expect(dayChips(page).nth(0)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await open(page, '/mes/dia?dia=2026-12-23');
  await page.getByRole('link', { name: 'Agendar', exact: true }).click();
  await expect(dayChips(page).nth(0)).toHaveAttribute('aria-pressed', 'true');

  // A draft left in the tab keeps its own day.
  await page.getByLabel('Paciente').fill('Fernanda Dias');
  await dayChips(page).nth(1).click();
  await open(page, '/mes/dia?dia=2026-12-23');
  await page.getByRole('link', { name: 'Agendar consulta' }).click();
  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  await expect(dayChips(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
});
