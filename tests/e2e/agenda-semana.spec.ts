import {
  MONDAY,
  COLOURS,
  MUTED,
  monday,
  open,
  colour,
  weekLabel,
  dayNames,
  inWeek,
  consulta,
  free,
} from './agenda-support.js';
import { dentist, expect, phoneOnly, pinClock, seed, test } from './support.js';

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
  await expect(mondayRows.getByTestId('week-time')).toHaveText([
    '08:30',
    '10:00',
    '11:30',
    '14:00',
    '15:30',
  ]);
  await expect(mondayRows.getByTestId('week-name')).toHaveText([
    'Ana Souza',
    'Carlos Lima',
    'Juliana Rocha',
    'Marcos Pereira',
    'Beatriz Alves',
  ]);
  await expect(mondayRows.getByTestId('week-place')).toHaveText([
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
  await expect(mondayRows.getByTestId('week-now')).toHaveText(['agora']);
  await expect(mondayRows.nth(1)).toContainText('agora');
  // Ended: time and name greyed, the name at regular weight.
  expect(await colour(mondayRows.nth(0).getByTestId('week-name'))).toBe(MUTED);
  expect(await colour(mondayRows.nth(0).getByTestId('week-time'))).toBe(MUTED);
  await expect(mondayRows.nth(0).getByTestId('week-name')).toHaveCSS('font-weight', '400');
  expect(await colour(mondayRows.nth(2).getByTestId('week-name'))).not.toBe(MUTED);
  expect(await colour(mondayRows.nth(2).getByTestId('week-time'))).not.toBe(MUTED);
  await expect(mondayRows.nth(2).getByTestId('week-name')).toHaveCSS('font-weight', '600');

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
  // css-lint 8: a day heading in a section keeps its size, weight and 4 px gap below.
  const busyDay = page.getByRole('region', { name: 'Ter 1' }).locator('[id^="dia-"]');
  await expect(busyDay).toHaveCSS('font-size', '14px');
  await expect(busyDay).toHaveCSS('font-weight', '700');
  await expect(busyDay).toHaveCSS('margin-bottom', '4px');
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
