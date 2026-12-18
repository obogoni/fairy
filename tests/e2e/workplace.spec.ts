import type { Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import {
  agendaShown,
  agendar,
  asOwner,
  expect,
  invite,
  nameFirstWorkplace,
  newIdentity,
  signIn,
  test,
  type Identity,
} from './support.js';

/** An invited dentist signed in for the first time: they land on Primeiro uso. */
async function newDentist(page: Page): Promise<Identity> {
  const identity = newIdentity();
  await invite(identity.email);
  await signIn(page, identity);
  await expect(page).toHaveURL(/\/primeiro-uso$/);
  return identity;
}

/** A dentist with workplaces, on Ajustes. */
async function onAjustes(page: Page, names: string[]): Promise<Identity> {
  const identity = await newDentist(page);
  const [first, ...rest] = names;
  await nameFirstWorkplace(page, first ?? 'Clínica Bela Vista');
  await page.getByRole('link', { name: 'Ajustes' }).click();
  await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  for (const name of rest) {
    await addWorkplace(page, name);
  }
  return identity;
}

async function addWorkplace(page: Page, name: string): Promise<void> {
  const before = await page.locator('.locais__item').count();
  await page.getByLabel('Nome do novo local').fill(name);
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.locator('.locais__item')).toHaveCount(before + 1);
}

async function storedWorkplaces(identity: Identity): Promise<string[]> {
  return asOwner(async (client) => {
    const result = await client.query<{ name: string }>(
      `select w.name from workplaces w join tenants t on t.id = w.tenant_id
       where t.google_subject = $1 order by w.created_at, w.id`,
      [identity.sub],
    );
    return result.rows.map((row) => row.name);
  });
}

function countPosts(page: Page, path: string): () => number {
  let count = 0;
  page.on('request', (request) => {
    if (request.method() !== 'GET' && new URL(request.url()).pathname === path) {
      count++;
    }
  });
  return () => count;
}

const problem = (status: number, type: string) => ({
  status,
  contentType: 'application/problem+json',
  body: JSON.stringify({ type, title: type, status }),
});

test('with no workplace every signed-in path shows Primeiro uso', async ({ page }) => {
  await newDentist(page);

  await expect(page.getByRole('heading', { name: 'Onde você atende?' })).toBeVisible();
  await expect(
    page.getByText('Dê um nome ao seu primeiro local. Só isso e sua semana já abre.'),
  ).toBeVisible();
  const field = page.getByLabel('Nome do local');
  await expect(field).toHaveValue('');
  await expect(field).toBeFocused();
  await expect(page.getByText('Outros locais você adiciona depois, em Ajustes.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible();

  for (const path of ['/', '/ajustes']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/primeiro-uso$/);
    await expect(page.getByRole('heading', { name: 'Onde você atende?' })).toBeVisible();
  }
});

test('Continuar saves the first workplace and opens the week', async ({ page }) => {
  const identity = await newDentist(page);

  await page.getByLabel('Nome do local').fill('Clínica Bela Vista');
  await page.getByRole('button', { name: 'Continuar' }).click();

  // The agenda, on a free day, with "+ Agendar" and "Cancelados" (Appointment changes).
  await expect(page).toHaveURL(/\/$/);
  await agendaShown(page);
  await expect(page.getByText('Dia livre').filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Siso, ir para a agenda' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ajustes' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cancelados' })).toBeVisible();
  await expect(agendar(page)).toBeVisible();
  expect(await storedWorkplaces(identity)).toEqual(['Clínica Bela Vista']);
});

test('with a workplace Primeiro uso redirects to the week', async ({ page }) => {
  await newDentist(page);
  await nameFirstWorkplace(page, 'Odonto Centro');

  await page.goto('/primeiro-uso');

  await expect(page).toHaveURL(/\/$/);
  await agendaShown(page);
});

test('Continuar with a blank name sends nothing', async ({ page }) => {
  await newDentist(page);
  const posts = countPosts(page, '/workplaces');

  for (const blank of ['', '    ']) {
    await page.getByLabel('Nome do local').fill(blank);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByText('Dê um nome ao local.')).toBeVisible();
  }

  await expect(page).toHaveURL(/\/primeiro-uso$/);
  expect(posts()).toBe(0);
});

test('a resent first workplace answered 409 still opens the week', async ({ page }) => {
  const identity = await newDentist(page);
  // The first send was saved but its answer never came back: the row exists when this send lands.
  await page.route('**/workplaces', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue();
      return;
    }
    await asOwner((client) =>
      client.query(
        `insert into workplaces (id, tenant_id, name)
         select $1, id, 'Clínica Bela Vista' from tenants where google_subject = $2`,
        [randomUUID(), identity.sub],
      ),
    );
    const response = await route.fetch();
    expect(response.status()).toBe(409);
    await route.fulfill({ response });
  });

  await page.getByLabel('Nome do local').fill('Clínica Bela Vista');
  await page.getByRole('button', { name: 'Continuar' }).click();

  await expect(page).toHaveURL(/\/$/);
  await agendaShown(page);
  expect(await storedWorkplaces(identity)).toEqual(['Clínica Bela Vista']);
});

