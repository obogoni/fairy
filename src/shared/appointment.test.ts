import { expect, it } from 'vitest';
import { normalisePhone } from './appointment.js';

it('normalisePhone keeps 10 or 11 digits with an area code', () => {
  expect(normalisePhone('(11) 98765-4321')).toBe('11987654321');
  expect(normalisePhone('11 3456-7890')).toBe('1134567890');
  expect(normalisePhone('11.3456.7890')).toBe('1134567890');
  expect(normalisePhone('')).toBeNull();
  expect(normalisePhone('   ')).toBeNull();
  for (const refused of ['98765-4321', '+55 11 98765-4321', '(01) 98765-4321', '11 98765-43210']) {
    expect(normalisePhone(refused), refused).toBeUndefined();
  }
});
