import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createTestApp, type TestApp } from '../../test-support/test-app.js';

const db = inject('db');

describe('throttling', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = await createTestApp({ DATABASE_URL: db.appUrl });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('the sign-in routes allow 10 requests a minute per address', async () => {
    const server = testApp.app.getHttpServer();
    for (const path of ['/auth/google', '/auth/google/callback']) {
      const statuses: number[] = [];
      for (let i = 0; i < 10; i++) {
        const response = await request(server).get(path).set('CF-Connecting-IP', '10.9.9.9');
        statuses.push(response.status);
      }
      expect(statuses, path).toEqual(Array<number>(10).fill(302));
      const eleventh = await request(server).get(path).set('CF-Connecting-IP', '10.9.9.9');
      expect(eleventh.status, path).toBe(429);
      expect(eleventh.body, path).toEqual({
        type: 'too_many_requests',
        title: 'Too many requests',
        status: 429,
      });
      const other = await request(server).get(path).set('CF-Connecting-IP', '10.9.9.10');
      expect(other.status, path).toBe(302);
    }
  });
});
