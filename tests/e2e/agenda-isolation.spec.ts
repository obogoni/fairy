import {
  MONDAY,
  monday,
  open,
  inWeek,
  consulta,
  card,
  failure,
  reads,
  hideAndShow,
} from './agenda-support.js';
import {
  agendaShown,
  asOwner,
  dentist,
  expect,
  isDesktop,
  newContext,
  phoneOnly,
  pinClock,
  seed,
  test,
} from './support.js';

// S8 - isolation and privacy

test("another tenant's appointments never show in the agenda", async ({ page, browser }) => {
  phoneOnly();
  await pinClock(page, MONDAY, '09:00');
  const mine = await dentist(page, ['Clínica Bela Vista']);
  await seed(page, mine, { patientName: 'Ana Souza', localDate: MONDAY, localStart: '10:00' });
  const other = await newContext(browser);
  const otherPage = await other.newPage();
  const theirs = await dentist(otherPage, ['Odonto Centro']);
  const theirId = await seed(otherPage, theirs, {
    patientName: 'Bruno Outro',
    localDate: MONDAY,
    localStart: '10:00',
  });
  await other.close();

  await open(page);
  await expect(card(page)).toHaveCount(1);
  await expect(card(page)).toContainText('Ana Souza');
  await expect(page.getByText('Bruno Outro')).toHaveCount(0);
  await expect(page.getByText('Odonto Centro')).toHaveCount(0);

  await open(page, '/semana');
  await expect(page.getByTestId('week-row')).toHaveText([/Ana Souza/]);
  await expect(page.getByText('Bruno Outro')).toHaveCount(0);

  await page.goto(`/consulta/${theirId}?dia=${MONDAY}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Consulta não encontrada.');
  await expect(page.getByText('Bruno Outro')).toHaveCount(0);
});

test("no patient data reaches a Fairy address or the browser's storage", async ({ page }) => {
  const { ids } = await monday(page);
  const secrets = [
    'Ana',
    'Souza',
    'Carlos',
    'Lima',
    'Juliana',
    'Rocha',
    'Marcos',
    'Pereira',
    'Beatriz',
    'Alves',
    '11900000001',
    '11900000002',
    '11900000003',
  ];
  const phones = ['11900000001', '11900000002', '11900000003'];
  const addresses: string[] = [];
  page.on('request', (request) => addresses.push(request.url()));
  page.on('framenavigated', (frame) => addresses.push(frame.url()));

  /** Every attribute value on the page that carries a patient's phone. */
  const phoneAttributes = () =>
    page.evaluate((digits) => {
      const found: string[] = [];
      for (const element of document.querySelectorAll('*')) {
        for (const attribute of element.attributes) {
          if (digits.some((phone) => attribute.value.includes(phone))) {
            found.push(`${attribute.name}=${attribute.value}`);
          }
        }
      }
      return found;
    }, phones);
  const check = async () => {
    await page.waitForLoadState('networkidle');
    for (const attribute of await phoneAttributes()) {
      expect(attribute).toMatch(/^href=(tel:\+55|https:\/\/wa\.me\/55)1190000000\d$/);
    }
    const stored = await page.evaluate(() =>
      JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]),
    );
    for (const secret of secrets) {
      expect(stored).not.toContain(secret);
    }
  };

  await open(page);
  await expect(card(page)).toContainText('Carlos Lima');
  await check();
  if (isDesktop()) {
    await expect(inWeek(page, 'Juliana Rocha')).toBeVisible();
  } else {
    await page.getByRole('button', { name: /^Mais cedo/ }).click();
    await check();
    await page.getByRole('link', { name: 'Semana', exact: true }).click();
  }
  await inWeek(page, 'Juliana Rocha').click();
  await expect(consulta(page).getByText('(11) 90000-0002')).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/consulta/${ids['Juliana Rocha'] ?? ''}\\?dia=`));
  await check();
  await page.goto('/semana?de=2026-12-07');
  await agendaShown(page);
  await check();

  // The addresses asked of Fairy name ids and dates only.
  const origin = new URL(page.url()).origin;
  const own = addresses.filter((address) => address.startsWith(origin)).map(decodeURIComponent);
  expect(own.length).toBeGreaterThan(5);
  for (const address of own) {
    for (const secret of secrets) {
      expect(address).not.toContain(secret);
    }
  }
  // And nothing was asked of anyone else.
  expect(
    addresses.filter((address) => /^https?:/.test(address) && !address.startsWith(origin)),
  ).toEqual([]);
});

test('each view reads the range the plan gives it', async ({ page }) => {
  const { ids } = await monday(page);
  await page.waitForLoadState('networkidle');
  const sent = reads(page);
  const hoje = 'from=2026-11-29&to=2027-01-09';
  /** The ranges read since the last call, each once, sorted. */
  let seen = 0;
  const since = async () => {
    await page.waitForLoadState('networkidle');
    const ranges = [...new Set(sent().slice(seen))].sort();
    seen = sent().length;
    return ranges;
  };

  await open(page);
  expect(await since()).toEqual(
    isDesktop() ? [hoje, 'from=2026-11-30&to=2026-12-06'].sort() : [hoje],
  );

  await open(page, '/semana?de=2026-12-10');
  expect(await since()).toEqual(
    isDesktop()
      ? [hoje, 'from=2026-12-07&to=2026-12-13'].sort()
      : ['from=2026-12-07&to=2026-12-13'],
  );

  await page.goto(`/consulta/${ids['Juliana Rocha'] ?? ''}?dia=2026-11-30`);
  await expect(consulta(page).getByRole('heading', { level: 1 })).toHaveText('Juliana Rocha');
  expect(await since()).toEqual(
    isDesktop()
      ? [hoje, 'from=2026-11-30&to=2026-12-06'].sort()
      : ['from=2026-11-30&to=2026-11-30'],
  );
});

test('a session that ended while the agenda refreshes shows Entrar', async ({ page }) => {
  phoneOnly();
  const { who } = await monday(page);
  await open(page);
  await expect(card(page)).toContainText('Carlos Lima');
  await page.waitForLoadState('networkidle');
  await asOwner((client) =>
    client.query('delete from sessions where tenant_id = $1', [who.tenantId]),
  );

  await hideAndShow(page);

  await expect(page.getByRole('link', { name: 'Entrar com Google' })).toBeVisible();
  await expect(failure(page)).toHaveCount(0);
  await expect(page.getByText('Dia livre')).toHaveCount(0);
  await expect(page.getByText('Carlos Lima')).toHaveCount(0);
});
