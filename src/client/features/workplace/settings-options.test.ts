import { expect, it } from 'vitest';
import { durationOptions, timeZoneOptions } from '../../../shared/settings.js';
import { durationChoices, timeZoneChoices } from './settings-options.js';

it('settings options map each label to its stored value', () => {
  expect(durationChoices).toEqual([
    { value: 30, label: '30 min' },
    { value: 45, label: '45 min' },
    { value: 60, label: '60 min' },
    { value: 90, label: '90 min' },
  ]);
  expect(timeZoneChoices).toEqual([
    { value: 'America/Sao_Paulo', label: 'Brasília (GMT-3)' },
    { value: 'America/Manaus', label: 'Manaus (GMT-4)' },
    { value: 'America/Rio_Branco', label: 'Rio Branco (GMT-5)' },
    { value: 'America/Noronha', label: 'Fernando de Noronha (GMT-2)' },
  ]);
  // Every value the API accepts has a label, and no label offers a value it refuses.
  expect(durationChoices.map((choice) => choice.value)).toEqual([...durationOptions]);
  expect(timeZoneChoices.map((choice) => choice.value)).toEqual([...timeZoneOptions]);
});
