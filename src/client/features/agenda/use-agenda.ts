import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Appointment } from '../../../shared/appointment.js';
import type { Workplace } from '../../../shared/workplace.js';
import { APPOINTMENTS_KEY } from '../appointment/api.js';
import {
  ALL_WORKPLACES_KEY,
  fetchAllWorkplaces,
  fetchSettings,
  SETTINGS_KEY,
} from '../workplace/api.js';
import { readAppointments } from './api.js';
import { hojeRange, type Now, nowIn, weekRange } from './rules.js';

/** The desktop layout starts here; the stylesheets use the same width. */
const DESKTOP_QUERY = '(min-width: 768px)';

export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(DESKTOP_QUERY);
      media.addEventListener('change', onChange);
      return () => {
        media.removeEventListener('change', onChange);
      };
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
  );
}

/** How often "now" is read again; no request is made for it. */
const CLOCK_INTERVAL_MS = 15_000;

/** The instant, read again every 15 seconds and when the page becomes visible. */
export function useClock(): Date {
  const [at, setAt] = useState(() => new Date());
  useEffect(() => {
    const tick = () => {
      setAt(new Date());
    };
    const timer = setInterval(tick, CLOCK_INTERVAL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return at;
}

/**
 * Every read of the agenda is repeated when its view opens and when the page becomes visible
 * again (TanStack Query's focus is the page's visibility), so the screen is never older than the
 * last attempt. It runs even when the browser says it is offline: a paused read would leave the
 * older agenda on screen, where a failed one shows the failure.
 */
const REFRESH = {
  refetchOnMount: 'always',
  refetchOnWindowFocus: 'always',
  networkMode: 'always',
} as const;

interface Read {
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
}

/**
 * `failed` as soon as one read failed, even with older data in memory: a failed refresh is never
 * shown as data. `loading` while a first read, or a retry after a failure, is in flight.
 */
export type ReadState = 'loading' | 'failed' | 'ready';

export function stateOf(reads: Read[]): ReadState {
  if (reads.some((read) => read.isError && !read.isFetching)) {
    return 'failed';
  }
  return reads.some((read) => read.isPending || read.isError) ? 'loading' : 'ready';
}

export function retryAll(reads: Read[]): void {
  for (const read of reads) {
    void read.refetch();
  }
}

/** Which screen a path asks for; the desktop draws them all on one page. */
export type Target =
  | { view: 'hoje' }
  | { view: 'semana'; de: string | null }
  | { view: 'consulta'; id: string; dia: string | null }
  | { view: 'cancelados'; dia: string | null };

export interface Base {
  /** Now in the tenant's zone, once the settings are read. */
  now: Now | undefined;
  timeZone: string | undefined;
  workplaces: Map<string, Workplace> | undefined;
  /** True when the tenant has no active workplace: Primeiro uso comes first. */
  noWorkplace: boolean;
  reads: Read[];
}

/**
 * What every agenda view needs: the tenant's zone for "today" and "now", and every workplace,
 * archived ones included, so an archived place's appointments keep its name and colour.
 */
export function useBase(): Base {
  const settings = useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchSettings, ...REFRESH });
  const workplaces = useQuery({
    queryKey: ALL_WORKPLACES_KEY,
    queryFn: fetchAllWorkplaces,
    ...REFRESH,
  });
  const at = useClock();
  const timeZone = settings.data?.timeZone;
  return {
    now: timeZone === undefined ? undefined : nowIn(timeZone, at),
    timeZone,
    workplaces:
      workplaces.data === undefined
        ? undefined
        : new Map(workplaces.data.map((workplace) => [workplace.id, workplace])),
    noWorkplace:
      workplaces.data !== undefined &&
      workplaces.data.every((workplace) => workplace.archivedAt !== null),
    reads: [settings, workplaces],
  };
}

/** What the views need once the settings and workplaces are read. */
export interface Ready {
  now: Now;
  timeZone: string;
  workplaces: Map<string, Workplace>;
  base: Base;
}

export interface Rows extends Read {
  data: Appointment[] | undefined;
  dataUpdatedAt: number;
}

/**
 * Hoje's read: yesterday to today plus 40 days. When the date changes the range moves and is read
 * again, with the rows already on screen kept meanwhile.
 */
export function useHojeRows(today: string): Rows {
  const range = hojeRange(today);
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, range.from, range.to],
    queryFn: () => readAppointments(range.from, range.to),
    placeholderData: keepPreviousData,
    ...REFRESH,
  });
}

/** One week's read, Monday to Sunday. */
export function useWeekRows(monday: string): Rows {
  const range = weekRange(monday);
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, range.from, range.to],
    queryFn: () => readAppointments(range.from, range.to),
    ...REFRESH,
  });
}

/** The appointment screen's read on the phone: the one day its address names. */
export function useDayRows(day: string): Rows {
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, day, day],
    queryFn: () => readAppointments(day, day),
    ...REFRESH,
  });
}

/** The cancelled appointments of one day: Cancelados, and Hoje's count. */
export function useCancelledRows(day: string): Rows {
  return useQuery({
    queryKey: [...APPOINTMENTS_KEY, 'cancelled', day],
    queryFn: () => readAppointments(day, day, 'cancelled'),
    ...REFRESH,
  });
}
