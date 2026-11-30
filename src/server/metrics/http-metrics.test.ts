import { describe, expect, it } from 'vitest';
import { knownMethod } from './http-metrics.js';

describe('http metrics', () => {
  it('knownMethod keeps the standard methods', () => {
    for (const method of [
      'CONNECT',
      'DELETE',
      'GET',
      'HEAD',
      'OPTIONS',
      'PATCH',
      'POST',
      'PUT',
      'TRACE',
    ]) {
      expect(knownMethod(method)).toBe(method);
    }
  });

  it('knownMethod turns anything else into _OTHER', () => {
    for (const method of ['PURGE', 'PROPFIND', 'get', 'Maria', '', undefined]) {
      expect(knownMethod(method)).toBe('_OTHER');
    }
  });
});
