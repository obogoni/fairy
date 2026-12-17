import type { Counter, Meter } from '@opentelemetry/api';
import type { BookingOrigin } from '../../../shared/appointment.js';

/** New bookings by where they came from (door 2). Bounded attributes only. */
export class AppointmentMetrics {
  private readonly bookings: Counter;
  private readonly changes: Counter;

  constructor(meter: Meter) {
    this.bookings = meter.createCounter('fairy.appointment.bookings', {
      description: 'New bookings, by origin and, from the assistant, whether a field was edited',
    });
    this.changes = meter.createCounter('fairy.appointment.changes', {
      description:
        'Saved edits and cancels, by origin and, from the assistant, whether a field was edited',
    });
  }

  /** One saved edit, or one appointment cancelled: from the form without `origin` (MC-22). */
  changed(change: 'edit' | 'cancel', origin: BookingOrigin | undefined): void {
    this.changes.add(
      1,
      origin === undefined
        ? { change, origin: 'form' }
        : { change, origin: 'assistant', edited: String(origin.edited) },
    );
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
