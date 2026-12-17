import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import type { Appointment } from '../../../shared/appointment.js';
import type { Workplace } from '../../../shared/workplace.js';
import { appointmentsQuery, cancelledQuery } from '../../common/appointments.js';
import type { Read } from '../../common/reads.js';
import { settingsQuery } from '../../common/settings.js';
import { allWorkplacesQuery } from '../../common/workplaces.js';
import { dayRange, monthRange } from './month.js';
import { hojeRange, type Now, nowIn, weekRange } from './rules.js';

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

/** Which screen a path asks for; the desktop draws them all on one page. */
export type Target =
  | { view: 'hoje' }
  | { view: 'semana'; de: string | null }
  | { view: 'mes'; de: string | null }
  | { view: 'dia'; dia: string | null }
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
 * archived ones included, so an archived place's appointments keep its name and colour. Every
 * read is repeated when its view opens and when the page becomes visible again (framework.md).
 */
export function useBase(): Base {
  const settings = useQuery(settingsQuery());
  const workplaces = useQuery(allWorkplacesQuery());
  const at = useClock();
  const timeZone = settings.data?.timeZone;
  const byId = useMemo(
    () =>
      workplaces.data === undefined
        ? undefined
        : new Map(workplaces.data.map((workplace) => [workplace.id, workplace])),
    [workplaces.data],
  );
  return {
    now: timeZone === undefined ? undefined : nowIn(timeZone, at),
    timeZone,
    workplaces: byId,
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
    ...appointmentsQuery(range.from, range.to),
    placeholderData: keepPreviousData,
  });
}

/** One week's read, Monday to Sunday. */
export function useWeekRows(monday: string): Rows {
  const range = weekRange(monday);
  return useQuery(appointmentsQuery(range.from, range.to));
}

/** One month's read, the 1st to the last day. */
export function useMonthRows(month: string): Rows {
  const range = monthRange(month);
  return useQuery(appointmentsQuery(range.from, range.to));
}

/** A day opened from the month, with the 40 days after it for its "Próxima". */
export function useDayAheadRows(day: string): Rows {
  const range = dayRange(day);
  return useQuery(appointmentsQuery(range.from, range.to));
}

/** The appointment screen's read on the phone: the one day its address names. */
export function useDayRows(day: string): Rows {
  return useQuery(appointmentsQuery(day, day));
}

/** The cancelled appointments of one day: Cancelados, and Hoje's count. */
export function useCancelledRows(day: string): Rows {
  return useQuery(cancelledQuery(day));
}
