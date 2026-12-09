// Takes the `<capture>.running.png` pictures of the message box against the built app, so a retake
// after review uses the same data, clock and window. Not a test: the e2e specs prove behaviour.
// Usage: E2E_DATABASE=<db> node scripts/e2e-server.mjs <port> &   then
//        node .specs/features/message-box/pictures.mjs <port> [name ...]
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
const WRITTEN = 'Marcar Pedro Martins quinta às 15h';
const PASTED = 'Oi doutora! Consegue me encaixar na quinta à tarde? Umas 15h. É a revisão do aparelho';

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
  return { workplaces };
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
    if (answer.type === 'proposal') {
      outcome = { type: 'proposal', proposal: { kind: 'book', ...answer.proposal } };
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
const pedro = (context) => ({
  patientName: 'Pedro Martins',
  patientPhone: null,
  workplaceId: who[desktop(context) ? 'desk' : 'phone'].workplaces[1],
  localDate: THURSDAY,
  localStart: '15:00',
  durationMinutes: 60,
});
const places = (context) => ({
  type: 'question',
  field: 'workplaceId',
  choices: who[desktop(context) ? 'desk' : 'phone'].workplaces,
});

const states = {
  '01-hoje': [contexts.phone, async (tab) => hoje(tab)],
  '02-semana': [contexts.phone, async (tab) => hoje(tab, '/semana')],
  '03-aberto': [
    contexts.phone,
    async (tab) => {
      await hoje(tab);
      await tab.getByRole('button', { name: /Peça ao assistente/ }).click();
    },
  ],
  '04-colando': [
    contexts.phone,
    async (tab) => {
      await hoje(tab);
      await tab.evaluate((value) => navigator.clipboard.writeText(value), PASTED);
      await tab.getByRole('button', { name: /Peça ao assistente/ }).click();
      await tab.getByRole('button', { name: 'Colar mensagem' }).click();
      await tab.getByLabel('O que você quer agendar, mudar ou cancelar?').blur();
    },
  ],
  '05-lendo': [
    contexts.phone,
    async (tab, context) => {
      await stub(tab, 'held');
      await send(tab, context, WRITTEN);
    },
  ],
  '06-pergunta': [
    contexts.phone,
    async (tab, context) => {
      await stub(tab, places(context));
      await send(tab, context, WRITTEN);
    },
  ],
  '07-resposta': [
    contexts.phone,
    async (tab, context) => {
      await stub(tab, places(context), { type: 'question', field: 'patientName', choices: [] });
      await send(tab, context, PASTED, true);
      await tab.getByRole('button', { name: 'Odonto Centro', exact: true }).click();
      await tab.locator('.thread__question', { hasText: 'Qual o nome do paciente?' }).waitFor();
      await tab.getByLabel('Sua resposta').fill('Pedro Martins');
    },
  ],
  '08-agendar': [
    contexts.phone,
    async (tab, context) => {
      await stub(tab, { type: 'proposal', proposal: pedro(context) });
      await send(tab, context, `${WRITTEN} no Odonto Centro`);
      await tab.getByRole('heading', { name: 'Nova consulta' }).waitFor();
      await tab.getByLabel('Paciente').blur();
    },
  ],
  '09-substituir': [
    contexts.phone,
    async (tab, context) => {
      await stub(tab, { type: 'proposal', proposal: pedro(context) });
      await hoje(tab);
      await tab.getByRole('link', { name: 'Agendar', exact: true }).first().click();
      await tab.getByLabel('Paciente').fill('Fernanda Dias');
      await tab.getByLabel('Início').fill('14:30');
      await tab.goBack();
      await send(tab, context, `${WRITTEN} no Odonto Centro`);
      await tab.getByRole('alertdialog').waitFor();
    },
  ],
  '15-nada': [
    contexts.phone,
    async (tab, context) => {
      await stub(tab, { type: 'nothing' });
      await send(tab, context, 'Obrigado, doutora! Até quinta', true);
    },
  ],
  '16-indisponivel': [
    contexts.phone,
    async (tab, context) => {
      await stub(tab, 503);
      await send(tab, context, WRITTEN);
    },
  ],
  '17-limite': [
    contexts.phone,
    async (tab, context) => {
      await stub(tab, 429);
      await send(tab, context, PASTED, true);
    },
  ],
  '20-desktop-semana': [contexts.desk, async (tab) => hoje(tab)],
  '21-desktop-aberto': [
    contexts.desk,
    async (tab) => {
      await hoje(tab);
      await tab.getByLabel('Pedido ao assistente').focus();
    },
  ],
  '22-desktop-colando': [
    contexts.desk,
    async (tab) => {
      await hoje(tab);
      await tab.evaluate((value) => navigator.clipboard.writeText(value), PASTED);
      await tab.getByLabel('Pedido ao assistente').focus();
      await tab.keyboard.press('ControlOrMeta+V');
    },
  ],
  '23-desktop-lendo': [
    contexts.desk,
    async (tab, context) => {
      await stub(tab, 'held');
      await send(tab, context, WRITTEN);
    },
  ],
  '24-desktop-pergunta': [
    contexts.desk,
    async (tab, context) => {
      await stub(tab, places(context));
      await send(tab, context, WRITTEN);
    },
  ],
  '25-desktop-resposta': [
    contexts.desk,
    async (tab, context) => {
      await stub(tab, places(context), { type: 'question', field: 'patientName', choices: [] });
      await send(tab, context, PASTED, true);
      await tab.getByRole('button', { name: 'Odonto Centro', exact: true }).click();
      await tab.locator('.thread__question', { hasText: 'Qual o nome do paciente?' }).waitFor();
      await tab.getByLabel('Sua resposta').fill('Pedro Martins');
    },
  ],
  '26-desktop-agendar': [
    contexts.desk,
    async (tab, context) => {
      await stub(tab, { type: 'proposal', proposal: pedro(context) });
      await send(tab, context, `${WRITTEN} no Odonto Centro`);
      await tab.getByRole('heading', { name: 'Nova consulta' }).waitFor();
      await tab.getByLabel('Paciente').blur();
    },
  ],
  '27-desktop-substituir': [
    contexts.desk,
    async (tab, context) => {
      await stub(tab, { type: 'proposal', proposal: pedro(context) });
      await hoje(tab);
      await tab.getByRole('link', { name: 'Agendar', exact: true }).first().click();
      await tab.getByLabel('Paciente').fill('Fernanda Dias');
      await tab.getByLabel('Início').fill('14:30');
      await tab.goBack();
      await send(tab, context, PASTED, true);
      await tab.getByRole('alertdialog').waitFor();
    },
  ],
  '33-desktop-nada': [
    contexts.desk,
    async (tab, context) => {
      await stub(tab, { type: 'nothing' });
      await send(tab, context, 'Obrigado, doutora! Até quinta', true);
    },
  ],
  '34-desktop-indisponivel': [
    contexts.desk,
    async (tab, context) => {
      await stub(tab, 503);
      await send(tab, context, WRITTEN);
    },
  ],
  '35-desktop-limite': [
    contexts.desk,
    async (tab, context) => {
      await stub(tab, 429);
      await send(tab, context, PASTED, true);
    },
  ],
};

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
