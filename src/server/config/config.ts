import { z } from 'zod';

const configSchema = z.object({
  APP_ENV: z.enum(['local', 'test', 'production']).default('local'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Where the browser reaches Fairy; Google's redirect URL is built from it. */
  PUBLIC_URL: z.url({ protocol: /^https?$/ }),
  /** https://accounts.google.com in production; the mock issuer in local and test. */
  GOOGLE_ISSUER: z.url({ protocol: /^https?$/ }),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  CLIENT_DIST: z.string().min(1).default('dist/client'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** Which blue-green color this container is, set by its systemd unit on the VM. */
  APP_COLOR: z.enum(['blue', 'green']).optional(),
  /** Alloy's OTLP receiver. Unset, the app records no metrics (local and test). */
  OTEL_EXPORTER_OTLP_ENDPOINT: z.url({ protocol: /^https?$/ }).optional(),
  /** The assistant's Anthropic key. Unset, or empty, every turn answers 503. */
  ANTHROPIC_API_KEY: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().min(1).optional(),
  ),
});

export type AppConfig = z.infer<typeof configSchema>;

export class ConfigError extends Error {
  override readonly name = 'ConfigError';
}

/**
 * Validates the environment. The error names the variables that are missing or malformed and
 * never their values, which may be secrets.
 */
export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  const result = configSchema.safeParse(env);
  if (result.success) {
    return result.data;
  }
  const names = [...new Set(result.error.issues.map((issue) => String(issue.path[0])))];
  throw new ConfigError(`Missing or invalid environment variables: ${names.join(', ')}`);
}
