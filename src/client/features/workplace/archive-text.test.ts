import { expect, it } from 'vitest';
import { futureLine } from './archive-text.js';

it('futureLine counts one future appointment in the singular and more in the plural', () => {
  expect(futureLine(1)).toBe('Há 1 consulta futura nesse local.');
  expect(futureLine(4)).toBe('Há 4 consultas futuras nesse local.');
  expect(futureLine(2)).toBe('Há 2 consultas futuras nesse local.');
  expect(futureLine(21)).toBe('Há 21 consultas futuras nesse local.');
});
