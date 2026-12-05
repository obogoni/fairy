import {
  type Settings,
  settingsSchema,
  type UpdateSettingsRequest,
} from '../../../shared/settings.js';
import {
  archiveUnconfirmedProblemSchema,
  type Workplace,
  workplaceSchema,
} from '../../../shared/workplace.js';
import { ApiError, call } from '../../common/api.js';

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
