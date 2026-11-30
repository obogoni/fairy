import { randomUUID } from 'node:crypto';
import {
  DataPointType,
  MeterProvider,
  MetricReader,
  type HistogramMetricData,
} from '@opentelemetry/sdk-metrics';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { seedDemo } from '../db/demo-seed.js';
import { createTestApp, type TestApp } from '../test-support/test-app.js';

const db = inject('db');

/** Reads metrics on demand instead of pushing them anywhere. */
class TestReader extends MetricReader {
  protected onShutdown(): Promise<void> {
    return Promise.resolve();
  }
  protected onForceFlush(): Promise<void> {
    return Promise.resolve();
  }
}

const CANARY = 'Paciente Canário Zé';

describe('metrics', () => {
  const tenant = randomUUID();
  const reader = new TestReader();
  let testApp: TestApp;

  beforeAll(async () => {
    await seedDemo(db.ownerUrl, tenant);
    testApp = await createTestApp(
      { DATABASE_URL: db.appUrl, DEMO_TENANT_ID: tenant, APP_COLOR: 'green' },
      [],
      new MeterProvider({ readers: [reader] }),
    );
  });

  afterAll(async () => {
    await testApp.close();
  });

  async function durations() {
    const { resourceMetrics } = await reader.collect();
    const metric = resourceMetrics.scopeMetrics
      .flatMap((scope) => scope.metrics)
      .find((m) => m.descriptor.name === 'http.server.request.duration') as
      HistogramMetricData | undefined;
    expect(metric?.dataPointType).toBe(DataPointType.HISTOGRAM);
    return metric?.dataPoints ?? [];
  }

  it('metrics: one duration per request, with bounded attributes only', async () => {
    const server = testApp.app.getHttpServer();
    const name = encodeURIComponent(CANARY);
    await request(server).get(`/hello?nome=${name}`).set('X-Paciente', CANARY);
    await request(server).get(`/health/live?nome=${name}`);
    await request(server).post(`/hello/${name}`).send({ name: CANARY });

    const points = await durations();
    const byRoute = Object.fromEntries(
      points.map((point) => [
        `${String(point.attributes['http.request.method'])} ${String(point.attributes['http.route'])}`,
        point,
      ]),
    );

    expect(byRoute['GET /hello']?.attributes).toEqual({
      'http.request.method': 'GET',
      'http.route': '/hello',
      'http.response.status_code': 200,
      'url.scheme': 'http',
      color: 'green',
    });
    expect(byRoute['GET /hello']?.value.count).toBe(1);
    expect(byRoute['GET /health/live']?.value.count).toBe(1);
    // No route of ours matched: Nest's catch-all 404 answers, and its pattern is recorded, never
    // the path a person typed.
    expect(byRoute['POST /{*splat}']?.attributes['http.response.status_code']).toBe(404);
    expect(Object.keys(byRoute).sort()).toEqual(
      ['GET /health/live', 'GET /hello', 'POST /{*splat}'].sort(),
    );

    for (const point of points) {
      expect(Object.keys(point.attributes).sort()).toEqual(
        [
          'color',
          'http.request.method',
          'http.response.status_code',
          'http.route',
          'url.scheme',
        ].sort(),
      );
    }
    const recorded = JSON.stringify(points);
    for (const needle of [CANARY, name, 'Canário', 'Paciente']) {
      expect(recorded, `metrics contain ${needle}`).not.toContain(needle);
    }
  });
});
