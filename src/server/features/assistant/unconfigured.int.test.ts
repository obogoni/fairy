import request from 'supertest';
import { describe, expect, inject, it } from 'vitest';
import { invite, newIdentity, signIn } from '../../test-support/sign-in.js';
import { createTestApp } from '../../test-support/test-app.js';

const db = inject('db');

/**
 * Its own file: nestjs-pino keeps one logger per process for lines written outside a request, and
 * the first app built owns it, so the production start must be the first app here.
 */
describe('assistant without a key', () => {
  it('POST /assistant/turns answers 503 without a key and production warns once', async () => {
    const production = await createTestApp({ DATABASE_URL: db.appUrl, APP_ENV: 'production' });
    const warnings = () =>
      production.logs().filter((line) => line.msg === 'assistant.unconfigured');
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toMatchObject({ level: 40 });

    const testEnv = await createTestApp({ DATABASE_URL: db.appUrl, APP_ENV: 'test' });
    try {
      expect(
        [...warnings(), ...testEnv.logs()].filter((line) => line.msg === 'assistant.unconfigured'),
      ).toHaveLength(1);

      // Sign-in refuses the plain-http mock issuer in production, so the turns go to the test app.
      const server = testEnv.app.getHttpServer();
      const identity = newIdentity();
      await invite(db.ownerUrl, identity.email);
      const run = await signIn(server, identity);
      const logStart = testEnv.logs().length;
      for (let index = 0; index < 3; index += 1) {
        const response = await request(server)
          .post('/assistant/turns')
          .set('Cookie', run.cookies)
          .send({ transcript: [], message: { text: 'marcar Pedro amanhã às 10h' } });
        expect(response.status).toBe(503);
        expect(response.body).toMatchObject({ type: 'service_unavailable', status: 503 });
      }
      const lines = testEnv
        .logs()
        .slice(logStart)
        .filter((line) => line.msg === 'assistant.turn');
      expect(lines).toHaveLength(3);
      for (const line of lines) {
        expect(line).toMatchObject({ outcome: 'unavailable', reason: 'no_key', providerCalls: 0 });
      }
    } finally {
      await testEnv.close();
      await production.close();
    }
  });
});
