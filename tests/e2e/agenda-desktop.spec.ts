import {
  COLOURS,
  deskWeek,
  endedCards,
  MUTED,
  monday,
  open,
  colour,
  today,
  weekLabel,
  dayNames,
  inWeek,
  card,
  deskHeader,
  deskLabel,
  deskPage,
} from './agenda-support.js';
import { bar } from './assistant-support.js';
import { agendar, desktopOnly, expect, isDesktop, seed, test } from './support.js';

// S4 - today and the week on one desktop page

test('the desktop shows the header, today on the left and the week on the right', async ({
  page,
}) => {
  desktopOnly();
  const { who } = await monday(page);
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
    workplace: 1,
  });

  for (const path of ['/', '/semana']) {
    await open(page, path);

    // The header.
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Siso, ir para a agenda' })).toBeVisible();
    // "Semana | Mês" in the switch, and no "Hoje" on this week (AD-043, AD-044).
    await expect(header.getByRole('navigation', { name: 'Visão' }).getByRole('link')).toHaveText([
      'Semana',
      'Mês',
    ]);
    await expect(header.getByRole('link', { name: 'Hoje', exact: true })).toHaveCount(0);
    await expect(header.getByRole('link', { name: 'Semana anterior' })).toBeVisible();
    await expect(header.getByRole('heading', { level: 1 })).toHaveText('30 nov – 5 dez');
    await expect(header.getByRole('link', { name: 'Próxima semana' })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Agendar', exact: true })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Ajustes' })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Cancelados' })).toBeVisible();

    // Today, on the left.
    const left = today(page);
    await expect(card(page)).toHaveCount(1);
    await expect(card(page).getByTestId('card-badge')).toHaveText('Agora');
    await expect(card(page).getByTestId('card-range')).toHaveText('10:00 – 11:00');
    await expect(card(page)).toContainText('Carlos Lima');
    await expect(card(page)).toContainText('Clínica Bela Vista');
    await expect(card(page).getByRole('link', { name: 'Ligar' })).toHaveAttribute(
      'href',
      'tel:+5511900000001',
    );
    await expect(card(page).getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/5511900000001',
    );
    await expect(left.getByText('Depois, hoje')).toBeVisible();
    // Each later row: its time, its patient and its place, in order.
    await expect(left).toContainText(
      [
        'Depois, hoje',
        '11:30Juliana RochaOdonto Centro',
        '14:00Marcos PereiraConsultório Jardins',
        '15:30Beatriz AlvesConsultório Jardins',
      ].join(''),
    );
    const juliana = left.getByRole('link', { name: 'Juliana Rocha', exact: true }).locator('..');
    await expect(juliana.getByTestId('workplace-dot')).toHaveCSS(
      'background-color',
      COLOURS[1] ?? '',
    );
    // No call icons and no fold on the desktop.
    await expect(left.getByRole('link', { name: /^Ligar para/ })).toHaveCount(0);
    await expect(left.getByRole('link', { name: /^Abrir WhatsApp/ })).toHaveCount(0);
    await expect(page.getByText('Mais cedo')).toHaveCount(0);
    await expect(left.getByText('Ana Souza')).toHaveCount(0);

    // The week, on the right.
    const week = page.getByRole('main');
    const leftBox = await left.boundingBox();
    const weekBox = await week.boundingBox();
    expect((leftBox?.x ?? 0) + (leftBox?.width ?? 0)).toBeLessThanOrEqual(weekBox?.x ?? 0);
    await expect(dayNames(page)).toHaveText([
      'Seg 30 · hoje',
      'Ter 1',
      'Qua 2',
      'Qui 3',
      'Sex 4',
      'Sáb 5',
    ]);
    const todayColumn = week.getByRole('region', { name: 'Seg 30 · hoje' });
    // Today's column is the only one in Siso's mist.
    const MIST = 'rgb(236, 230, 255)';
    expect(
      await week
        .getByRole('region')
        .evaluateAll((days) => days.map((day) => getComputedStyle(day).backgroundColor)),
    ).toEqual([
      MIST,
      'rgba(0, 0, 0, 0)',
      'rgba(0, 0, 0, 0)',
      'rgba(0, 0, 0, 0)',
      'rgba(0, 0, 0, 0)',
      'rgba(0, 0, 0, 0)',
    ]);
    const tuesday = week.getByRole('region', { name: 'Ter 1' });
    expect(
      await todayColumn.evaluate((element) => getComputedStyle(element).backgroundColor),
    ).not.toBe(await tuesday.evaluate((element) => getComputedStyle(element).backgroundColor));
    const cards = todayColumn.getByTestId('week-card');
    // Each card: its time, its patient and its place, and nothing else.
    await expect(cards).toHaveText([
      /^08:30Ana SouzaClínica Bela Vista$/,
      /^10:00Carlos LimaClínica Bela Vista$/,
      /^11:30Juliana RochaOdonto Centro$/,
      /^14:00Marcos PereiraConsultório Jardins$/,
      /^15:30Beatriz AlvesConsultório Jardins$/,
    ]);
    // The workplace's colour is the card's left edge.
    const edge = (index: number) =>
      cards.nth(index).evaluate((element) => getComputedStyle(element).boxShadow);
    expect(await edge(0)).toContain(COLOURS[0]);
    expect(await edge(2)).toContain(COLOURS[1]);
    expect(await edge(3)).toContain(COLOURS[2]);
    // The ended one is greyed: the only card drawn in muted.
    expect(await colour(cards.nth(0).getByText('Ana Souza', { exact: true }))).toBe(MUTED);
    expect(await colour(cards.nth(1).getByText('Carlos Lima', { exact: true }))).not.toBe(MUTED);
    await expect.poll(() => endedCards(week)).toBe(1);
    await expect(tuesday.getByTestId('week-card')).toHaveText([
      /09:00.*Paulo Mendes.*Odonto Centro/,
    ]);
    for (const day of ['Qua 2', 'Qui 3', 'Sex 4', 'Sáb 5']) {
      await expect(week.getByRole('region', { name: day })).toHaveText(`${day}Livre`);
    }
  }
});

