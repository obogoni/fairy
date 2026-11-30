import type { IncomingMessage, ServerResponse } from 'node:http';
import { TLSSocket } from 'node:tls';
import type { Attributes, Meter } from '@opentelemetry/api';
import {
  ATTR_HTTP_REQUEST_METHOD,
  ATTR_HTTP_RESPONSE_STATUS_CODE,
  ATTR_HTTP_ROUTE,
  ATTR_URL_SCHEME,
  HTTP_REQUEST_METHOD_VALUE_CONNECT,
  HTTP_REQUEST_METHOD_VALUE_DELETE,
  HTTP_REQUEST_METHOD_VALUE_GET,
  HTTP_REQUEST_METHOD_VALUE_HEAD,
  HTTP_REQUEST_METHOD_VALUE_OPTIONS,
  HTTP_REQUEST_METHOD_VALUE_OTHER,
  HTTP_REQUEST_METHOD_VALUE_PATCH,
  HTTP_REQUEST_METHOD_VALUE_POST,
  HTTP_REQUEST_METHOD_VALUE_PUT,
  HTTP_REQUEST_METHOD_VALUE_TRACE,
  METRIC_HTTP_SERVER_REQUEST_DURATION,
} from '@opentelemetry/semantic-conventions';
import type { AppConfig } from '../config/config.js';
import { routePattern } from '../logging/request-line.js';

/** The methods the semantic conventions know, from the installed package's own list. */
const KNOWN_METHODS = new Set<string>([
  HTTP_REQUEST_METHOD_VALUE_CONNECT,
  HTTP_REQUEST_METHOD_VALUE_DELETE,
  HTTP_REQUEST_METHOD_VALUE_GET,
  HTTP_REQUEST_METHOD_VALUE_HEAD,
  HTTP_REQUEST_METHOD_VALUE_OPTIONS,
  HTTP_REQUEST_METHOD_VALUE_PATCH,
  HTTP_REQUEST_METHOD_VALUE_POST,
  HTTP_REQUEST_METHOD_VALUE_PUT,
  HTTP_REQUEST_METHOD_VALUE_TRACE,
]);

/** The buckets OpenTelemetry's semantic conventions advise for this histogram, in seconds. */
const DURATION_BUCKETS = [
  0.005, 0.01, 0.025, 0.05, 0.075, 0.1, 0.25, 0.5, 0.75, 1, 2.5, 5, 7.5, 10,
];

/** A client can send any method, so anything unknown becomes `_OTHER` (semantic conventions). */
export function knownMethod(method: string | undefined): string {
  return method !== undefined && KNOWN_METHODS.has(method)
    ? method
    : HTTP_REQUEST_METHOD_VALUE_OTHER;
}

/**
 * The scheme the app received the request on, a required attribute. Behind Caddy it's always
 * `http`: TLS ends at Cloudflare. Never read from X-Forwarded-Proto, which a client can set.
 */
function scheme(req: IncomingMessage): 'http' | 'https' {
  return req.socket instanceof TLSSocket ? 'https' : 'http';
}

type Next = (error?: unknown) => void;

/**
 * Records `http.server.request.duration` for every request, static files included. Attributes take
 * bounded, known values only: never an id, a raw URL or anything a person typed (observability.md).
 */
export function httpMetrics(meter: Meter, color: AppConfig['APP_COLOR']) {
  const duration = meter.createHistogram(METRIC_HTTP_SERVER_REQUEST_DURATION, {
    unit: 's',
    description: 'Duration of HTTP server requests.',
    advice: { explicitBucketBoundaries: DURATION_BUCKETS },
  });

  return (req: IncomingMessage, res: ServerResponse, next: Next): void => {
    const start = process.hrtime.bigint();
    // `close` fires once for every request, finished or aborted. The route is known by then.
    res.once('close', () => {
      const attributes: Attributes = {
        [ATTR_HTTP_REQUEST_METHOD]: knownMethod(req.method),
        [ATTR_HTTP_ROUTE]: routePattern(req),
        [ATTR_HTTP_RESPONSE_STATUS_CODE]: res.statusCode,
        [ATTR_URL_SCHEME]: scheme(req),
      };
      if (color !== undefined) {
        attributes.color = color;
      }
      duration.record(Number(process.hrtime.bigint() - start) / 1e9, attributes);
    });
    next();
  };
}
