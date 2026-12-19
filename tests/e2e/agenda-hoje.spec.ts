import {
  MONDAY,
  COLOURS,
  MUTED,
  jumpTo,
  runClock,
  monday,
  open,
  colour,
  today,
  consulta,
  card,
  reads,
  hideAndShow,
} from './agenda-support.js';
import { bar } from './assistant-support.js';
import { agendar, dentist, expect, isDesktop, phoneOnly, pinClock, seed, test } from './support.js';

// S1 - Hoje on the phone

test("Hoje shows the date line of the tenant's zone, the title and the tabs", async ({ page }) => {
  phoneOnly();
  // 22:30 on Wednesday in São Paulo, already Thursday in UTC.
  await page.clock.setFixedTime(new Date('2026-12-03T01:30:00Z'));
  await dentist(page, ['Clínica Bela Vista']);

  await expect(page.getByTestId('title-line')).toHaveText('Quarta, 2 de dezembro');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');
  const tabs = page.getByRole('navigation', { name: 'Visão' });
  await expect(tabs.getByRole('link', { name: 'Hoje' })).toHaveAttribute('aria-current', 'page');
  await expect(tabs.getByRole('link', { name: 'Semana' })).not.toHaveAttribute('aria-current');
  await expect(page.getByRole('link', { name: 'Cancelados' })).toHaveAttribute(
    'href',
    '/cancelados?dia=2026-12-02',
  );

  // 00:30 on Thursday in São Paulo.
  await page.clock.setFixedTime(new Date('2026-12-03T03:30:00Z'));
  await open(page);
  await expect(page.getByTestId('title-line')).toHaveText('Quinta, 3 de dezembro');
});

test("yesterday's appointment still running is on Hoje until it ends", async ({ page }) => {
  phoneOnly();
  await pinClock(page, '2026-12-02', '00:15');
  const who = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '23:30',
    durationMinutes: 90,
  });
  await seed(page, who, {
    patientName: 'Renata Costa',
    localDate: '2026-12-01',
    localStart: '22:00',
  });

  await open(page);
  await expect(card(page)).toHaveCount(1);
  await expect(card(page)).toContainText('Agora');
  await expect(card(page)).toContainText('23:30 – 01:00');
  await expect(card(page)).toContainText('Paulo Mendes');
  await expect(page.getByText('Renata Costa')).toHaveCount(0);

  await pinClock(page, '2026-12-02', '01:00');
  await open(page);
  await expect(page.getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(page.getByText('Paulo Mendes')).toHaveCount(0);
  await expect(page.getByText('Renata Costa')).toHaveCount(0);
});

