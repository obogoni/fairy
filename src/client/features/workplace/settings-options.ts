import type { DefaultDuration, TimeZone } from '../../../shared/settings.js';

/** "Duração padrão" (captures 18 and 36), in the order drawn. */
export const durationChoices: readonly { value: DefaultDuration; label: string }[] = [
  { value: 30, label: '30 min' },
  { value: 45, label: '45 min' },
  { value: 60, label: '60 min' },
  { value: 90, label: '90 min' },
];

/** "Fuso horário" (captures 18 and 36), in the order drawn. */
export const timeZoneChoices: readonly { value: TimeZone; label: string }[] = [
  { value: 'America/Sao_Paulo', label: 'Brasília (GMT-3)' },
  { value: 'America/Manaus', label: 'Manaus (GMT-4)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (GMT-5)' },
  { value: 'America/Noronha', label: 'Fernando de Noronha (GMT-2)' },
];
