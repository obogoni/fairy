import { afterEach, expect, it, vi } from 'vitest';
import { forgetTab, readStored, writeStored } from './tab-storage.js';

/** A sessionStorage kept in a Map, as the browser's behaves. */
function fakeStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    key: (index: number) => [...items.keys()].at(index) ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
    removeItem: (key: string) => {
      items.delete(key);
    },
    clear: () => {
      items.clear();
    },
  };
}

const isNamed = (value: unknown): value is { name: string } =>
  typeof (value as { name?: unknown } | null)?.name === 'string';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('readStored returns a valid value and removes an unparsable or failing one', () => {
  const storage = fakeStorage();
  vi.stubGlobal('sessionStorage', storage);

  writeStored('fairy.a', { name: 'Ana' });
  expect(readStored('fairy.a', isNamed)).toEqual({ name: 'Ana' });
  expect(storage.getItem('fairy.a')).not.toBeNull();

  storage.setItem('fairy.b', '{not json');
  expect(readStored('fairy.b', isNamed)).toBeUndefined();
  expect(storage.getItem('fairy.b')).toBeNull();

  storage.setItem('fairy.c', JSON.stringify({ name: 7 }));
  expect(readStored('fairy.c', isNamed)).toBeUndefined();
  expect(storage.getItem('fairy.c')).toBeNull();

  expect(readStored('fairy.missing', isNamed)).toBeUndefined();

  const refusing = fakeStorage();
  refusing.getItem = () => {
    throw new Error('SecurityError');
  };
  refusing.setItem('fairy.a', JSON.stringify({ name: 'Ana' }));
  vi.stubGlobal('sessionStorage', refusing);
  expect(readStored('fairy.a', isNamed)).toBeUndefined();
});

it('forgetTab removes every fairy key and keeps the others', () => {
  const storage = fakeStorage();
  vi.stubGlobal('sessionStorage', storage);
  storage.setItem('fairy.booking-draft', '{}');
  storage.setItem('fairy.edit-draft', '{}');
  storage.setItem('fairy.last-workplace', 'w1');
  storage.setItem('other.key', 'kept');

  forgetTab();

  expect(storage.getItem('fairy.booking-draft')).toBeNull();
  expect(storage.getItem('fairy.edit-draft')).toBeNull();
  expect(storage.getItem('fairy.last-workplace')).toBeNull();
  expect(storage.getItem('other.key')).toBe('kept');
});