test('Hoje shows the card in progress, Depois and Mais cedo', async ({ page }) => {
  phoneOnly();
  await monday(page);
  await open(page);

  // The appointment in progress.
  await expect(card(page)).toHaveCount(1);
  await expect(card(page).getByTestId('card-badge')).toHaveText('Agora');
  await expect(card(page).getByTestId('card-range')).toHaveText('10:00 – 11:00');
  await expect(card(page).getByRole('link', { name: 'Carlos Lima' })).toBeVisible();
  await expect(card(page)).toContainText('Clínica Bela Vista');
  const call = card(page).getByRole('link', { name: 'Ligar' });
  await expect(call).toHaveAttribute('href', 'tel:+5511900000001');
  const chat = card(page).getByRole('link', { name: 'WhatsApp' });
  await expect(chat).toHaveAttribute('href', 'https://wa.me/5511900000001');
  await expect(chat).toHaveAttribute('target', '_blank');
  await expect(chat).toHaveAttribute('rel', 'noopener noreferrer');

  // Depois: the upcoming ones, in the order read.
  await expect(page.getByText('Depois', { exact: true })).toBeVisible();
  const later = page.getByRole('list', { name: 'Depois' }).getByRole('listitem');
  await expect(later).toHaveCount(3);
  await expect(later.getByTestId('row-time')).toHaveText(['11:30', '14:00', '15:30']);
  await expect(later.getByTestId('row-name')).toHaveText([
    'Juliana Rocha',
    'Marcos Pereira',
    'Beatriz Alves',
  ]);
  await expect(later.getByTestId('place-line')).toHaveText([
    'Odonto Centro',
    'Consultório Jardins',
    'Consultório Jardins · sem telefone',
  ]);
  const dots = later.getByTestId('workplace-dot');
  await expect(dots.nth(0)).toHaveCSS('background-color', COLOURS[1] ?? '');
  await expect(dots.nth(1)).toHaveCSS('background-color', COLOURS[2] ?? '');

  // A row with a phone has the two icon links; one without has none.
  const juliana = later.nth(0);
  await expect(juliana.getByRole('link', { name: 'Ligar para Juliana Rocha' })).toHaveAttribute(
    'href',
    'tel:+5511900000002',
  );
  const whatsapp = juliana.getByRole('link', { name: 'Abrir WhatsApp de Juliana Rocha' });
  await expect(whatsapp).toHaveAttribute('href', 'https://wa.me/5511900000002');
  await expect(whatsapp).toHaveAttribute('target', '_blank');
  await expect(whatsapp).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(later.nth(2).getByRole('link')).toHaveText(['Beatriz Alves']);

  // Mais cedo: one ended appointment is named, several are counted.
  const earlier = page.getByRole('button', { name: /^Mais cedo/ });
  await expect(earlier.getByTestId('earlier-line')).toHaveText('Mais cedo: 08:30 Ana Souza');
  await expect(earlier.getByTestId('earlier-toggle')).toHaveText('Ver');
  await expect(page.getByText('Ana Souza', { exact: true })).toHaveCount(0);

  await pinClock(page, MONDAY, '12:00');
  await open(page);
  await expect(card(page)).toContainText('Juliana Rocha');
  await expect(earlier.getByTestId('earlier-line')).toHaveText('Mais cedo: 2 consultas');
});

