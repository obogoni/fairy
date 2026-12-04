import { type Appointment, appointmentsResponseSchema } from '../../../shared/appointment.js';
import { type Settings, settingsSchema } from '../../../shared/settings.js';
import { type Workplace, workplacesResponseSchema } from '../../../shared/workplace.js';
import { call } from '../../common/api.js';

/** How long a read of the agenda may go unanswered before it counts as failed. */
export const READ_TIMEOUT_MS = 15_000;

/** One read that fails when it gets no answer in 15 seconds, so a dead connection never looks free. */
async function read(path: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, READ_TIMEOUT_MS);
  try {
    return (await (await call(path, 'GET', undefined, controller.signal)).json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

/** Every appointment dated `from` to `to`, both included, in date and start order. */
export async function readAppointments(from: string, to: string): Promise<Appointment[]> {
  const query = new URLSearchParams({ from, to });
  return appointmentsResponseSchema.parse(await read(`/appointments?${query}`)).appointments;
}

export async function readWorkplaces(): Promise<Workplace[]> {
  return workplacesResponseSchema.parse(await read('/workplaces')).workplaces;
}

export async function readSettings(): Promise<Settings> {
  return settingsSchema.parse(await read('/settings'));
}
