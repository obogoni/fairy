import { describe, expect, it } from 'vitest';
import { isAuthoritative, safeReturnTo } from './authority.js';

describe('authority', () => {
  it('isAuthoritative holds only for verified Gmail or a matching Workspace domain', () => {
    const cases: [string, Parameters<typeof isAuthoritative>[0], boolean][] = [
      ['gmail, verified', { email: 'x@gmail.com', emailVerified: true }, true],
      [
        'workspace, verified, hd matches',
        { email: 'x@clinica.com.br', emailVerified: true, hd: 'clinica.com.br' },
        true,
      ],
      ['workspace, verified, no hd', { email: 'x@clinica.com.br', emailVerified: true }, false],
      ['gmail, unverified', { email: 'x@gmail.com', emailVerified: false }, false],
      [
        'hd differs from the domain',
        { email: 'x@clinica.com.br', emailVerified: true, hd: 'outra.com.br' },
        false,
      ],
      ['upper-case gmail domain', { email: 'X@GMAIL.COM', emailVerified: true }, true],
      [
        'upper-case workspace domain',
        { email: 'x@Clinica.com.br', emailVerified: true, hd: 'clinica.com.br' },
        true,
      ],
      ['gmail as a subdomain', { email: 'x@gmail.com.evil.io', emailVerified: true }, false],
      ['no local part', { email: '@gmail.com', emailVerified: true }, false],
    ];
    for (const [name, identity, expected] of cases) {
      expect(isAuthoritative(identity), name).toBe(expected);
    }
  });

  it('safeReturnTo keeps paths inside Fairy and falls back to /', () => {
    const cases: [unknown, string][] = [
      ['/ajustes', '/ajustes'],
      ['/ajustes?aba=conta', '/ajustes?aba=conta'],
      ['//evil.com', '/'],
      ['/\\evil.com', '/'],
      ['https://evil.com', '/'],
      ['ajustes', '/'],
      [undefined, '/'],
      ['', '/'],
      ['/\t/evil.com', '/'],
      [['/ajustes'], '/'],
      [`/${'a'.repeat(600)}`, '/'],
    ];
    for (const [input, expected] of cases) {
      expect(safeReturnTo(input), JSON.stringify(input)).toBe(expected);
    }
  });
});