test('a failed first save keeps the name and says so', async ({ page }) => {
  const identity = await newDentist(page);

  for (const failure of ['503', 'abort'] as const) {
    await page.route('**/workplaces', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
      } else if (failure === 'abort') {
        await route.abort('connectionreset');
      } else {
        await route.fulfill(problem(503, 'service_unavailable'));
      }
    });
    await page.getByLabel('Nome do local').fill('Odonto Centro');
    await page.getByRole('button', { name: 'Continuar' }).click();

    await expect(page.getByText('Não foi possível salvar. Tente de novo.')).toBeVisible();
    await expect(page).toHaveURL(/\/primeiro-uso$/);
    await expect(page.getByLabel('Nome do local')).toHaveValue('Odonto Centro');
    await page.unrouteAll();
  }
  expect(await storedWorkplaces(identity)).toEqual([]);
});

test('a double tap on Continuar sends once', async ({ page }) => {
  const identity = await newDentist(page);
  const posts = countPosts(page, '/workplaces');
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/workplaces', async (route) => {
    if (route.request().method() === 'POST') {
      await held;
    }
    await route.continue();
  });

  await page.getByLabel('Nome do local').fill('Clínica Bela Vista');
  const button = page.getByRole('button', { name: 'Continuar' });
  await button.dblclick();
  await expect(button).toBeDisabled();
  release();

  await agendaShown(page);
  expect(posts()).toBe(1);
  expect(await storedWorkplaces(identity)).toEqual(['Clínica Bela Vista']);
});

test('a button and the field look as before under the pointer, in focus and disabled (FRY-86 criterion 10)', async ({
  page,
}) => {
  const INDIGO = 'rgb(42, 30, 92)';
  const LILAC = 'rgb(124, 92, 255)';
  const WHITE = 'rgb(255, 255, 255)';
  const look = (locator: ReturnType<Page['getByRole']>) =>
    locator.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        color: style.color,
        border: style.borderTopColor,
        outline: style.outlineStyle,
        opacity: style.opacity,
        cursor: style.cursor,
      };
    });

  await page.goto('/entrar');
  const google = page.getByRole('link', { name: 'Entrar com Google' });
  await google.hover();
  expect((await look(google)).color).toBe(INDIGO);

  await newDentist(page);
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/workplaces', async (route) => {
    if (route.request().method() === 'POST') {
      await held;
    }
    await route.continue();
  });

  const field = page.getByLabel('Nome do local');
  await field.focus();
  expect(await look(field)).toMatchObject({ border: LILAC, outline: 'none' });

  const button = page.getByRole('button', { name: 'Continuar' });
  await button.hover();
  expect(await look(button)).toMatchObject({ color: WHITE, opacity: '1', cursor: 'pointer' });

  await field.fill('Clínica Bela Vista');
  await button.click();
  await expect(button).toBeDisabled();
  expect(await look(button)).toMatchObject({ opacity: '0.6', cursor: 'default' });
  release();
  await agendaShown(page);
});

