import { describe, expect, it } from 'vitest';
import { type Found, foundLines, matchesName, search, searchRange } from './agenda.js';

const CENTRO = { id: '0193a1b2-0000-7000-8000-00000000000a', name: 'Odonto Centro' };

function row(index: number, patientName: string, localDate: string, localStart = '11:30'): Found {
  return {
    id: `0193a1b2-0000-7000-8000-0000000001${String(index).padStart(2, '0')}`,
    patientName,
    patientPhone: '11900000002',
    workplaceId: CENTRO.id,
    localDate,
    localStart,
    durationMinutes: 90,
  };
}

describe('turn agenda', () => {
  it('MC-04 matches when each searched word begins a word of the name, case and accents aside', () => {
    expect(matchesName('juliana', 'Juliana Rocha')).toBe(true);
    expect(matchesName('Jul Roc', 'Juliana Rocha')).toBe(true);
    expect(matchesName('JULIANA', 'juliana rocha')).toBe(true);
    expect(matchesName('lucia', 'Lúcia Freitas')).toBe(true);
    expect(matchesName('Lúcia', 'Lucia Freitas')).toBe(true);
    expect(matchesName('Ana', 'Juliana Rocha')).toBe(false);
    expect(matchesName('Juliana Moraes', 'Juliana Rocha')).toBe(false);
    expect(matchesName('rocha juliana', 'Juliana Rocha')).toBe(true);
  });

  it('MC-04 a searched word of fewer than 2 letters matches nothing', () => {
    expect(matchesName('J', 'Juliana Rocha')).toBe(false);
    expect(matchesName('Juliana R', 'Juliana Rocha')).toBe(false);
    expect(matchesName('Ju', 'Juliana Rocha')).toBe(true);
    expect(matchesName('', 'Juliana Rocha')).toBe(false);
    expect(matchesName(' - ', 'Juliana Rocha')).toBe(false);
  });

  it('MC-05 sends id, name, date with weekday, start and place of each match, never phone or length', () => {
    const found = [row(1, 'Juliana Rocha', '2026-12-10'), row(2, 'Juliana Moraes', '2026-12-11')];
    expect(foundLines(found, [CENTRO])).toBe(
      [
        `${found[0]?.id ?? ''} | Juliana Rocha | 2026-12-10 quinta-feira | 11:30 | Odonto Centro`,
        `${found[1]?.id ?? ''} | Juliana Moraes | 2026-12-11 sexta-feira | 11:30 | Odonto Centro`,
      ].join('\n'),
    );
    expect(foundLines([], [CENTRO])).toBe('No scheduled appointment matches.');
  });

  it('MC-05 sends at most the 6 soonest matches and the count of the rest', () => {
    const rows = Array.from({ length: 8 }, (_, index) =>
      row(index, `Ana ${String(index)}`, `2026-12-${String(10 + index)}`),
    );
    const lines = foundLines(search(rows, { name: 'Ana' }), [CENTRO]).split('\n');
    expect(lines).toHaveLength(7);
    expect(lines.slice(0, 6).map((line) => line.split(' | ')[0])).toEqual(
      rows.slice(0, 6).map((each) => each.id),
    );
    expect(lines[6]).toBe('and 2 more');
    expect(foundLines(rows.slice(0, 6), [CENTRO]).split('\n')).toHaveLength(6);
  });

  it('MC-01 reads 42 days, today to 41 days after', () => {
    expect(searchRange('2026-12-10')).toEqual({ from: '2026-12-10', to: '2027-01-20' });
  });
});
