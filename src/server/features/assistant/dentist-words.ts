import { weekday } from '../../../shared/local-date.js';

/**
 * What Fairy reads in the dentist's own words, without the model: whether a weekday came alone,
 * and whether a place was named. The model's labels are a guess; these rules hold either way.
 */

/** Lower case and no accents: "Sábado" reads as "sabado". */
export function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Indexed like `weekday()`: 0 is Sunday. */
const WEEKDAY_WORDS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

/** A word that moves a weekday to next week: "quinta que vem", "próxima segunda". */
const NEXT_WEEK = /\b(que vem|proxima|proximo|seguinte)\b/;

/** Another way to say the date: "hoje", "amanhã", "12/12", "dia 22". */
const OTHER_DATE = /\b(hoje|amanha|ontem|anteontem)\b|\b\d{1,2}\s*\/\s*\d{1,2}\b|\bdia\s+\d{1,2}\b/;

/**
 * True when the texts name today's weekday with no other date and nothing that moves it to next
 * week ("segunda 16h" sent on a Monday): the date is the dentist's to choose (AD-028).
 */
export function namesTodaysWeekdayAlone(texts: string[], today: string): boolean {
  const all = texts.map(plain);
  if (all.some((text) => OTHER_DATE.test(text) || NEXT_WEEK.test(text))) {
    return false;
  }
  const word = new RegExp(`\\b${WEEKDAY_WORDS[weekday(today)] ?? ''}\\b`);
  return all.some((text) => word.test(text));
}

/** Words every kind of place carries, which name none in particular. */
const GENERIC = new Set([
  'consultorio',
  'clinica',
  'posto',
  'odonto',
  'odontologia',
  'odontologica',
  'odontologico',
  'saude',
  'dentista',
  'unidade',
  'espaco',
  'sala',
  'dra',
  'das',
  'dos',
]);

/**
 * Whether the texts name the place called `name` by one of its own words ("no Centro" for
 * "Consultório Centro"). `undefined` when the name holds no word of its own to look for.
 */
export function namesPlace(texts: string[], name: string): boolean | undefined {
  const words = plain(name)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length >= 3 && !GENERIC.has(word));
  if (words.length === 0) {
    return undefined;
  }
  const all = texts.map(plain).join('\n');
  return words.some((word) => new RegExp(`\\b${word}\\b`).test(all));
}
