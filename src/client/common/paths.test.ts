import { expect, it } from 'vitest';
import { agendaPath } from './paths.js';

it('agendaPath is Hoje for today and the week of the date otherwise', () => {
  expect(agendaPath('2026-12-02', '2026-12-02')).toBe('/');
  expect(agendaPath('2026-12-03', '2026-12-02')).toBe('/semana?de=2026-12-03');
  expect(agendaPath('2026-12-17', '2026-12-02')).toBe('/semana?de=2026-12-17');
  expect(agendaPath('2025-03-04', '2026-12-02')).toBe('/semana?de=2025-03-04');
});
