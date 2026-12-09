import { expect, it } from 'vitest';
import { WORKPLACE_PALETTE, type Workplace } from '../../shared/workplace.js';
import { choiceLabel, questionText, sendable, turnResult } from './assistant-rules.js';

it('sendable takes 1 to 4,000 characters after trimming', () => {
  expect(sendable('')).toEqual({ ok: false, tooLong: false });
  expect(sendable('   ')).toEqual({ ok: false, tooLong: false });
  expect(sendable('obrigado')).toEqual({ ok: true, tooLong: false });
  expect(sendable('a'.repeat(4000))).toEqual({ ok: true, tooLong: false });
  expect(sendable(`  ${'a'.repeat(4000)}  `)).toEqual({ ok: true, tooLong: false });
  expect(sendable('a'.repeat(4001))).toEqual({ ok: false, tooLong: true });
});

it('questionText words each of the five fields', () => {
  expect(questionText('workplaceId')).toBe('Em qual local?');
  expect(questionText('patientName')).toBe('Qual o nome do paciente?');
  expect(questionText('localDate')).toBe('Em qual dia?');
  expect(questionText('localStart')).toBe('Em qual horário?');
  expect(questionText('durationMinutes')).toBe('Quanto tempo de consulta?');
});

it('choiceLabel names workplaces, dates, times and lengths as the form does', () => {
  const odonto = {
    id: 'odonto',
    name: 'Odonto Centro',
    position: 2,
    archivedAt: null,
  } as unknown as Workplace;
  const context = { today: '2026-12-07', workplaces: new Map([['odonto', odonto]]) };
  const shown = (label: { text: string; dot?: string }) =>
    label.dot === undefined ? label.text : `● ${label.text}`;

  const place = choiceLabel('workplaceId', 'odonto', context);
  expect(shown(place)).toBe('● Odonto Centro');
  expect(place.dot).toBe(WORKPLACE_PALETTE[1]);
  expect(shown(choiceLabel('localDate', '2026-12-07', context))).toBe('Hoje');
  expect(shown(choiceLabel('localDate', '2026-12-08', context))).toBe('Amanhã');
  expect(shown(choiceLabel('localDate', '2026-12-14', context))).toBe('Seg, 14 dez');
  expect(shown(choiceLabel('localStart', '15:00', context))).toBe('15:00');
  expect(shown(choiceLabel('durationMinutes', '45', context))).toBe('45 min');
  expect(shown(choiceLabel('durationMinutes', '60', context))).toBe('60 min');
});

it('turnResult maps every answer to what the conversation shows', () => {
  const turn = { transcript: [], outcome: { type: 'nothing' } };
  expect(turnResult({ status: 200, body: turn })).toEqual({ kind: 'answer', response: turn });
  expect(turnResult({ status: 200, body: { outcome: 'nonsense' } })).toEqual({
    kind: 'unavailable',
  });
  expect(turnResult({ status: 429, body: {} })).toEqual({ kind: 'capped' });
  expect(turnResult({ status: 401, body: {} })).toEqual({ kind: 'signed-out' });
  for (const status of [503, 500, 502, 400, 404, 409]) {
    expect(turnResult({ status, body: {} })).toEqual({ kind: 'unavailable' });
  }
  expect(turnResult('failed')).toEqual({ kind: 'unavailable' });
  expect(turnResult('timeout')).toEqual({ kind: 'unavailable' });
});
