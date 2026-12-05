/**
 * This tab's sessionStorage (door 4, D4): it survives a reload and the full-page sign-in, and
 * leaves with the tab. Every read and write tolerates storage being unavailable: the value then
 * lives in memory only. Fairy's keys start with `fairy.`.
 */

const PREFIX = 'fairy.';

function storage(): Storage | undefined {
  try {
    return sessionStorage;
  } catch {
    return undefined;
  }
}

/** Stores `text` as it is, or removes the key for `undefined`. */
export function writeText(key: string, text: string | undefined): void {
  try {
    if (text === undefined) {
      storage()?.removeItem(key);
    } else {
      storage()?.setItem(key, text);
    }
  } catch {
    // Storage refused: nothing to keep.
  }
}

/** The text stored under `key`, or null when there is none or storage refuses. */
export function readText(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Stores `value` as JSON, or removes the key for `undefined`. */
export function writeStored(key: string, value: unknown): void {
  writeText(key, value === undefined ? undefined : JSON.stringify(value));
}

/** The stored value when it parses and passes `valid`; anything else is removed and reads as nothing. */
export function readStored<T>(key: string, valid: (value: unknown) => value is T): T | undefined {
  const raw = readText(key);
  if (raw === null) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = undefined;
  }
  if (valid(parsed)) {
    return parsed;
  }
  writeStored(key, undefined);
  return undefined;
}

/** Signing out in this tab forgets every form and choice Fairy kept in it. */
export function forgetTab(): void {
  const kept = storage();
  if (kept === undefined) {
    return;
  }
  try {
    const keys = Array.from({ length: kept.length }, (_, index) => kept.key(index));
    for (const key of keys) {
      if (key?.startsWith(PREFIX) === true) {
        kept.removeItem(key);
      }
    }
  } catch {
    // Storage refused: nothing was kept.
  }
}
