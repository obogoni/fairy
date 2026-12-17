/* global document, DataTransfer, DragEvent -- they run in the page, through tab.evaluate */
// Takes the `<capture>.running.png` pictures of Screenshots (FRY-44) against the built app, so a
// retake after review uses the same data, clock and window. Not a test: the e2e specs prove
// behaviour. Usage: E2E_DATABASE=<db> node scripts/e2e-server.mjs <port> &   then
//        node .specs/features/screenshots/pictures.mjs <port> [name ...]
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
const PASTED =
  'Oi doutora! Consegue me encaixar na quinta à tarde? Umas 15h. É a revisão do aparelho';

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
    const said = { role: 'dentist', ...body.message };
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


async function hoje(tab, path = '/') {
  await tab.goto(path);
  await tab.getByRole('navigation', { name: 'Visão' }).first().waitFor();
  await tab.getByText('Carlos Lima').first().waitFor();
}

async function shot(tab, name) {
  await tab.waitForTimeout(400);
  await tab.screenshot({ path: join(out, `${name}.running.png`), animations: 'disabled' });
  console.log(`saved ${name}.running.png`);
}

/** A fake chat print, drawn by the page: "Juliana Rocha" in its header, as capture 14 shows. */
async function chatPrint(tab) {
  const url = await tab.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 2400;
    const c = canvas.getContext('2d');
    c.fillStyle = '#f2f1f6';
    c.fillRect(0, 0, 1080, 2400);
    c.fillStyle = '#e4e2ec';
    c.fillRect(0, 0, 1080, 160);
    c.fillStyle = '#a8a4b8';
    c.beginPath();
    c.arc(90, 80, 40, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2a1e5c';
    c.font = 'bold 56px sans-serif';
    c.fillText('Juliana Rocha', 160, 100);
    c.fillStyle = '#ffffff';
    c.fillRect(60, 220, 520, 180);
    c.fillRect(60, 440, 380, 110);
    c.fillStyle = '#d8ceff';
    c.fillRect(620, 600, 400, 110);
    c.fillStyle = '#ffffff';
    c.fillRect(60, 760, 560, 240);
    return canvas.toDataURL('image/jpeg', 0.9);
  });
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}

const states = {
  '01-hoje': [
    contexts.phone,
    async (tab) => {
      await hoje(tab);
    },
  ],
  '03-aberto': [
    contexts.phone,
    async (tab) => {
      await hoje(tab);
      await tab.getByRole('button', { name: /Peça ao assistente/ }).click();
      await tab.getByRole('button', { name: 'Anexar print' }).last().waitFor();
    },
  ],
  '04-colando': [
    contexts.phone,
    async (tab) => {
      await hoje(tab);
      await tab.evaluate((value) => navigator.clipboard.writeText(value), PASTED);
      await tab.getByRole('button', { name: /Peça ao assistente/ }).click();
      await tab.getByRole('button', { name: 'Colar mensagem' }).click();
      await tab.getByRole('button', { name: 'Print', exact: true }).waitFor();
    },
  ],
  '07-resposta': [
    contexts.phone,
    async (tab, context) => {
      const place = who.phone.workplaces[1];
      await stub(
        tab,
        { type: 'question', field: 'workplaceId', choices: who.phone.workplaces },
        { type: 'question', field: 'patientName', choices: [] },
      );
      await hoje(tab);
      await tab.evaluate((value) => navigator.clipboard.writeText(value), PASTED);
      await tab.getByRole('button', { name: /Peça ao assistente/ }).click();
      await tab.getByRole('button', { name: 'Colar mensagem' }).click();
      await tab.getByRole('button', { name: 'Enviar', exact: true }).click();
      await tab.getByRole('dialog').getByText('Em qual local?').waitFor();
      await tab.getByRole('dialog').getByRole('button', { name: 'Odonto Centro', exact: true }).click();
      await tab.getByRole('dialog').getByText('Qual o nome do paciente?').waitFor();
      await tab.getByLabel('Sua resposta').fill('Pedro Martins');
      void place;
      void context;
    },
  ],
  '14-print': [
    contexts.phone,
    async (tab) => {
      await hoje(tab);
      await tab.getByRole('button', { name: /Peça ao assistente/ }).click();
      const chooser = tab.waitForEvent('filechooser');
      await tab.getByRole('dialog').getByRole('button', { name: 'Anexar print' }).click();
      await (await chooser).setFiles({
        name: 'print-conversa.jpg',
        mimeType: 'image/jpeg',
        buffer: await chatPrint(tab),
      });
      await tab.getByRole('img', { name: 'Print anexado' }).waitFor();
    },
  ],
  '21-desktop-aberto': [
    contexts.desk,
    async (tab) => {
      await hoje(tab);
      await tab.getByLabel('Pedido ao assistente').focus();
    },
  ],
  '32-desktop-print': [
    contexts.desk,
    async (tab) => {
      await hoje(tab);
      const data = (await chatPrint(tab)).toString('base64');
      await tab.evaluate((b64) => {
        const bytes = Uint8Array.from(atob(b64), (char) => char.charCodeAt(0));
        const transfer = new DataTransfer();
        transfer.items.add(new File([bytes], 'print-conversa.jpg', { type: 'image/jpeg' }));
        const bar = document.querySelector('.desk-assist__bar');
        bar.dispatchEvent(new DragEvent('dragover', { dataTransfer: transfer, bubbles: true, cancelable: true }));
        bar.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }));
      }, data);
      await tab.getByRole('button', { name: 'Ler print' }).waitFor();
    },
  ],
};

const who = { phone: await dentist(contexts.phone), desk: await dentist(contexts.desk) };

for (const [name, [context, reach]] of Object.entries(states)) {
  if (only.length > 0 && !only.includes(name)) {
    continue;
  }
  const tab = await page(context);
  try {
    await reach(tab, context);
  } catch (error) {
    await tab.screenshot({ path: `/tmp/claude-1000/s/568436803999/scratchpad/fail-${name}.png` });
    throw error;
  }
  await shot(tab, name);
  await tab.close();
}
await browser.close();
