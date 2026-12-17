// Takes the `<capture>.running.png` pictures of Move and cancel against the built app, so a retake
// after review uses the same data, clock and window. Not a test: the e2e specs prove behaviour.
// Usage: E2E_DATABASE=<db> node scripts/e2e-server.mjs <port> &   then
//        node .specs/features/move-and-cancel/pictures.mjs <port> [name ...]
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { chromium } from '@playwright/test';

const port = process.argv[2] ?? '3101';
const only = process.argv.slice(3);
const base = `http://localhost:${port}`;
const out = join(dirname(fileURLToPath(import.meta.url)), 'captures');
const MONDAY = '2026-11-30';
const THURSDAY = '2026-12-03';
const FRIDAY = '2026-12-04';
const MOVE = 'Remarcar a Juliana de quinta para sexta, mesmo horário';
const TERESA = 'Oi, aqui é a Teresa. Vou precisar desmarcar a de amanhã, desculpa';
const CANCEL = 'Oi, aqui é a Juliana. Vou precisar desmarcar a de quinta, desculpa';

function ownerUrl() {
  const url = new URL(
    process.env.TEST_ADMIN_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres',
  );
  url.pathname = `/${process.env.E2E_DATABASE ?? 'fairy_e2e'}`;
  url.searchParams.set('sslmode', 'disable');
  return url.toString();
}

const browser = await chromium.launch({ args: ['--lang=pt-BR'], env: { LANG: 'pt_BR.UTF-8' } });
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const desk = { viewport: { width: 1440, height: 900 } };
const contexts = {};
for (const [name, size] of [
  ['phone', phone],
  ['desk', desk],
]) {
  contexts[name] = await browser.newContext({
    ...size,
    deviceScaleFactor: 2,
    locale: 'pt-BR',
    timezoneId: 'Asia/Tokyo',
    baseURL: base,
    extraHTTPHeaders: { 'CF-Connecting-IP': `10.9.9.${name === 'phone' ? 1 : 2}` },
  });
  await contexts[name].grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
}

async function page(context) {
  const tab = await context.newPage();
  await tab.clock.setFixedTime(new Date(`${MONDAY}T10:20:00-03:00`));
  return tab;
}

/** One dentist per context, signed in, with the captures' week booked. */
async function dentist(context) {
  const id = randomUUID().slice(0, 8);
  const identity = { sub: `sub-${id}`, email: `dra.retrato.${id}@gmail.com` };
  const client = new pg.Client({ connectionString: ownerUrl() });
  await client.connect();
  await client.query('insert into invitations (id, email) values ($1, $2)', [
    randomUUID(),
    identity.email,
  ]);
  await client.end();
  const tab = await page(context);
  await tab.goto('/');
  await tab.getByRole('link', { name: 'Entrar com Google' }).click();
  await tab.waitForURL(/\/google\/authorize/);
  await tab.locator('input[name="username"]').fill(identity.sub);
  await tab
    .locator('textarea[name="claims"]')
    .fill(JSON.stringify({ email: identity.email, email_verified: true }));
  await tab.getByRole('button', { name: 'Sign-in' }).click();
  await tab.getByLabel('Nome do local').fill('Clínica Bela Vista');
  await tab.getByRole('button', { name: 'Continuar' }).click();
  await tab.getByRole('navigation', { name: 'Visão' }).waitFor();
  for (const name of ['Odonto Centro', 'Consultório Jardins']) {
    await tab.request.post('/workplaces', { data: { name } });
  }
  const workplaces = (await (await tab.request.get('/workplaces')).json()).workplaces.map(
    (w) => w.id,
  );
  const rows = [
    ['Ana Souza', MONDAY, '08:30', 0, null],
    ['Carlos Lima', MONDAY, '10:00', 0, '11900000001'],
    ['Juliana Rocha', MONDAY, '11:30', 1, '11900000002'],
    ['Marcos Pereira', MONDAY, '14:00', 2, '11900000003'],
    ['Beatriz Alves', MONDAY, '15:30', 2, null],
    ['Paulo Mendes', '2026-12-01', '09:00', 1, null],
    ['Renata Costa', '2026-12-01', '16:00', 1, null],
    ['Tiago Nunes', THURSDAY, '08:00', 0, null],
    ['Lúcia Freitas', THURSDAY, '10:30', 2, null],
    ['Rafael Gomes', '2026-12-04', '09:00', 0, null],
    ['Sônia Prado', '2026-12-04', '11:00', 0, null],
    ['Igor Matos', '2026-12-04', '14:30', 1, null],
    ['Clara Ribeiro', '2026-12-05', '09:00', 2, null],
    ['Helena Duarte', '2026-12-06', '10:00', 2, null],
    ['Rafael Gomes', MONDAY, '16:30', 0, null],
  ];
  const julianas = {};
  for (const [patientName, localStart, place, patientPhone] of [
    ['Juliana Rocha', '11:30', 1, '11900000002'],
    ['Juliana Moraes', '16:00', 0, '11900000004'],
  ]) {
    const response = await tab.request.post('/appointments', {
      data: {
        submissionId: randomUUID(),
        patientName,
        patientPhone,
        workplaceId: workplaces[place],
        localDate: THURSDAY,
        localStart,
        durationMinutes: 60,
        overlapConfirmed: true,
      },
    });
    julianas[patientName] = {
      id: (await response.json()).appointment.id,
      patientName,
      localDate: THURSDAY,
      localStart,
      workplaceId: workplaces[place],
    };
  }
  let cancelled;
  for (const [patientName, localDate, localStart, place, patientPhone] of rows) {
    const response = await tab.request.post('/appointments', {
      data: {
        submissionId: randomUUID(),
        patientName,
        patientPhone,
        workplaceId: workplaces[place],
        localDate,
        localStart,
        durationMinutes: 60,
        overlapConfirmed: true,
      },
    });
    cancelled = (await response.json()).appointment.id;
  }
  // "Cancelados (1)": Rafael Gomes at 16:30 today, as the captures draw.
  await tab.request.patch(`/appointments/${cancelled}`, {
    data: { status: 'cancelled', overlapConfirmed: false },
  });
  await tab.close();
  return { workplaces, julianas };
}

