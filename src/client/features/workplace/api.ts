import {
  type Settings,
  settingsSchema,
  type UpdateSettingsRequest,
} from '../../../shared/settings.js';
import {
  archiveUnconfirmedProblemSchema,
  type Workplace,
  workplaceSchema,
  workplacesResponseSchema,
} from '../../../shared/workplace.js';
import { ApiError, call, read } from '../../common/api.js';

/** The active workplaces: the forms, Ajustes and the first-use check. */
export const WORKPLACES_KEY = ['workplaces'] as const;
/** Every workplace, archived ones included: the agenda names an archived place's appointments. */
export const ALL_WORKPLACES_KEY = ['workplaces', 'all'] as const;
export const SETTINGS_KEY = ['settings'] as const;

export async function fetchWorkplaces(): Promise<Workplace[]> {
  return workplacesResponseSchema.parse(await read('/workplaces')).workplaces;
}

export async function fetchAllWorkplaces(): Promise<Workplace[]> {
  return workplacesResponseSchema.parse(await read('/workplaces?archived=include')).workplaces;
}

/** Only the active ones of a list read with `archived=include`. */
export function activeOnly(workplaces: Workplace[]): Workplace[] {
  return workplaces.filter((workplace) => workplace.archivedAt === null);
}

/**
 * Archives a workplace. Unconfirmed, it answers how many future appointments the place has and
 * archives nothing (`asked`); confirmed, it archives it.
 */
export async function archiveWorkplace(
  id: string,
  confirmed: boolean,
): Promise<{ kind: 'asked'; futureAppointments: number } | { kind: 'archived' }> {
  try {
    await call(`/workplaces/${encodeURIComponent(id)}/archive`, 'POST', { confirmed });
    return { kind: 'archived' };
  } catch (error) {
    const problem = archiveUnconfirmedProblemSchema.safeParse(
      error instanceof ApiError ? error.problem : undefined,
    );
    if (problem.success) {
      return { kind: 'asked', futureAppointments: problem.data.futureAppointments };
    }
    throw error;
  }
}

export async function createWorkplace(name: string): Promise<Workplace> {
  return workplaceSchema.parse(await (await call('/workplaces', 'POST', { name })).json());
}

export async function fetchSettings(): Promise<Settings> {
  return settingsSchema.parse(await read('/settings'));
}

export async function updateSettings(change: UpdateSettingsRequest): Promise<Settings> {
  return settingsSchema.parse(await (await call('/settings', 'PATCH', change)).json());
}

export function isNameTaken(error: unknown): boolean {
  return error instanceof ApiError && error.type === 'workplace_name_taken';
}

/** A 401 is handled globally (Entrar); any other failure says the save did not happen. */
export function isSignedOut(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}
