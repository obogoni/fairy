import type { Page } from '@playwright/test';
import {
  APPOINTMENTS,
  fail,
  failure,
  hold,
  loader,
  monthHeads,
  monthShape,
  MUTED,
  open,
} from './agenda-support.js';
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
const cell = (page: Page, name: string) => grid(page).getByRole('link', { name, exact: true });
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
  await expect(monthHeads(grid(page))).toHaveText([
    'Seg',
    'Ter',
    'Qua',
    'Qui',
    'Sex',
    'Sáb',
    'Dom',
  ]);
  // The 1st under "Ter", 5 rows.
  const days = grid(page).getByRole('link');
  await expect(days.first()).toHaveAccessibleName('Ter 1, livre');
  expect(await monthShape(grid(page))).toEqual({ firstUnder: 'Ter', weeks: 5 });

  await open(page, '/mes?de=2027-02');
  await expect(days.first()).toHaveAccessibleName('Seg 1, livre');
  expect(await monthShape(grid(page))).toEqual({ firstUnder: 'Seg', weeks: 4 });

  await open(page, '/mes?de=2026-08');
  await expect(days.first()).toHaveAccessibleName('Sáb 1, livre');
  expect(await monthShape(grid(page))).toEqual({ firstUnder: 'Sáb', weeks: 6 });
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
  await expect(cell(page, 'Seg 14, livre, hoje')).toHaveAttribute('aria-current', 'true');
  await expect(hoje(page)).toHaveCount(0);
  await expect(label(page)).toBeFocused();
});

test('a day is always chosen: the address, else today or the 1st (criterion 7)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);
  const pressed = grid(page).locator('[aria-current="true"]');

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
  await expect(grid(page).getByRole('link', { name: /, hoje$/ })).toHaveCount(0);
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

// FRY-69 S2 - the chosen day in the left column (month-screens 04 and 05)

const rows = (page: Page) =>
  chosen(page).getByRole('list', { name: 'Consultas' }).getByRole('link');
const panel = (page: Page) => page.getByRole('dialog', { name: 'Consulta' });
const dayChips = (page: Page) => page.getByRole('group', { name: 'Dia' }).getByRole('button');

test('a clicked day lists its appointments on the left, greyed when ended, tagged when missed (criteria 11, 12)', async ({
  page,
}) => {
  desktopOnly();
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
    workplace: 0,
  });
  await book(page, who, TODAY, 1, 'Cedo');
  const missed = await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: TODAY,
    localStart: '09:00',
    durationMinutes: 30,
  });
  await setStatus(page, missed, 'missed');
  await seed(page, who, {
    patientName: 'Juliana Rocha',
    localDate: TODAY,
    localStart: '15:00',
  });

  await open(page, '/mes');
  await cell(page, 'Sex 18, 2 consultas').click();
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-18$/);
  await expect(chosen(page).getByText('Dia escolhido', { exact: true })).toBeVisible();
  await expect(chosen(page).getByRole('heading', { level: 2 })).toHaveText('Sexta, 18 de dezembro');
  await expect(chosen(page).getByText('2 consultas', { exact: true })).toBeVisible();
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).nth(0)).toContainText('08:00');
  await expect(rows(page).nth(0)).toContainText('Tiago Nunes');
  await expect(rows(page).nth(0)).toContainText('Clínica Bela Vista');
  await expect(rows(page).nth(1)).toContainText('11:00');
  await expect(rows(page).nth(1)).toContainText('Renata Costa');
  await expect(rows(page).nth(1)).toContainText('Odonto Centro');

  // Today: "Hoje" over its title; the ended one greyed, the missed one tagged.
  await cell(page, 'Seg 14, 3 consultas, hoje').click();
  await expect(chosen(page).getByText('Hoje', { exact: true })).toBeVisible();
  await expect(chosen(page).getByText('3 consultas', { exact: true })).toBeVisible();
  await expect(rows(page)).toHaveText([
    /08:00.*Cedo 1/,
    /09:00.*Paulo Mendes.*Faltou/,
    /15:00.*Juliana Rocha/,
  ]);
  const colour = (index: number) =>
    rows(page)
      .nth(index)
      .evaluate((element) => getComputedStyle(element).color);
  expect(await colour(0)).toBe('rgb(91, 84, 128)');
  expect(await colour(2)).toBe('rgb(42, 30, 92)');
});