/** Answers the turn endpoint in order; `held` waits forever, as a turn still reading. */
async function stub(tab, ...answers) {
  await tab.route('**/assistant/turns', async (route) => {
    const body = route.request().postDataJSON();
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    if (answer === 'held') {
      return;
    }
    if (typeof answer === 'number') {
      await route.fulfill({ status: answer, json: { type: 'stub', status: answer } });
      return;
    }
    const said =
      'text' in body.message
        ? { role: 'dentist', text: body.message.text }
        : { role: 'dentist', choice: body.message.choice };
    const transcript = [...body.transcript, said];
    let outcome = answer;
    if (answer.type === 'question') {
      transcript.push({
        role: 'assistant',
        question: { field: answer.field, choices: answer.choices },
      });
    }

    await route.fulfill({ status: 200, json: { transcript, outcome } });
  });
}

const desktop = (context) => context === contexts.desk;

async function hoje(tab, path = '/') {
  await tab.goto(path);
  await tab.getByRole('navigation', { name: 'Visão' }).first().waitFor();
  await tab.getByText('Carlos Lima').first().waitFor();
}

async function send(tab, context, text, pasted = false) {
  await hoje(tab);
  const box = desktop(context)
    ? tab.getByLabel('Pedido ao assistente')
    : tab.getByLabel('O que você quer agendar, mudar ou cancelar?');
  if (!desktop(context)) {
    await tab.getByRole('button', { name: /Peça ao assistente/ }).click();
  }
  if (pasted) {
    await tab.evaluate((value) => navigator.clipboard.writeText(value), text);
    await box.focus();
    await tab.keyboard.press('ControlOrMeta+V');
  } else {
    await box.fill(text);
  }
  await tab.getByRole('button', { name: 'Enviar', exact: true }).click();
}

async function shot(tab, name) {
  await tab.waitForTimeout(400);
  await tab.screenshot({ path: join(out, `${name}.running.png`), animations: 'disabled' });
  console.log(`saved ${name}.running.png`);
}

const who = { phone: await dentist(contexts.phone), desk: await dentist(contexts.desk) };
const of = (context) => who[desktop(context) ? 'desk' : 'phone'].julianas;
const cards = (context) => {
  const { 'Juliana Rocha': rocha, 'Juliana Moraes': moraes } = of(context);
  return {
    type: 'question',
    field: 'appointmentId',
    choices: [rocha.id, moraes.id],
    appointments: [rocha, moraes],
  };
};
const none = { type: 'question', field: 'appointmentId', choices: [] };
const move = (context) => {
  const rocha = of(context)['Juliana Rocha'];
  return {
    type: 'proposal',
    proposal: {
      kind: 'move',
      appointmentId: rocha.id,
      fromDate: THURSDAY,
      patientName: 'Juliana Rocha',
      patientPhone: '11900000002',
      workplaceId: rocha.workplaceId,
      localDate: FRIDAY,
      localStart: '11:30',
      durationMinutes: 60,
    },
  };
};
const cancel = (context) => ({
  type: 'proposal',
  proposal: { kind: 'cancel', appointmentId: of(context)['Juliana Rocha'].id, localDate: THURSDAY },
});

const states = {};
for (const [context, prefix] of [
  [contexts.phone, ['10-varias', '11-nenhuma', '12-editar', '13-cancelar']],
  [contexts.desk, ['28-desktop-varias', '29-desktop-nenhuma', '30-desktop-editar', '31-desktop-cancelar']],
]) {
  states[prefix[0]] = [
    context,
    async (tab) => {
      await stub(tab, cards(context));
      await send(tab, context, MOVE);
      await tab.locator('.thread__card').first().waitFor();
    },
  ];
  states[prefix[1]] = [
    context,
    async (tab) => {
      await stub(tab, none);
      await send(tab, context, TERESA, true);
      await tab.getByRole('button', { name: 'Procurar na agenda' }).waitFor();
    },
  ];
  states[prefix[2]] = [
    context,
    async (tab) => {
      await stub(tab, move(context));
      await send(tab, context, MOVE);
      await tab.getByRole('heading', { name: 'Editar consulta' }).waitFor();
      await tab.locator('.assisted').waitFor();
      await tab.getByLabel('Paciente').blur();
    },
  ];
  states[prefix[3]] = [
    context,
    async (tab) => {
      await stub(tab, cancel(context));
      await send(tab, context, CANCEL);
      await tab.locator('.cancel-card').waitFor();
    },
  ];
}

for (const [name, [context, reach]] of Object.entries(states)) {
  if (only.length > 0 && !only.includes(name)) {
    continue;
  }
  const tab = await page(context);
  await reach(tab, context);
  await shot(tab, name);
  await tab.close();
}
await browser.close();