test('with nothing in progress the next appointment is the card with Próxima', async ({ page }) => {
  phoneOnly();
  await monday(page, '09:30');
  await open(page);

  await expect(card(page)).toHaveCount(1);
  await expect(card(page).getByTestId('card-badge')).toHaveText('Próxima');
  await expect(card(page)).not.toContainText('Agora');
  await expect(card(page)).toContainText('10:00 – 11:00');
  await expect(card(page)).toContainText('Carlos Lima');
  const later = page.getByRole('list', { name: 'Depois' }).getByRole('listitem');
  await expect(later.getByTestId('row-name')).toHaveText([
    'Juliana Rocha',
    'Marcos Pereira',
    'Beatriz Alves',
  ]);

  // The last upcoming one is the card, and nothing is left for "Depois".
  await pinClock(page, MONDAY, '15:00');
  await open(page);
  await expect(card(page).getByTestId('card-badge')).toHaveText('Próxima');
  await expect(card(page)).toContainText('Beatriz Alves');
  await expect(page.getByText('Depois', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Depois' })).toHaveCount(0);
});

test('a card without a phone reads sem telefone', async ({ page }) => {
  phoneOnly();
  await monday(page, '15:40');
  await open(page);

  await expect(card(page).getByTestId('card-badge')).toHaveText('Agora');
  await expect(card(page)).toContainText('Beatriz Alves');
  await expect(card(page)).toContainText('sem telefone');
  await expect(card(page).getByRole('link')).toHaveText(['Beatriz Alves']);
});

test('Ver lists the ended appointments and Ocultar folds them', async ({ page }) => {
  phoneOnly();
  await monday(page, '12:00');
  await open(page);

  const fold = page.getByRole('button', { name: /^Mais cedo/ });
  const list = page.getByRole('list', { name: 'Mais cedo' });
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await expect(list).toHaveCount(0);

  await fold.getByText('Ver').click();

  await expect(fold).toHaveAttribute('aria-expanded', 'true');
  await expect(fold.getByTestId('earlier-toggle')).toHaveText('Ocultar');
  const rows = list.getByRole('listitem');
  await expect(rows.getByTestId('row-name')).toHaveText(['Ana Souza', 'Carlos Lima']);
  await expect(rows.getByTestId('row-time')).toHaveText(['08:30', '10:00']);
  // Both ended: their time and name greyed.
  for (const row of [rows.nth(0), rows.nth(1)]) {
    expect(await colour(row.getByTestId('row-time'))).toBe(MUTED);
    expect(await colour(row.getByTestId('row-name'))).toBe(MUTED);
  }
  // Greyed: the muted colour, not the one of a row of "Depois".
  const upcoming = page.getByRole('list', { name: 'Depois' }).getByTestId('row-name').first();
  expect(await colour(rows.nth(0).getByTestId('row-name'))).toBe(MUTED);
  expect(await colour(rows.nth(1).getByTestId('row-time'))).toBe(MUTED);
  expect(await colour(upcoming)).not.toBe(MUTED);
  await expect(rows.nth(0).getByTestId('place-line')).toHaveText(
    'Clínica Bela Vista · sem telefone',
  );
  await expect(rows.nth(0).getByTestId('workplace-dot')).toHaveCSS(
    'background-color',
    COLOURS[0] ?? '',
  );
  await expect(rows.nth(1).getByRole('link', { name: 'Ligar para Carlos Lima' })).toHaveAttribute(
    'href',
    'tel:+5511900000001',
  );
  await expect(
    rows.nth(1).getByRole('link', { name: 'Abrir WhatsApp de Carlos Lima' }),
  ).toHaveAttribute('href', 'https://wa.me/5511900000001');

  await fold.getByText('Ocultar').click();
  await expect(list).toHaveCount(0);
  await expect(fold.getByTestId('earlier-toggle')).toHaveText('Ver');

  // Opened again, Hoje shows it folded.
  await fold.getByText('Ver').click();
  await expect(list).toBeVisible();
  await page.getByRole('link', { name: 'Semana', exact: true }).click();
  await expect(page).toHaveURL(/\/semana$/);
  await page.getByRole('link', { name: 'Hoje', exact: true }).click();
  await expect(fold).toHaveAttribute('aria-expanded', 'false');
  await expect(list).toHaveCount(0);
});

test('a free day shows Dia livre, the next appointment and when the agenda was read', async ({
  page,
}) => {
  // A running clock: the time of the read and the time on the clock come apart below.
  await page.clock.install({ time: new Date('2026-12-02T07:30:00-03:00') });
  const who = await dentist(page);
  await seed(page, who, {
    patientName: 'Tiago Nunes',
    localDate: '2026-12-03',
    localStart: '08:00',
  });
  await seed(page, who, {
    patientName: 'Lúcia Freitas',
    localDate: '2026-12-10',
    localStart: '08:00',
  });
  await jumpTo(page, '2026-12-02', '07:42:00');
  await open(page);

  await expect(today(page).getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(today(page).getByText('Nenhuma consulta hoje, em nenhum local.')).toBeVisible();
  await expect(today(page).getByRole('link', { name: 'Agendar consulta' })).toBeVisible();
  await expect(today(page).getByTestId('next-line')).toHaveText(
    'Próxima: amanhã, 08:00 · Tiago Nunes',
  );
  await expect(today(page).getByTestId('next-line').locator('strong')).toHaveText('amanhã, 08:00');
  await expect(today(page).getByText('Agenda atualizada às 07:42')).toBeVisible();
  await expect(card(page)).toHaveCount(0);
  if (!isDesktop()) {
    // The assistant's bar and its "+" replace the floating "Agendar" (Message box, AC 1).
    await expect(bar(page)).toBeVisible();
  }

  // Five minutes on, with no new read, it is still the time of the last one.
  await page.waitForLoadState('networkidle');
  const sent = reads(page);
  await page.clock.fastForward('05:00');
  await page.clock.fastForward(16_000);
  await expect(today(page).getByText('Agenda atualizada às 07:42')).toBeVisible();
  expect(sent()).toEqual([]);
  // A new read gives its own time.
  await hideAndShow(page);
  await expect(today(page).getByText('Agenda atualizada às 07:47')).toBeVisible();
  expect(sent().length).toBeGreaterThan(0);

  // A later day names its date.
  await jumpTo(page, '2026-12-06', '09:05:00');
  await open(page);
  await expect(today(page).getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(today(page).getByTestId('next-line')).toHaveText(
    'Próxima: Qui, 10/12, 08:00 · Lúcia Freitas',
  );
  await expect(today(page).getByText('Agenda atualizada às 09:05')).toBeVisible();
});

test('Dia livre with nothing ahead shows no Próxima line', async ({ page }) => {
  phoneOnly();
  await pinClock(page, '2026-12-02', '07:42');
  const who = await dentist(page, ['Clínica Bela Vista']);
  await open(page);

  await expect(page.getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(page.getByTestId('next-line')).toHaveCount(0);
  await expect(page.getByText('Próxima')).toHaveCount(0);
  await expect(page.getByText('Agenda atualizada às 07:42')).toBeVisible();

  // 41 days ahead is past what Hoje reads.
  await seed(page, who, {
    patientName: 'Tiago Nunes',
    localDate: '2027-01-12',
    localStart: '08:00',
  });
  await open(page);
  await expect(page.getByRole('heading', { name: 'Dia livre' })).toBeVisible();
  await expect(page.getByText('Próxima')).toHaveCount(0);

  // 40 days ahead is the last day it reads.
  await seed(page, who, {
    patientName: 'Lúcia Freitas',
    localDate: '2027-01-11',
    localStart: '09:00',
  });
  await open(page);
  await expect(page.getByTestId('next-line')).toHaveText(
    'Próxima: Seg, 11/01, 09:00 · Lúcia Freitas',
  );
});

test('once every appointment has ended Hoje says so', async ({ page }) => {
  phoneOnly();
  const { who } = await monday(page, '18:00');
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });
  await open(page);

  await expect(card(page)).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
  await expect(page.getByText('Sem mais consultas hoje.')).toBeVisible();
  await expect(page.getByTestId('next-line')).toHaveText('Próxima: amanhã, 09:00 · Paulo Mendes');
  await expect(page.getByText('Agenda atualizada às 18:00')).toBeVisible();
  const fold = page.getByRole('button', { name: /^Mais cedo/ });
  await expect(fold.getByTestId('earlier-line')).toHaveText('Mais cedo: 5 consultas');
  await fold.click();
  await expect(page.getByRole('list', { name: 'Mais cedo' }).getByRole('listitem')).toHaveCount(5);
});

test('a patient name on Hoje opens the appointment', async ({ page }) => {
  const { ids } = await monday(page);
  await open(page);

  await card(page).getByRole('link', { name: 'Carlos Lima' }).click();

  await expect(page).toHaveURL(
    new RegExp(`/consulta/${ids['Carlos Lima'] ?? ''}\\?dia=2026-11-30$`),
  );
  await expect(consulta(page).getByRole('heading', { level: 1 })).toHaveText('Carlos Lima');

  await open(page);
  await today(page).getByRole('link', { name: 'Marcos Pereira', exact: true }).click();

  await expect(page).toHaveURL(
    new RegExp(`/consulta/${ids['Marcos Pereira'] ?? ''}\\?dia=2026-11-30$`),
  );
  await expect(consulta(page).getByRole('heading', { level: 1 })).toHaveText('Marcos Pereira');
});

test('Agendar from the agenda opens the form with Hoje selected', async ({ page }) => {
  await monday(page);
  const selected = async () => {
    await expect(page).toHaveURL(/\/agendar$/);
    await expect(page.getByRole('heading', { name: 'Nova consulta' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Hoje', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('button', { name: 'Amanhã' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  };

  // From Hoje with appointments.
  await open(page);
  await agendar(page).click();
  await selected();

  // From another week: still today.
  await open(page, '/semana?de=2026-12-14');
  await agendar(page).click();
  await selected();

  // From a free day.
  await pinClock(page, '2026-12-02', '07:42');
  await open(page);
  await today(page).getByRole('link', { name: 'Agendar consulta' }).click();
  await selected();
});

test('the clock moves Próxima to Agora and folds an ended one without a request', async ({
  page,
}) => {
  phoneOnly();
  await runClock(page, '09:50:00');
  await monday(page, null);
  await open(page);
  await expect(card(page).getByTestId('card-badge')).toHaveText('Próxima');
  await expect(card(page)).toContainText('Carlos Lima');
  const fold = page.getByRole('button', { name: /^Mais cedo/ });
  await expect(fold.getByTestId('earlier-line')).toHaveText('Mais cedo: 08:30 Ana Souza');
  await page.waitForLoadState('networkidle');
  const sent = reads(page);
  let loads = 0;
  page.on('load', () => loads++);

  // 09:59:45, still before the start.
  await page.clock.pauseAt(new Date(`${MONDAY}T09:59:45-03:00`));
  await expect(card(page).getByTestId('card-badge')).toHaveText('Próxima');

  // 30 seconds later the appointment has started, and "now" was read again within them.
  await page.clock.fastForward(30_000);
  await page.clock.resume();
  await expect(card(page).getByTestId('card-badge')).toHaveText('Agora');
  await expect(card(page)).toContainText('Carlos Lima');

  // Past 11:00: it has ended, and the next one takes the card.
  await page.clock.fastForward('01:00:00');
  await expect(card(page).getByTestId('card-badge')).toHaveText('Próxima');
  await expect(card(page)).toContainText('Juliana Rocha');
  await expect(fold.getByTestId('earlier-line')).toHaveText('Mais cedo: 2 consultas');
  expect(sent()).toEqual([]);
  expect(loads).toBe(0);
});

test('a new day reads the appointments again', async ({ page }) => {
  phoneOnly();
  await runClock(page, '23:50:00');
  const { who } = await monday(page, null);
  await seed(page, who, {
    patientName: 'Paulo Mendes',
    localDate: '2026-12-01',
    localStart: '09:00',
  });
  await open(page);
  await expect(page.getByTestId('title-line')).toHaveText('Segunda, 30 de novembro');
  await page.waitForLoadState('networkidle');
  const sent = reads(page);

  await page.clock.fastForward('10:30');

  await expect(page.getByTestId('title-line')).toHaveText('Terça, 1 de dezembro');
  await expect.poll(sent).toEqual(['from=2026-11-30&to=2027-01-10']);
  await expect(card(page).getByTestId('card-badge')).toHaveText('Próxima');
  await expect(card(page)).toContainText('Paulo Mendes');
});

// S6 - what the day list left behind

test('dia on the start page is ignored and an unknown path shows Hoje', async ({ page }) => {
  phoneOnly();
  await monday(page);
  for (const path of ['/?dia=2026-12-10', '/qualquer/coisa']) {
    await open(page, path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hoje');
    await expect(page.getByTestId('title-line')).toHaveText('Segunda, 30 de novembro');
    await expect(card(page)).toContainText('Carlos Lima');
    await expect(page.getByText(/Dia anterior|Próximo dia/)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Dia anterior|Próximo dia/ })).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Consultas do dia' })).toHaveCount(0);
  }
});

// FRY-85: the card's and the rows' links keep their colour under the pointer, as agenda.css's
// :hover rules did; the round contact buttons turn índigo, as the page's `a:hover` made them.
test('the names and contact buttons of Hoje keep their hover colours (FRY-85 criterion 5)', async ({
  page,
}) => {
  phoneOnly();
  await monday(page);
  await open(page);
  const textColour = async (link: ReturnType<typeof page.getByRole>) => {
    await link.hover();
    return link.evaluate((element) => ({
      colour: getComputedStyle(element).color,
      line: getComputedStyle(element).textDecorationLine,
    }));
  };

  expect(
    await textColour(card(page).getByRole('link', { name: 'Carlos Lima', exact: true })),
  ).toEqual({
    colour: 'rgb(255, 255, 255)',
    line: 'none',
  });
  const later = page.getByRole('list', { name: 'Depois' });
  expect(await textColour(later.getByRole('link', { name: 'Juliana Rocha', exact: true }))).toEqual(
    {
      colour: 'rgb(42, 30, 92)',
      line: 'none',
    },
  );
  const call = later.getByRole('link', { name: 'Ligar para Juliana Rocha' });
  await call.hover();
  expect(await call.evaluate((element) => getComputedStyle(element).color)).toBe('rgb(42, 30, 92)');
  await page.mouse.move(0, 0);
  expect(await call.evaluate((element) => getComputedStyle(element).color)).toBe(
    'rgb(75, 54, 184)',
  );
});
