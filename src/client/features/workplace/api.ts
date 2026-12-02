import {
  type Settings,
  settingsSchema,
  type UpdateSettingsRequest,
} from '../../../shared/settings.js';
import {
  type Workplace,
  workplaceSchema,
  workplacesResponseSchema,
} from '../../../shared/workplace.js';
import { ApiError, call } from '../../common/api.js';

export const WORKPLACES_KEY = ['workplaces'] as const;
export const SETTINGS_KEY = ['settings'] as const;

export async function fetchWorkplaces(): Promise<Workplace[]> {
  return workplacesResponseSchema.parse(await (await call('/workplaces')).json()).workplaces;
}

export async function createWorkplace(name: string): Promise<Workplace> {
  return workplaceSchema.parse(await (await call('/workplaces', 'POST', { name })).json());
}

export async function fetchSettings(): Promise<Settings> {
  return settingsSchema.parse(await (await call('/settings')).json());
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