test('Ajustes shows Locais with Arquivar, Agenda and Conta', async ({ page }) => {
  await onAjustes(page, ['Clínica Bela Vista', 'Odonto Centro', 'Consultório Jardins']);

  await expect(page.getByRole('link', { name: 'Agenda', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Locais' })).toBeVisible();
  await expect(page.locator('.locais__name')).toHaveText([
    'Clínica Bela Vista',
    'Odonto Centro',
    'Consultório Jardins',
  ]);
  // "Arquivar" on each row (capture 18).
  await expect(page.locator('.locais__item')).toHaveText([
    'Clínica Bela VistaArquivar',
    'Odonto CentroArquivar',
    'Consultório JardinsArquivar',
  ]);
  for (const name of ['Clínica Bela Vista', 'Odonto Centro', 'Consultório Jardins']) {
    await expect(page.getByRole('button', { name: `Arquivar ${name}` })).toBeVisible();
  }
  await expect(page.getByLabel('Nome do novo local')).toHaveAttribute(
    'placeholder',
    'Nome do novo local',
  );
  await expect(page.getByRole('button', { name: 'Adicionar' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible();
  await expect(page.getByLabel('Duração padrão')).toBeVisible();
  await expect(page.getByText('Vale para as próximas consultas.')).toBeVisible();
  await expect(page.getByLabel('Fuso horário')).toBeVisible();
  await expect(
    page.getByText('Só muda o que é "hoje" e "agora". Horários marcados não mudam.'),
  ).toBeVisible();
  // css-lint 10: both labels use the field label rule, at 15 px and 700 (captures 18 and 36).
  for (const name of ['Duração padrão', 'Fuso horário']) {
    const label = page.locator('label', { hasText: name });
    await expect(label).toHaveAttribute('class', 'field__label');
    await expect(label).toHaveCSS('font-size', '15px');
    await expect(label).toHaveCSS('font-weight', '700');
  }
  await expect(page.getByRole('heading', { name: 'Conta' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sair de todos os aparelhos' })).toBeVisible();
  // "Cancelados" and "+ Agendar" in the desktop header (capture 36); the phone has no header.
  const agendar = page.getByRole('link', { name: 'Agendar', exact: true });
  const cancelados = page.getByRole('link', { name: 'Cancelados' });
  if (test.info().project.name === 'desktop') {
    await expect(cancelados).toBeVisible();
    await expect(agendar).toBeVisible();
  } else {
    await expect(cancelados).toBeHidden();
    await expect(agendar).toBeHidden();
  }
});

test('Agenda on Ajustes opens the week', async ({ page }) => {
  await onAjustes(page, ['Clínica Bela Vista']);

  await page.getByRole('link', { name: 'Agenda', exact: true }).click();

  await expect(page).toHaveURL(/\/$/);
  await agendaShown(page);
});

test('Locais lists workplaces in creation order with their colours', async ({ page }) => {
  const names = ['Primeiro', 'Segundo', 'Terceiro', 'Quarto', 'Quinto', 'Sexto'];
  await onAjustes(page, names);

  await page.reload();
  await expect(page.locator('.locais__name')).toHaveText(names);
  const colours = [
    'rgb(124, 92, 255)',
    'rgb(201, 138, 0)',
    'rgb(19, 138, 130)',
    'rgb(194, 65, 122)',
    'rgb(47, 111, 214)',
    'rgb(124, 92, 255)',
  ];
  const dots = page.getByTestId('workplace-dot');
  for (const [index, colour] of colours.entries()) {
    await expect(dots.nth(index)).toHaveCSS('background-color', colour);
  }
});

test('Adicionar and Enter add a workplace last', async ({ page }) => {
  const identity = await onAjustes(page, ['Clínica Bela Vista']);
  const field = page.getByLabel('Nome do novo local');

  await field.fill('Odonto Centro');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.locator('.locais__name')).toHaveText(['Clínica Bela Vista', 'Odonto Centro']);
  await expect(field).toHaveValue('');

  await field.fill('Consultório Jardins');
  await field.press('Enter');
  await expect(page.locator('.locais__name')).toHaveText([
    'Clínica Bela Vista',
    'Odonto Centro',
    'Consultório Jardins',
  ]);
  await expect(field).toHaveValue('');
  await expect(page.getByTestId('workplace-dot').nth(2)).toHaveCSS(
    'background-color',
    'rgb(19, 138, 130)',
  );
  expect(await storedWorkplaces(identity)).toEqual([
    'Clínica Bela Vista',
    'Odonto Centro',
    'Consultório Jardins',
  ]);
});

test('Adicionar with a taken name says so', async ({ page }) => {
  const identity = await onAjustes(page, ['Clínica Bela Vista', 'Odonto Centro']);
  const field = page.getByLabel('Nome do novo local');

  await field.fill(' odonto  CENTRO ');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  await expect(page.getByText('Já existe um local com esse nome.')).toBeVisible();
  await expect(field).toHaveValue(' odonto  CENTRO ');
  await expect(page.locator('.locais__name')).toHaveText(['Clínica Bela Vista', 'Odonto Centro']);
  expect(await storedWorkplaces(identity)).toEqual(['Clínica Bela Vista', 'Odonto Centro']);
});

test('Adicionar blank sends nothing and a failed add says so', async ({ page }) => {
  await onAjustes(page, ['Clínica Bela Vista']);
  const posts = countPosts(page, '/workplaces');
  const field = page.getByLabel('Nome do novo local');

  await field.fill('   ');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.locator('.locais__item')).toHaveCount(1);
  expect(posts()).toBe(0);

  for (const failure of ['503', 'abort'] as const) {
    await page.route('**/workplaces', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
      } else if (failure === 'abort') {
        await route.abort('connectionreset');
      } else {
        await route.fulfill(problem(503, 'service_unavailable'));
      }
    });
    await field.fill('Odonto Centro');
    await page.getByRole('button', { name: 'Adicionar' }).click();
    await expect(page.getByText('Não foi possível salvar. Tente de novo.')).toBeVisible();
    await expect(field).toHaveValue('Odonto Centro');
    await expect(page.locator('.locais__item')).toHaveCount(1);
    await page.unrouteAll();
  }
});

test('Ajustes says when it is loading and when it could not load', async ({ page }) => {
  await onAjustes(page, ['Clínica Bela Vista']);
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/settings', async (route) => {
    await held;
    await route.fulfill(problem(503, 'service_unavailable'));
  });

  await page.reload();
  await expect(page.getByText('Carregando…')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Locais' })).toHaveCount(0);
  release();

  await expect(page.getByText('Não foi possível carregar.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Locais' })).toHaveCount(0);
  await page.unrouteAll();
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByRole('heading', { name: 'Locais' })).toBeVisible();
  await expect(page.locator('.locais__name')).toHaveText(['Clínica Bela Vista']);

  // A failed workplaces load is never an empty Locais either.
  await page.route('**/workplaces', (route) => route.fulfill(problem(503, 'service_unavailable')));
  await page.reload();
  await expect(page.getByText('Não foi possível carregar.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Locais' })).toHaveCount(0);
});

test('Agenda settings offer the four lengths and zones with the defaults', async ({ page }) => {
  await onAjustes(page, ['Clínica Bela Vista']);

  const duration = page.getByLabel('Duração padrão');
  await expect(duration.locator('option')).toHaveText(['30 min', '45 min', '60 min', '90 min']);
  await expect(duration.locator('option:checked')).toHaveText('60 min');
  const zone = page.getByLabel('Fuso horário');
  await expect(zone.locator('option')).toHaveText([
    'Brasília (GMT-3)',
    'Manaus (GMT-4)',
    'Rio Branco (GMT-5)',
    'Fernando de Noronha (GMT-2)',
  ]);
  await expect(zone.locator('option:checked')).toHaveText('Brasília (GMT-3)');
});

test('picking a setting saves it at once', async ({ page }) => {
  await onAjustes(page, ['Clínica Bela Vista']);
  const bodies: unknown[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PATCH' && new URL(request.url()).pathname === '/settings') {
      bodies.push(request.postDataJSON());
    }
  });

  let saved = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok());
  await page.getByLabel('Duração padrão').selectOption({ label: '45 min' });
  await saved;
  saved = page.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok());
  await page.getByLabel('Fuso horário').selectOption({ label: 'Fernando de Noronha (GMT-2)' });
  await saved;

  expect(bodies).toEqual([{ defaultDurationMinutes: 45 }, { timeZone: 'America/Noronha' }]);
  await expect(page.getByRole('button', { name: /salvar/i })).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('Duração padrão').locator('option:checked')).toHaveText('45 min');
  await expect(page.getByLabel('Fuso horário').locator('option:checked')).toHaveText(
    'Fernando de Noronha (GMT-2)',
  );
});

test('a failed setting goes back and says so', async ({ page }) => {
  await onAjustes(page, ['Clínica Bela Vista']);
  await page.route('**/settings', async (route) => {
    if (route.request().method() === 'PATCH') {
      await route.fulfill(problem(503, 'service_unavailable'));
    } else {
      await route.continue();
    }
  });

  const durationField = page.locator('.field', { has: page.getByLabel('Duração padrão') });
  const zoneField = page.locator('.field', { has: page.getByLabel('Fuso horário') });
  const failed = 'Não foi possível salvar. Tente de novo.';

  await page.getByLabel('Duração padrão').selectOption({ label: '90 min' });

  await expect(durationField.getByRole('alert')).toHaveText(failed);
  await expect(zoneField.getByRole('alert')).toHaveCount(0);
  await expect(page.getByLabel('Duração padrão').locator('option:checked')).toHaveText('60 min');

  await page.getByLabel('Fuso horário').selectOption({ label: 'Manaus (GMT-4)' });
  await expect(zoneField.getByRole('alert')).toHaveText(failed);
  await expect(durationField.getByRole('alert')).toHaveCount(0);
  await expect(page.getByLabel('Fuso horário').locator('option:checked')).toHaveText(
    'Brasília (GMT-3)',
  );
});
