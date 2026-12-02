import type { Appointment, OverlapProblem } from '../../../shared/appointment.js';
import { ProblemException } from '../../common/problem.exception.js';

/** `409 overlap` with the appointments the booking intersects (door 3); the filter renders it. */
export class OverlapException extends ProblemException {
  constructor(readonly collisions: Appointment[]) {
    super(409, 'overlap', 'Overlaps other appointments');
  }

  override toProblem(): OverlapProblem {
    return { type: 'overlap', title: this.title, status: this.status, collisions: this.collisions };
  }
}