// FRY-80: hovering keeps each name's and card's colour, as desktop.css's :hover rules did.
test('a later name, a card and an ended card keep their colour under the pointer (FRY-80 criterion 8)', async ({
  page,
}) => {
  desktopOnly();
  await monday(page);
  await open(page);

  const INDIGO = 'rgb(42, 30, 92)';
  const look = (locator: ReturnType<typeof today>) =>
    locator.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.color, style.textDecorationLine];
    });
  const later = today(page).getByRole('link', { name: 'Juliana Rocha', exact: true });
  await later.hover();
  expect(await look(later)).toEqual([INDIGO, 'none']);

  const cards = page.getByRole('region', { name: 'Seg 30 · hoje' }).getByTestId('week-card');
  await cards.nth(1).hover();
  expect(await look(cards.nth(1))).toEqual([INDIGO, 'none']);
  await cards.nth(0).hover();
  expect(await look(cards.nth(0))).toEqual([MUTED, 'none']);
});

test('the header offers Cancelados and Agendar', async ({ page }) => {
  await monday(page);
  for (const path of ['/', '/semana', '/semana?de=2026-12-14']) {
    await open(page, path);
    await expect(page.getByRole('link', { name: 'Siso, ir para a agenda' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ajustes' })).toBeVisible();
    await expect(agendar(page)).toBeVisible();
    await expect(agendar(page)).toHaveAttribute('href', '/agendar');
    const cancelados = page.getByRole('link', { name: /^Cancelados/ });
    if (isDesktop()) {
      // In the header, before "+ Agendar" (capture 33); it opens on today.
      const header = page.getByRole('banner');
      await expect(header.getByRole('link', { name: 'Cancelados' })).toBeVisible();
      const before = (await cancelados.boundingBox())?.x ?? Infinity;
      const after = (await agendar(page).boundingBox())?.x ?? 0;
      expect(before).toBeLessThan(after);
      await expect(cancelados).toHaveAttribute('href', '/cancelados');
    } else if (path === '/') {
      // On the phone, beside Hoje's title (capture 15); the week has none.
      await expect(cancelados).toHaveText('Cancelados');
      await expect(cancelados).toHaveAttribute('href', '/cancelados?dia=2026-11-30');
    } else {
      await expect(cancelados).toHaveCount(0);
    }
  }

  if (isDesktop()) {
    // Ajustes has the same header.
    await page.goto('/ajustes');
    const header = page.getByRole('banner');
    const cancelados = header.getByRole('link', { name: 'Cancelados' });
    await expect(cancelados).toBeVisible();
    const before = (await cancelados.boundingBox())?.x ?? Infinity;
    const after = (await header.getByRole('link', { name: 'Agendar' }).boundingBox())?.x ?? 0;
    expect(before).toBeLessThan(after);
  }
});

test('once every appointment has ended the left panel says so', async ({ page }) => {
  desktopOnly();
  const { who } = await monday(page, '18:00');
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });
  await open(page);
  const left = today(page);

  await expect(card(page)).toHaveCount(0);
  await expect(left.getByText('Dia livre')).toHaveCount(0);
  await expect(left.getByText('Depois, hoje')).toHaveCount(0);
  await expect(left.getByText('Sem mais consultas hoje.')).toBeVisible();
  await expect(left.getByTestId('next-line')).toHaveText('Próxima: amanhã, 09:00 · Paulo Mendes');
  await expect(left.getByText('Agenda atualizada às 18:00')).toBeVisible();
  await expect(page.getByText('Mais cedo')).toHaveCount(0);
  // The ended ones stay in the week, greyed.
  await expect.poll(() => endedCards(page.getByRole('main'))).toBe(5);
});

test('Semana stays selected, and Hoje shows only off this week and returns to it', async ({
  page,
}) => {
  desktopOnly();
  await monday(page);
  await open(page);
  const header = page.getByRole('banner');
  const tabs = header.getByRole('navigation', { name: 'Visão' });
  const hoje = header.getByRole('link', { name: 'Hoje', exact: true });
  const selected = async () => {
    await expect(tabs.getByRole('link')).toHaveText(['Semana', 'Mês']);
    await expect(tabs.getByRole('link', { name: 'Semana' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  };
  await selected();
  await expect(hoje).toHaveCount(0);

  await page.getByRole('link', { name: 'Próxima semana' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-12-07$/);
  await expect(weekLabel(page)).toHaveText('7 – 12 dez');
  await expect(dayNames(page).first()).toHaveText('Seg 7');
  await selected();
  await expect(hoje).toBeVisible();
  // The left panel is still today.
  await expect(card(page)).toContainText('Carlos Lima');
  await expect(today(page).getByText('Depois, hoje')).toBeVisible();

  // From the keyboard: the link goes away, and its focus lands on the week's label.
  await hoje.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/$/);
  await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');
  await expect(header.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(dayNames(page).first()).toHaveText('Seg 30 · hoje');
  await selected();
  await expect(hoje).toHaveCount(0);

  await page.getByRole('link', { name: 'Semana anterior' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-11-23$/);
  await expect(weekLabel(page)).toHaveText('23 – 28 nov');
  await selected();
  await expect(hoje).toBeVisible();
  await expect(card(page)).toContainText('Carlos Lima');

  // This week by its own address shows no "Hoje" either.
  await open(page, '/semana?de=2026-12-02');
  await expect(weekLabel(page)).toHaveText('30 nov – 5 dez');
  await expect(hoje).toHaveCount(0);

  await tabs.getByRole('link', { name: 'Semana' }).click();
  await expect(page).toHaveURL(/\/semana\?de=2026-12-02$/);
});

test("the side panel shows the appointment's week behind it and closes three ways", async ({
  page,
}) => {
  desktopOnly();
  const { who } = await monday(page);
  const later = await seed(page, who, {
    patientName: 'Lúcia Freitas',
    localDate: '2026-12-10',
    localStart: '08:00',
    workplace: 2,
  });
  await open(page);
  const panel = page.getByRole('dialog', { name: 'Consulta' });
  const behind = deskPage(page);

  // From the week.
  await inWeek(page, 'Juliana Rocha').click();
  await expect(panel.getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha');
  await expect(panel).toContainText('Segunda, 30 nov · 11:30 – 12:30 · 60 min');
  await expect(behind).toHaveAttribute('inert', '');
  await expect(deskLabel(behind)).toHaveText('30 nov – 5 dez');
  await expect(deskWeek(behind)).toContainText('Marcos Pereira');
  // On the right, over the dimmed page.
  const box = await panel.boundingBox();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBe(1280);
  expect(box?.x ?? 0).toBeGreaterThan(640);
  const dim = page.getByTestId('panel-dim');
  expect(await dim.evaluate((element) => getComputedStyle(element).backgroundColor)).toMatch(
    /^rgba\(.*, 0\.\d+\)$/,
  );

  // Escape.
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await expect(behind).not.toHaveAttribute('inert');

  // From the left panel; a click on the dimmed page.
  await today(page).getByRole('link', { name: 'Marcos Pereira', exact: true }).click();
  await expect(panel.getByRole('heading', { level: 1 })).toHaveText('Marcos Pereira');
  await dim.click({ position: { x: 60, y: 400 } });
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);

  // Another week's appointment has its own week behind it; the back link.
  await page.goto(`/consulta/${later}?dia=2026-12-10`);
  await expect(panel.getByRole('heading', { level: 1 })).toHaveText('Lúcia Freitas');
  await expect(deskLabel(behind)).toHaveText('7 – 12 dez');
  await expect(deskWeek(behind)).toContainText('Lúcia Freitas');
  await expect(
    behind.getByRole('complementary', { name: 'Hoje', includeHidden: true }),
  ).toContainText('Carlos Lima');
  await panel.getByRole('link', { name: 'Semana' }).click();
  await expect(panel).toHaveCount(0);
  await expect(page).toHaveURL(/\/semana\?de=2026-12-10$/);
  await expect(weekLabel(page)).toHaveText('7 – 12 dez');
});

test('a narrow desktop scrolls the week sideways, not the page', async ({ page }) => {
  desktopOnly();
  const { who } = await monday(page);
  await seed(page, who, {
    patientName: 'Helena Duarte',
    localDate: '2026-12-06',
    localStart: '10:00',
  });
  const week = page.getByRole('main');
  const measure = async () => ({
    columns: await week
      .getByRole('region')
      .evaluateAll((days) => days.map((day) => day.getBoundingClientRect().width)),
    weekScrolls: await week.evaluate((element) => element.scrollWidth > element.clientWidth),
    left: await today(page).evaluate(
      (element): DOMRect | undefined => element.getBoundingClientRect().toJSON() as DOMRect,
    ),
    ...(await page.evaluate(() => ({
      pageWidth: document.documentElement.scrollWidth,
      window: window.innerWidth,
    }))),
    header: await deskHeader(page).evaluate(
      (element): DOMRect => element.getBoundingClientRect().toJSON() as DOMRect,
    ),
  });

  // 1440 px: seven days fit, as capture 20 draws them.
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await expect(dayNames(page)).toHaveCount(7);
  let sizes = await measure();
  expect(sizes.columns).toHaveLength(7);
  expect(Math.min(...sizes.columns)).toBeGreaterThanOrEqual(140);
  expect(sizes.weekScrolls).toBe(false);
  expect(sizes.pageWidth).toBeLessThanOrEqual(1440);

  // 800 px: the columns stop at 140 px and the week scrolls, alone.
  await page.setViewportSize({ width: 800, height: 900 });
  sizes = await measure();
  expect(sizes.window).toBe(800);
  for (const column of sizes.columns) {
    expect(column).toBeCloseTo(140, 0);
  }
  expect(sizes.weekScrolls).toBe(true);
  expect(sizes.pageWidth).toBeLessThanOrEqual(800);
  // The header and the left panel are inside the window.
  expect(sizes.header.left).toBeGreaterThanOrEqual(0);
  expect(sizes.header.right).toBeLessThanOrEqual(800);
  expect(sizes.left?.left).toBeGreaterThanOrEqual(0);
  expect(sizes.left?.right ?? 0).toBeLessThan(800);

  await week.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(page.getByRole('region', { name: 'Dom 6' })).toBeInViewport();
  const after = await measure();
  expect(after.header.left).toBe(sizes.header.left);
  expect(after.left?.left).toBe(sizes.left?.left);
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
  await expect(card(page)).toBeInViewport();
});

test('767 px is the phone layout and 768 px the desktop one, on opening and on resizing', async ({
  page,
}) => {
  desktopOnly();
  await monday(page);

  await page.setViewportSize({ width: 767, height: 900 });
  await open(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');
  await expect(page.getByTestId('phone-bar')).toBeVisible();
  await expect(bar(page)).toBeVisible();
  await expect(deskHeader(page)).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Seg 30 · hoje' })).toHaveCount(0);

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(deskHeader(page)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('30 nov – 5 dez');
  await expect(page.getByRole('complementary', { name: 'Hoje' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Seg 30 · hoje' })).toBeVisible();
  await expect(page.getByTestId('phone-bar')).toHaveCount(0);
  await expect(bar(page)).toHaveCount(0);

  // Opened at 768 px, the page is the desktop one from the start, the width read from the theme
  // (preflight plan, criteria 13 and 15, AD-062).
  await page.reload();
  await expect(deskHeader(page)).toBeVisible();
  await expect(page.getByTestId('phone-bar')).toHaveCount(0);

  // And back under it, the phone's again.
  await page.setViewportSize({ width: 767, height: 900 });
  await expect(page.getByTestId('phone-bar')).toBeVisible();
  await expect(deskHeader(page)).toHaveCount(0);
});
