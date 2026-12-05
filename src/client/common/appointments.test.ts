import { expect, it } from 'vitest';
import type { Appointment } from '../../shared/appointment.js';
import { ApiError } from './api.js';
import { outcomeOf } from './appointments.js';

function collision(patientName: string, localStart: string): Appointment {
  return {
    id: crypto.randomUUID(),
    workplaceId: crypto.randomUUID(),
    patientName,
    patientPhone: null,
    localDate: '2026-12-02',
    localStart,
    durationMinutes: 60,
    status: 'scheduled',
  };
}

function overlap(collisions: unknown): ApiError {
  return new ApiError(409, 'overlap', {
    type: 'overlap',
    title: 'Overlap',
    status: 409,
    collisions,
  });
}

it('outcomeOf maps each failure of a save to its outcome', () => {
  const both = [collision('Ana Lima', '09:00'), collision('Bruno Dias', '09:30')];

  expect(outcomeOf(new TypeError('Failed to fetch'))).toEqual({ kind: 'not-confirmed' });
  expect(outcomeOf(new DOMException('aborted', 'AbortError'))).toEqual({ kind: 'not-confirmed' });
  expect(outcomeOf(new ApiError(401))).toEqual({ kind: 'signed-out' });
  expect(outcomeOf(overlap(both))).toEqual({ kind: 'overlap', collisions: both });
  expect(outcomeOf(overlap('not a list'))).toEqual({ kind: 'overlap', collisions: [] });
  expect(outcomeOf(new ApiError(500))).toEqual({ kind: 'not-confirmed' });
  expect(outcomeOf(new ApiError(503))).toEqual({ kind: 'not-confirmed' });
  expect(outcomeOf(new ApiError(404))).toEqual({ kind: 'refused' });
  expect(outcomeOf(new ApiError(409, 'not_scheduled'))).toEqual({ kind: 'refused' });
  expect(outcomeOf(new ApiError(400, 'validation_error'))).toEqual({ kind: 'refused' });
});
