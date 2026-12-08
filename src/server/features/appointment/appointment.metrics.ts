import type { Counter, Meter } from '@opentelemetry/api';
import type { BookingOrigin } from '../../../shared/appointment.js';

/** New bookings by where they came from (door 2). Bounded attributes only. */
export class AppointmentMetrics {
  private readonly bookings: Counter;

  constructor(meter: Meter) {
    this.bookings = meter.createCounter('fairy.appointment.bookings', {
      description: 'New bookings, by origin and, from the assistant, whether a field was edited',
    });
  }

  /** One new booking: from the form without `origin`, else from the assistant. */
  booked(origin: BookingOrigin | undefined): void {
    this.bookings.add(
      1,
      origin === undefined
        ? { origin: 'form' }
        : { origin: 'assistant', edited: String(origin.edited) },
    );
  }
}
