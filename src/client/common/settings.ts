import { queryOptions } from '@tanstack/react-query';
import { type Settings, settingsSchema } from '../../shared/settings.js';
import { ALWAYS_FRESH, read } from './api.js';

export const SETTINGS_KEY = ['settings'] as const;

async function fetchSettings(): Promise<Settings> {
  return settingsSchema.parse(await read('/settings'));
}

/** The tenant's zone and default length: "today" and "now" depend on it, so it is always fresh. */
export function settingsQuery() {
  return queryOptions({ queryKey: SETTINGS_KEY, queryFn: fetchSettings, ...ALWAYS_FRESH });
}
