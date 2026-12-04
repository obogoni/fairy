import { expect, it } from 'vitest';
import {
  appointmentsQuerySchema,
  normalisePhone,
  updateAppointmentRequestSchema,
} from './appointment.js';

it('normalisePhone keeps 10 or 11 digits with an area code', () => {
  expect(normalisePhone('(11) 98765-4321')).toBe('11987654321');
  expect(normalisePhone('11 3456-7890')).toBe('1134567890');
  expect(normalisePhone('11.3456.7890')).toBe('1134567890');
  expect(normalisePhone('')).toBeNull();
  expect(normalisePhone('   ')).toBeNull();
  for (const refused of ['98765-4321', '+55 11 98765-4321', '(01) 98765-4321', '11 98765-43210']) {
    expect(normalisePhone(refused), refused).toBeUndefined();
  }
});

const fields = {
  patientName: 'Juliana Rocha',
  patientPhone: '11900000002',
  workplaceId: '01900000-0000-7000-8000-000000000001',
  localDate: '2026-12-01',
  localStart: '11:30',
  durationMinutes: 60,
  overlapConfirmed: false,
};

it('updateAppointmentRequestSchema takes either every field or a status', () => {
  expect(updateAppointmentRequestSchema.safeParse(fields).success).toBe(true);
  for (const status of ['scheduled', 'cancelled', 'missed']) {
    expect(
      updateAppointmentRequestSchema.safeParse({ status, overlapConfirmed: false }).success,
      status,
    ).toBe(true);
  }
  // Both at once, a status outside the three, a field missing or a stray member: refused.
  const refused: unknown[] = [
    { ...fields, status: 'cancelled' },
    { status: 'deleted', overlapConfirmed: false },
    { status: 'cancelled' },
    { ...fields, localStart: undefined },
    { ...fields, submissionId: '01900000-0000-7000-8000-000000000002' },
    { ...fields, durationMinutes: 50 },
    { ...fields, patientName: '   ' },
    { ...fields, patientPhone: '1234' },
    { ...fields, localStart: '9:30' },
    { ...fields, workplaceId: 'odonto' },
    {},
  ];
  for (const body of refused) {
    expect(updateAppointmentRequestSchema.safeParse(body).success, JSON.stringify(body)).toBe(
      false,
    );
  }
});

it('appointmentsQuerySchema takes status=cancelled only', () => {
  const range = { from: '2026-11-30', to: '2026-11-30' };
  expect(appointmentsQuerySchema.safeParse(range).success).toBe(true);
  expect(appointmentsQuerySchema.parse({ ...range, status: 'cancelled' }).status).toBe('cancelled');
  for (const status of ['missed', 'scheduled', '', 'CANCELLED']) {
    expect(appointmentsQuerySchema.safeParse({ ...range, status }).success, status).toBe(false);
  }
});
