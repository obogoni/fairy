import { describe, expect, it } from 'vitest';
import { cardLine, countLine, questionText, tappedLabel } from './assistant-rules.js';

const rocha = {
  id: '0193a1b2-0000-7000-8000-0000000000f1',
  patientName: 'Juliana Rocha',
  localDate: '2026-12-03',
  localStart: '11:30',
  workplaceId: '0193a1b2-0000-7000-8000-00000000000a',
};

describe('appointment cards', () => {
  it('MC-23 names the question, counts the matches in words and dates each card', () => {
    expect(questionText('appointmentId')).toBe('Qual consulta?');
    expect(countLine(2)).toBe('Encontrei duas com esse nome.');
    expect(countLine(3)).toBe('Encontrei três com esse nome.');
    expect(countLine(4)).toBe('Encontrei quatro com esse nome.');
    expect(countLine(5)).toBe('Encontrei cinco com esse nome.');
    expect(countLine(6)).toBe('Encontrei seis com esse nome.');
    expect(cardLine(rocha)).toBe('Quinta, 3 dez · 11:30');
    expect(cardLine({ ...rocha, localDate: '2027-01-20', localStart: '08:00' })).toBe(
      'Quarta, 20 jan · 08:00',
    );
  });

  it('MC-24 names a tapped card as the dentist answer', () => {
    expect(tappedLabel(rocha)).toBe('Juliana Rocha · Qui, 3 dez · 11:30');
  });
});
