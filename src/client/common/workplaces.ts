import { queryOptions } from '@tanstack/react-query';
import { type Workplace, workplacesResponseSchema } from '../../shared/workplace.js';
import { ALWAYS_FRESH, read } from './api.js';

/** The active workplaces: the first-use check and Ajustes. */
export const WORKPLACES_KEY = ['workplaces'] as const;
/** Every workplace, archived ones included: the agenda names an archived place's appointments. */
export const ALL_WORKPLACES_KEY = ['workplaces', 'all'] as const;

async function fetchWorkplaces(): Promise<Workplace[]> {
  return workplacesResponseSchema.parse(await read('/workplaces')).workplaces;
}

async function fetchAllWorkplaces(): Promise<Workplace[]> {
  return workplacesResponseSchema.parse(await read('/workplaces?archived=include')).workplaces;
}

/** The active workplaces, with the default refresh. */
export function workplacesQuery() {
  return queryOptions({ queryKey: WORKPLACES_KEY, queryFn: fetchWorkplaces });
}

/** Every workplace, archived ones included, always fresh like the agenda it names. */
export function allWorkplacesQuery() {
  return queryOptions({
    queryKey: ALL_WORKPLACES_KEY,
    queryFn: fetchAllWorkplaces,
    ...ALWAYS_FRESH,
  });
}

/** Only the active ones of a list read with `archived=include`. */
export function activeOnly(workplaces: Workplace[]): Workplace[] {
  return workplaces.filter((workplace) => workplace.archivedAt === null);
}