test('a row opens the appointment over the month, and closing it keeps the day chosen (criterion 13)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, TODAY, '10:00');
  const who = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, who, {
    patientName: 'Renata Costa',
    localDate: '2026-12-18',
    localStart: '11:00',
  });
  const behind = page.locator('.page');
  const pressed = grid(page).locator('[aria-current="true"]');

  await open(page, '/mes/dia?dia=2026-12-18');
  await rows(page).first().click();
  await expect(panel(page).getByRole('heading', { level: 1 })).toHaveText('Renata Costa');
  await expect(behind).toHaveAttribute('inert', '');
  await expect(behind.locator('.topbar__label')).toHaveText('Dezembro 2026');
  await expect(pressed).toHaveAttribute('aria-label', 'Sex 18, 1 consulta');

  // Escape.
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-18$/);
  await expect(pressed).toHaveAttribute('aria-label', 'Sex 18, 1 consulta');

  // A click on the dimmed page.
  await rows(page).first().click();
  await page.getByTestId('panel-dim').click({ position: { x: 60, y: 400 } });
  await expect(panel(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-18$/);

  // Its back link, named after the day.
  await rows(page).first().click();
  await panel(page).getByRole('link', { name: 'Sexta, 18' }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-18$/);
  await expect(pressed).toHaveAttribute('aria-label', 'Sex 18, 1 consulta');

  // Reloaded, it waits under the month's header, not the week's (judge F3).
  await rows(page).first().click();
  const release = await hold(page, '**/settings');
  await page.reload();
  await expect(loader(page)).toBeVisible();
  await expect(tabs(page).getByRole('link', { name: 'Mês' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await release();
  await expect(panel(page).getByRole('heading', { level: 1 })).toHaveText('Renata Costa');
  await page.unrouteAll();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-18$/);

  // By its address alone, the week stays behind it.
  await rows(page).first().click();
  const url = page.url();
  await open(page, '/');
  await page.goto(url);
  await expect(panel(page).getByRole('heading', { level: 1 })).toHaveText('Renata Costa');
  await expect(behind.locator('.topbar__label')).toHaveText('14 – 19 dez');
});

test('a free day shows "Dia livre", and "Agendar consulta" books on it over the month (criteria 14, 15)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, TODAY, '10:00');
  const who = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, who, { patientName: 'Ana Souza', localDate: '2026-12-28', localStart: '08:30' });

  await open(page, '/mes');
  await cell(page, 'Qua 23, livre').click();
  await expect(chosen(page).getByText('Dia escolhido', { exact: true })).toBeVisible();
  await expect(chosen(page).getByRole('heading', { level: 2 })).toHaveText(
    'Quarta, 23 de dezembro',
  );
  await expect(chosen(page).getByText('Sem consultas', { exact: true })).toBeVisible();
  await expect(chosen(page).getByText('Dia livre')).toBeVisible();
  await expect(chosen(page).getByText('Nenhuma consulta, em nenhum local.')).toBeVisible();
  await expect(chosen(page)).not.toContainText('Próxima');
  await expect(chosen(page)).not.toContainText('Ana Souza');
  // css-lint 12: the free day's action keeps Siso lilac.
  await expect(chosen(page).getByRole('link', { name: 'Agendar consulta' })).toHaveCSS(
    'background-color',
    'rgb(124, 92, 255)',
  );

  await chosen(page).getByRole('link', { name: 'Agendar consulta' }).click();
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
  await expect(dayChips(page)).toHaveText(['Hoje', 'Amanhã', 'Qua, 23 dez']);
  await expect(dayChips(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
  // The month is behind the form, with that day chosen.
  const behind = page.locator('.booking__backdrop');
  await expect(behind.locator('.topbar__label')).toHaveText('Dezembro 2026');
  await expect(behind.locator('[aria-current="true"]')).toHaveAttribute(
    'aria-label',
    'Qua 23, livre',
  );
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2026-12-23$/);
  await expect(grid(page).locator('[aria-current="true"]')).toHaveAttribute(
    'aria-label',
    'Qua 23, livre',
  );

  // Today free, chosen by default: "Hoje".
  await open(page, '/mes');
  await chosen(page).getByRole('link', { name: 'Agendar consulta' }).click();
  await expect(dayChips(page).nth(0)).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page).toHaveURL(/\/mes$/);

  // A draft left in the tab keeps its own day.
  await open(page, '/mes/dia?dia=2026-12-23');
  await chosen(page).getByRole('link', { name: 'Agendar consulta' }).click();
  await page.getByLabel('Paciente').fill('Fernanda Dias');
  await dayChips(page).nth(1).click();
  await open(page, '/mes/dia?dia=2026-12-24');
  await chosen(page).getByRole('link', { name: 'Agendar consulta' }).click();
  await expect(page.getByLabel('Paciente')).toHaveValue('Fernanda Dias');
  await expect(dayChips(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
});

test('"+ Agendar" on the month starts on today and comes back to the month (criterion 16)', async ({
  page,
}) => {
  desktopOnly();
  await pinClock(page, TODAY, '10:00');
  await dentist(page, ['Clínica Bela Vista']);

  await open(page, '/mes/dia?dia=2027-01-06');
  await header(page).getByRole('link', { name: 'Agendar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
  await expect(dayChips(page).nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.booking__backdrop .topbar__label')).toHaveText('Janeiro 2027');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await expect(page).toHaveURL(/\/mes\/dia\?dia=2027-01-06$/);
  await expect(grid(page).locator('[aria-current="true"]')).toHaveAttribute(
    'aria-label',
    'Qua 6, livre',
  );
});

// FRY-69 S3 - the phone and the week stay as they are

test('at 768 px the month fits without a sideways scroll, every count whole (criterion 18)', async ({
  page,
}) => {
  desktopOnly();
  await page.setViewportSize({ width: 768, height: 900 });
  await december(page);
  await open(page, '/mes/dia?dia=2026-12-18');

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(768);
  for (const locator of [chosen(page), grid(page)]) {
    const box = await locator.boundingBox();
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(768);
  }
  // No count is cut: each line of a day fits its cell.
  const cut = await grid(page)
    .getByRole('link')
    .evaluateAll((links) =>
      links
        .flatMap((link) => [...link.children])
        .filter((line) => line.scrollWidth > line.clientWidth + 1)
        .map((line) => line.textContent),
    );
  expect(cut).toEqual([]);
  await expect(cell(page, 'Ter 1, 3 consultas')).toContainText('3 consultas');
});

// FRY-82: hovering keeps each day's and each row's colour, as desktop-month.css's :hover rules did.
test('a day and an ended row keep their colour under the pointer (FRY-82 criterion 9)', async ({
  page,
}) => {
  desktopOnly();
  await december(page);
  await open(page, `/mes/dia?dia=${TODAY}`);

  const look = async (locator: ReturnType<typeof grid>) => {
    await locator.hover();
    return locator.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.color, style.textDecorationLine];
    });
  };
  expect(await look(cell(page, 'Qua 23, livre'))).toEqual([MUTED, 'none']);
  expect(await look(cell(page, 'Sex 18, 7 consultas'))).toEqual(['rgb(255, 255, 255)', 'none']);
  expect(await look(cell(page, 'Ter 1, 3 consultas'))).toEqual(['rgb(42, 30, 92)', 'none']);
  expect(await look(rows(page).first())).toEqual([MUTED, 'none']);
});
