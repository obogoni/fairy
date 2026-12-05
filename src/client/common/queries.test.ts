import { expect, it } from 'vitest';
import { appointmentsQuery, cancelledKey, cancelledQuery, rangeKey } from './appointments.js';
import { sessionQuery, SESSION_KEY } from './session.js';
import { SETTINGS_KEY, settingsQuery } from './settings.js';
import {
  ALL_WORKPLACES_KEY,
  allWorkplacesQuery,
  WORKPLACES_KEY,
  workplacesQuery,
} from './workplaces.js';

it("the agenda's reads refetch on mount, on visibility and offline, and session and active workplaces keep the defaults", () => {
  const fresh = [
    [settingsQuery(), SETTINGS_KEY],
    [allWorkplacesQuery(), ALL_WORKPLACES_KEY],
    [appointmentsQuery('2026-11-30', '2026-12-06'), rangeKey('2026-11-30', '2026-12-06')],
    [cancelledQuery('2026-12-02'), cancelledKey('2026-12-02')],
  ] as const;
  for (const [options, key] of fresh) {
    expect(options.queryKey).toEqual(key);
    expect(options.refetchOnMount).toBe('always');
    expect(options.refetchOnWindowFocus).toBe('always');
    expect(options.networkMode).toBe('always');
  }

  const defaults = [
    [sessionQuery(), SESSION_KEY],
    [workplacesQuery(), WORKPLACES_KEY],
  ] as const;
  for (const [options, key] of defaults) {
    expect(options.queryKey).toEqual(key);
    expect('refetchOnMount' in options).toBe(false);
    expect('refetchOnWindowFocus' in options).toBe(false);
    expect('networkMode' in options).toBe(false);
  }
});
