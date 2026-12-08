import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './config.js';

const valid = {
  DATABASE_URL: 'postgres://fairy_app:pw@localhost:5432/fairy',
  PUBLIC_URL: 'https://fairy.example',
  GOOGLE_ISSUER: 'https://accounts.example',
  GOOGLE_CLIENT_ID: 'client-id-value',
  GOOGLE_CLIENT_SECRET: 'client-secret-value',
};

function errorOf(env: Record<string, string | undefined>): ConfigError {
  try {
    loadConfig(env);
  } catch (error) {
    if (error instanceof ConfigError) {
      return error;
    }
    throw error;
  }
  throw new Error('loadConfig accepted an invalid environment');
}

describe('config', () => {
  it('loadConfig accepts a valid environment', () => {
    expect(loadConfig(valid)).toMatchObject({ ...valid, PORT: 3000, APP_ENV: 'local' });
  });

  it('loadConfig names a missing DATABASE_URL', () => {
    const error = errorOf({ ...valid, DATABASE_URL: undefined });
    expect(error.message).toContain('DATABASE_URL');
    expect(error.message).not.toContain('GOOGLE');
  });

  it('loadConfig names missing sign-in settings without their values', () => {
    for (const name of [
      'GOOGLE_ISSUER',
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET',
      'PUBLIC_URL',
    ] as const) {
      const error = errorOf({ ...valid, [name]: undefined });
      expect(error.message, name).toBe(`Missing or invalid environment variables: ${name}`);
    }
    const malformed = errorOf({ ...valid, GOOGLE_ISSUER: 'nao-e-url-segredo' });
    expect(malformed.message).toContain('GOOGLE_ISSUER');
    expect(malformed.message).not.toContain('segredo');
    for (const value of Object.values(valid)) {
      expect(malformed.message).not.toContain(value);
    }
  });

  it('loadConfig never prints a malformed DATABASE_URL', () => {
    const error = errorOf({ ...valid, DATABASE_URL: 'mysql://user:segredo@host/db' });
    expect(error.message).toContain('DATABASE_URL');
    expect(error.message).not.toContain('segredo');
  });

  it('config: ANTHROPIC_API_KEY is optional and an empty value is unset', () => {
    expect(loadConfig(valid).ANTHROPIC_API_KEY).toBeUndefined();
    expect(loadConfig({ ...valid, ANTHROPIC_API_KEY: '' }).ANTHROPIC_API_KEY).toBeUndefined();
    expect(loadConfig({ ...valid, ANTHROPIC_API_KEY: 'sk-ant-segredo' }).ANTHROPIC_API_KEY).toBe(
      'sk-ant-segredo',
    );
  });
});
