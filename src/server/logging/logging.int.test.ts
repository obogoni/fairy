import { randomUUID } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';
import { seedDemo } from '../db/demo-seed.js';
import { CanaryController } from '../test-support/canary.controller.js';
import { FakeProvider, toolReply } from '../test-support/fake-assistant-provider.js';
import { cookiesOf, invite, issuerLogin, newIdentity, signIn } from '../test-support/sign-in.js';
import { createTestApp, type TestApp } from '../test-support/test-app.js';

const db = inject('db');

const CANARIES = {
  name: 'Paciente Canário Zé',
  phone: '+55 11 98888-7777',
  email: 'canario@example.com',
  cookie: 'sid=canario-secret',
};

/** Every form a canary could take in a log: as is, URL-encoded, and its distinctive pieces. */
const NEEDLES = Object.values(CANARIES).flatMap((value) => [
  value,
  encodeURIComponent(value),
  ...value.split(/[\s=@+]/).filter((part) => part.length >= 5),
]);

describe('logging', () => {
  const tenant = randomUUID();
  let testApp: TestApp;
  let clientDist: string;
  const assistant = new FakeProvider(toolReply({ type: 'nothing' }));

  beforeAll(async () => {
    await seedDemo(db.ownerUrl, tenant);
    clientDist = mkdtempSync(join(tmpdir(), 'fairy-client-'));
    mkdirSync(join(clientDist, 'assets'));
    writeFileSync(join(clientDist, 'index.html'), '<!doctype html><title>Fairy</title>');
    writeFileSync(join(clientDist, 'assets', 'index-Ab12Cd34.js'), 'console.log(1)');
    testApp = await createTestApp(
      { DATABASE_URL: db.appUrl, CLIENT_DIST: clientDist },
      [CanaryController],
      undefined,
      undefined,
      assistant,
    );
  });

  afterAll(async () => {
    await testApp.close();
    rmSync(clientDist, { recursive: true, force: true });
  });

  let before = 0;
  beforeEach(() => {
    before = testApp.logs().length;
  });
  const newLogs = () => testApp.logs().slice(before);

  it('logging: one request line of chosen fields per request', async () => {
    const server = testApp.app.getHttpServer();
    // An API route, a hashed asset (served before the Nest routes) and the SPA fallback.
    const cases = [
      { path: '/session?nome=Maria', route: '/session' },
      { path: '/assets/index-Ab12Cd34.js?v=Maria', route: '/assets/*' },
      { path: '/agenda/Maria', route: '/{*path}' },
    ];
    for (const { path, route } of cases) {
      const start = testApp.logs().length;
      const response = await request(server).get(path);
      expect(response.status, path).toBe(200);

      const lines = testApp.logs().slice(start);
      const requestLines = lines.filter((line) => line.msg === 'request.completed');
      expect(requestLines, path).toHaveLength(1);
      const line = requestLines[0] ?? {};
      expect(line, path).toMatchObject({ method: 'GET', route, status: 200 });
      expect(typeof line.ms).toBe('number');
      expect(line.reqId).toBe(response.headers['x-request-id']);
      expect(Object.keys(line).sort()).toEqual(
        [
          'hostname',
          'level',
          'method',
          'ms',
          'msg',
          'pid',
          'reqId',
          'route',
          'status',
          'time',
        ].sort(),
      );
      expect(JSON.stringify(lines), path).not.toContain('Maria');
    }
  });

  it('logging: no canary reaches the logs', async () => {
    const server = testApp.app.getHttpServer();
    const query = `?nome=${encodeURIComponent(CANARIES.name)}&tel=${encodeURIComponent(CANARIES.phone)}`;
    const send = (path: string, body: object) =>
      request(server)
        .post(`${path}${query}`)
        .set('Cookie', CANARIES.cookie)
        .set('X-Test-Tenant', tenant)
        .set('X-Paciente', `${CANARIES.name}; ${CANARIES.email}`)
        // The one header the request line reads: it must never carry anything but an IP.
        .set('CF-Connecting-IP', CANARIES.email)
        .send(body);
    const patient = { name: CANARIES.name, phone: CANARIES.phone, email: CANARIES.email };

    expect((await send('/test/patients', patient)).status).toBe(201);
    expect((await send('/test/patients', { ...patient, email: CANARIES.name })).status).toBe(400);
    const unique = await send('/test/duplicate', { name: CANARIES.name });
    expect(unique.status).toBe(500);
    const check = await send('/test/too-long', { name: CANARIES.name });
    expect(check.status).toBe(500);

    const logged = testApp.rawLogs();
    expect(logged).toContain('"code":"23505"');
    expect(logged).toContain('"code":"23514"');
    for (const needle of NEEDLES) {
      expect(logged, `log contains ${needle}`).not.toContain(needle);
    }
  });

  it('logging: database errors keep only code, constraint and table', async () => {
    const response = await request(testApp.app.getHttpServer())
      .post('/test/too-long')
      .set('X-Test-Tenant', tenant)
      .send({ name: CANARIES.name });
    expect(response.status).toBe(500);

    const failures = newLogs().filter((line) => line.msg === 'request.failed');
    expect(failures).toHaveLength(1);
    const error = (failures[0]?.error ?? {}) as Record<string, unknown>;
    expect(error).toMatchObject({
      class: 'DrizzleQueryError',
      code: '23514',
      constraint: 'greetings_message_check',
      table: 'greetings',
    });
    for (const key of ['message', 'detail', 'query', 'params']) {
      expect(error).not.toHaveProperty(key);
    }
    expect(Object.keys(error).sort()).toEqual(
      ['causeClass', 'class', 'code', 'constraint', 'stack', 'table'].sort(),
    );
  });

  it('logging: no sign-in canary reaches the logs', async () => {
    const server = testApp.app.getHttpServer();
    const start = testApp.logs().length;
    const invited = newIdentity({
      sub: 'sub-canario-convidado',
      email: 'canario.convidado@gmail.com',
    });
    await invite(db.ownerUrl, invited.email);
    const needles: string[] = [invited.email, invited.sub];

    // A successful sign-in, with every value the browser carries along the way.
    const begin = await request(server).get('/auth/google').set('CF-Connecting-IP', '10.5.0.1');
    const authorize = new URL(begin.headers.location as string);
    const callbackUrl = await issuerLogin(authorize.toString(), invited);
    const callback = await request(server)
      .get(`${callbackUrl.pathname}${callbackUrl.search}`)
      .set('Cookie', cookiesOf(begin));
    expect(callback.headers.location).toBe('/');
    needles.push(
      callbackUrl.searchParams.get('code') ?? 'missing-code',
      authorize.searchParams.get('state') ?? 'missing-state',
      authorize.searchParams.get('nonce') ?? 'missing-nonce',
      ...cookiesOf(begin).map((pair) => pair.slice(pair.indexOf('=') + 1)),
      ...cookiesOf(callback).map((pair) => pair.slice(pair.indexOf('=') + 1)),
    );
    await request(server).get('/session').set('Cookie', cookiesOf(callback));

    // Each refusal, and the refusal cookie read back.
    const owner = newIdentity({ sub: 'sub-canario-dono', email: 'canario.dono@gmail.com' });
    await invite(db.ownerUrl, owner.email);
    await signIn(server, owner);
    const refused = [
      newIdentity({ sub: 'sub-canario-sem-convite', email: 'canario.sem@gmail.com' }),
      newIdentity({
        sub: 'sub-canario-nao-verificado',
        email: 'canario.nv@gmail.com',
        emailVerified: false,
      }),
      { ...owner, sub: 'sub-canario-intruso' },
    ];
    for (const identity of refused) {
      const run = await signIn(server, identity);
      expect(run.location).toBe('/acesso-recusado');
      needles.push(
        identity.email,
        identity.sub,
        ...run.cookies.map((p) => p.slice(p.indexOf('=') + 1)),
      );
      await request(server).get('/auth/refusal').set('Cookie', run.cookies);
    }

    // A failed callback: the issuer's error, with a canary in its description.
    await request(server)
      .get('/auth/google/callback')
      .query({ error: 'access_denied', error_description: CANARIES.email, state: 'x' })
      .set('Cookie', cookiesOf(await request(server).get('/auth/google')));

    const lines = testApp.logs().slice(start);
    const logged = JSON.stringify(lines);
    for (const needle of [...needles, CANARIES.email]) {
      expect(needle.length, 'needle').toBeGreaterThan(5);
      expect(logged, `log contains ${needle}`).not.toContain(needle);
    }
    // No JWT (the ID token) and no query string from the callback.
    expect(logged).not.toMatch(/eyJ[A-Za-z0-9_-]{10,}/);
    expect(logged).not.toContain('code=');
    const callbackLines = lines.filter(
      (line) => line.msg === 'request.completed' && line.route === '/auth/google/callback',
    );
    expect(callbackLines.length).toBeGreaterThanOrEqual(5);
  });

  it('logging: no patient canary from appointments reaches the logs', async () => {
    const server = testApp.app.getHttpServer();
    const start = testApp.logs().length;
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const { cookies } = await signIn(server, identity);
    const added = await request(server)
      .post('/workplaces')
      .set('Cookie', cookies)
      .send({ name: 'Clínica Bela Vista' });
    const workplaceId = (added.body as { id: string }).id;
    const validPhone = '(11) 98888-7777';
    const booking = {
      submissionId: randomUUID(),
      patientName: CANARIES.name,
      patientPhone: validPhone,
      workplaceId,
      localDate: '2026-12-02',
      localStart: '14:00',
      durationMinutes: 60,
      overlapConfirmed: false,
    };
    const book = (body: object) =>
      request(server).post('/appointments').set('Cookie', cookies).send(body);

    expect((await book(booking)).status).toBe(201);
    expect((await book(booking)).status).toBe(200);
    expect((await book({ ...booking, submissionId: randomUUID() })).status).toBe(409);
    expect((await book({ ...booking, patientPhone: CANARIES.phone })).status).toBe(400);
    const listed = await request(server)
      .get('/appointments')
      .query({ from: '2026-12-02', to: '2026-12-02' })
      .set('Cookie', cookies);
    expect(listed.status).toBe(200);
    const check = await request(server)
      .post('/test/appointment-check')
      .set('X-Test-Tenant', tenant)
      .send({ name: CANARIES.name, phone: CANARIES.phone });
    expect(check.status).toBe(500);

    const lines = testApp.logs().slice(start);
    const logged = JSON.stringify(lines);
    expect(logged).toContain('"code":"23514"');
    expect(logged).toContain('appointment.created');
    for (const needle of [...NEEDLES, validPhone, '98888-7777', '11988887777']) {
      expect(logged, `log contains ${needle}`).not.toContain(needle);
    }
  });

  it('logging: no patient canary from appointment changes reaches the logs', async () => {
    const server = testApp.app.getHttpServer();
    const start = testApp.logs().length;
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const { cookies } = await signIn(server, identity);
    const placeName = 'Consultório Canário Ímpar';
    const places: string[] = [];
    for (const name of [placeName, 'Clínica Bela Vista']) {
      const added = await request(server).post('/workplaces').set('Cookie', cookies).send({ name });
      places.push((added.body as { id: string }).id);
    }
    const validPhone = '(11) 98888-7777';
    const fields = {
      patientName: CANARIES.name,
      patientPhone: validPhone,
      workplaceId: places[0],
      localDate: '2026-12-02',
      localStart: '14:00',
      durationMinutes: 60,
      overlapConfirmed: false,
    };
    const booked = await request(server)
      .post('/appointments')
      .set('Cookie', cookies)
      .send({ ...fields, submissionId: randomUUID() });
    expect(booked.status).toBe(201);
    const other = await request(server)
      .post('/appointments')
      .set('Cookie', cookies)
      .send({ ...fields, submissionId: randomUUID(), localStart: '16:00', overlapConfirmed: true });
    expect(other.status).toBe(201);
    const id = (booked.body as { appointment: { id: string } }).appointment.id;
    const patch = (body: object) =>
      request(server).patch(`/appointments/${id}`).set('Cookie', cookies).send(body);

    expect((await patch({ ...fields, patientName: `${CANARIES.name} Filho` })).status).toBe(200);
    expect((await patch({ ...fields, localStart: '16:30' })).status).toBe(409);
    expect((await patch({ ...fields, patientPhone: CANARIES.phone })).status).toBe(400);
    expect((await patch({ status: 'cancelled', overlapConfirmed: false })).status).toBe(200);
    expect((await patch({ ...fields })).status).toBe(409);
    expect((await patch({ status: 'scheduled', overlapConfirmed: false })).status).toBe(200);
    expect((await patch({ status: 'missed', overlapConfirmed: false })).status).toBe(200);
    expect(
      (
        await request(server)
          .get('/appointments')
          .query({ from: '2026-12-02', to: '2026-12-02', status: 'cancelled' })
          .set('Cookie', cookies)
      ).status,
    ).toBe(200);
    const archive = (confirmed: boolean) =>
      request(server)
        .post(`/workplaces/${places[0] ?? ''}/archive`)
        .set('Cookie', cookies)
        .send({ confirmed });
    expect((await archive(false)).status).toBe(409);
    expect((await archive(true)).status).toBe(200);
    expect(
      (
        await request(server)
          .get('/workplaces')
          .query({ archived: 'include' })
          .set('Cookie', cookies)
      ).status,
    ).toBe(200);

    const logged = JSON.stringify(testApp.logs().slice(start));
    expect(logged).toContain('appointment.changed');
    expect(logged).toContain('appointment.status');
    expect(logged).toContain('workplace.archived');
    for (const needle of [
      ...NEEDLES,
      validPhone,
      '98888-7777',
      '11988887777',
      placeName,
      'Canário Ímpar',
      'Filho',
    ]) {
      expect(logged, `log contains ${needle}`).not.toContain(needle);
    }
  });

  it("logging: no patient canary from the agenda's reads reaches the logs", async () => {
    const server = testApp.app.getHttpServer();
    const start = testApp.logs().length;
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const { cookies } = await signIn(server, identity);
    const added = await request(server)
      .post('/workplaces')
      .set('Cookie', cookies)
      .send({ name: 'Clínica Bela Vista' });
    const validPhone = '(11) 98888-7777';
    const booked = await request(server)
      .post('/appointments')
      .set('Cookie', cookies)
      .send({
        submissionId: randomUUID(),
        patientName: CANARIES.name,
        patientPhone: validPhone,
        workplaceId: (added.body as { id: string }).id,
        localDate: '2026-12-02',
        localStart: '14:00',
        durationMinutes: 60,
        overlapConfirmed: false,
      });
    expect(booked.status).toBe(201);

    // Hoje's 42 days and Semana's week, each returning the canary.
    for (const query of [
      { from: '2026-12-01', to: '2027-01-11' },
      { from: '2026-11-30', to: '2026-12-06' },
    ]) {
      const read = await request(server).get('/appointments').query(query).set('Cookie', cookies);
      expect(read.status).toBe(200);
      expect(read.body).toMatchObject({
        appointments: [{ patientName: CANARIES.name, patientPhone: '11988887777' }],
      });
    }

    const lines = testApp.logs().slice(start);
    const logged = JSON.stringify(lines);
    // Both reads were logged, by their route and without their query.
    const readLines = lines.filter(
      (line) => line.msg === 'request.completed' && line.route === '/appointments',
    );
    expect(readLines.filter((line) => line.method === 'GET')).toHaveLength(2);
    for (const needle of [...NEEDLES, validPhone, '98888-7777', '11988887777']) {
      expect(logged, `log contains ${needle}`).not.toContain(needle);
    }
  });

  it('logging: signed-in request lines carry tenantId', async () => {
    const server = testApp.app.getHttpServer();
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const run = await signIn(server, identity);
    const session = await request(server).get('/session').set('Cookie', run.cookies);
    const { tenantId } = session.body as { tenantId: string };
    const signedOut = await request(server).get('/session');
    expect(signedOut.body).toEqual({ tenantId: null });

    const lines = newLogs().filter(
      (line) => line.msg === 'request.completed' && line.route === '/session',
    );
    expect(lines).toHaveLength(2);
    expect(lines[0]?.tenantId).toBe(tenantId);
    expect(lines[1]).not.toHaveProperty('tenantId');
  });

  it('logging: each sign-in logs auth.signin with its outcome', async () => {
    const server = testApp.app.getHttpServer();
    const invited = newIdentity();
    await invite(db.ownerUrl, invited.email);
    const signedIn = await signIn(server, invited);
    const session = await request(server).get('/session').set('Cookie', signedIn.cookies);
    const { tenantId } = session.body as { tenantId: string };
    const identities = [
      invited,
      newIdentity(),
      newIdentity({ emailVerified: false }),
      { ...invited, sub: `${invited.sub}-outro` },
    ];
    for (const identity of identities.slice(1)) {
      await signIn(server, identity);
    }
    await request(server).get('/auth/google/callback');

    const signins = newLogs().filter((line) => line.msg === 'auth.signin');
    expect(signins.map((line) => line.outcome)).toEqual([
      'signed_in',
      'not_invited',
      'unverified_address',
      'invitation_taken',
      'failed',
    ]);
    expect(signins[0]?.tenantId).toBe(tenantId);
    for (const line of signins) {
      expect(line.level).toBe(30);
      const text = JSON.stringify(line);
      for (const identity of identities) {
        expect(text).not.toContain(identity.email);
        expect(text).not.toContain(identity.sub);
      }
    }
  });

  it('logging: no patient canary from the assistant reaches the logs', async () => {
    const server = testApp.app.getHttpServer();
    const start = testApp.logs().length;
    const identity = newIdentity();
    await invite(db.ownerUrl, identity.email);
    const { cookies } = await signIn(server, identity);
    const added = await request(server)
      .post('/workplaces')
      .set('Cookie', cookies)
      .send({ name: 'Clínica Bela Vista' });
    const workplaceId = (added.body as { id: string }).id;
    const validPhone = '(11) 98888-7777';
    const text = `Oi, aqui é ${CANARIES.name}, ${validPhone}, ${CANARIES.email}. Posso ir amanhã às 10h?`;
    const turn = (body: object) =>
      request(server).post('/assistant/turns').set('Cookie', cookies).send(body);
    const say = { transcript: [], message: { text } };

    // Proposal, with the canary as the patient's name and phone.
    assistant.answer(
      toolReply({
        type: 'proposal',
        patientName: CANARIES.name,
        patientPhone: validPhone,
        workplaceId,
        localDate: '2027-01-05',
        localStart: '10:00',
        durationMinutes: 60,
        dateFrom: 'date',
      }),
    );
    const proposed = await turn(say);
    expect(proposed.status).toBe(200);
    expect(proposed.body).toMatchObject({
      outcome: { type: 'proposal', proposal: { patientName: CANARIES.name } },
    });
    // Question, then an answer to it, carrying the canary in the transcript.
    assistant.answer(toolReply({ type: 'question', field: 'patientName', choices: [] }));
    const asked = await turn(say);
    expect(asked.body).toMatchObject({ outcome: { type: 'question' } });
    assistant.answer(toolReply({ type: 'nothing' }));
    const answered = await turn({
      transcript: (asked.body as { transcript: unknown[] }).transcript,
      message: { text: CANARIES.name },
    });
    expect(answered.body).toMatchObject({ outcome: { type: 'nothing' } });
    // Validation error: the canary in a body the contract refuses.
    const refused = await turn({ transcript: [], message: { text, choice: CANARIES.phone } });
    expect(refused.status).toBe(400);
    // Provider error.
    assistant.answer(new Error(`provider failed for ${CANARIES.name}`));
    expect((await turn(say)).status).toBe(503);
    // Cap reached: 4 turns made, 46 more, then the 51st.
    assistant.answer(toolReply({ type: 'nothing' }));
    for (let index = 0; index < 46; index += 1) {
      expect((await turn(say)).status).toBe(200);
    }
    expect((await turn(say)).status).toBe(429);

    const lines = testApp.logs().slice(start);
    const logged = JSON.stringify(lines);
    const outcomes = lines
      .filter((line) => line.msg === 'assistant.turn')
      .map((line) => line.outcome);
    for (const outcome of ['proposal', 'question', 'nothing', 'unavailable', 'capped']) {
      expect(outcomes, outcome).toContain(outcome);
    }
    for (const needle of [...NEEDLES, validPhone, '98888-7777', '11988887777', 'Posso ir amanhã']) {
      expect(logged, `log contains ${needle}`).not.toContain(needle);
    }
  });
});
