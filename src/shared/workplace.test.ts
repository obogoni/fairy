import { describe, expect, it } from 'vitest';
import { normaliseWorkplaceName, workplaceColor } from './workplace.js';

it('workplaceColor follows the fixed palette by creation position', () => {
  const expected: [number, string][] = [
    [1, '#7C5CFF'],
    [2, '#C98A00'],
    [3, '#138A82'],
    [4, '#C2417A'],
    [5, '#2F6FD6'],
    [6, '#7C5CFF'],
    [7, '#C98A00'],
    [11, '#7C5CFF'],
  ];
  for (const [position, color] of expected) {
    expect(workplaceColor(position), String(position)).toBe(color);
  }
});

describe('normaliseWorkplaceName', () => {
  it('trims and collapses inner whitespace', () => {
    expect(normaliseWorkplaceName('  Odonto \t  Centro \n')).toBe('Odonto Centro');
    expect(normaliseWorkplaceName('   ')).toBe('');
  });

  it('composes accents and drops invisible format characters', () => {
    expect(normaliseWorkplaceName('Cli\u0301nica')).toBe('Cl\u00ednica');
    expect(normaliseWorkplaceName('\u200b')).toBe('');
    expect(normaliseWorkplaceName('Odonto\u200b Centro\ufeff')).toBe('Odonto Centro');
  });
});

it('normaliseTypedName drops control characters and keeps tabs as spaces', () => {
  expect(normaliseWorkplaceName('Ana\u0000Souza')).toBe('AnaSouza');
  expect(normaliseWorkplaceName('Ana\u0000 \u0007Souza')).toBe('Ana Souza');
  expect(normaliseWorkplaceName('Ana\tSouza\r\n')).toBe('Ana Souza');
  expect(normaliseWorkplaceName('\u0000\u001f\u007f')).toBe('');
});
