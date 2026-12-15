import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { Appointment, AppointmentStatus, BookingOrigin } from '../../../shared/appointment.js';
import { APPOINTMENTS_KEY, changeAppointment, storeChanged } from '../../common/appointments.js';
import { signedOut } from '../../common/session.js';
import { useSingleFlight } from '../../common/single-flight.js';

/** One tap: which appointment, to which status, and whether an overlap was confirmed. */
export interface Tap {
  id: string;
  status: AppointmentStatus;
  overlapConfirmed: boolean;
  /** A tap the assistant proposed says so (MC-35). */
  origin?: BookingOrigin;
}

export type TapState =
  | { name: 'idle' }
  /** Sent, no answer yet; `failed` when it is a "Tentar de novo". */
  | { name: 'sending'; tap: Tap; failed: boolean }
  | { name: 'failed'; tap: Tap }
  /** Refused as it is: the appointment changed elsewhere, so it is read again and not resent. */
  | { name: 'refused' }
  | { name: 'overlap'; tap: Tap; collisions: Appointment[] };

/**
 * A one-tap change ("Cancelar consulta", "Desfazer", "Faltou", "Desfazer falta"). Saved, the
 * agenda in memory is updated and `onSaved` runs; an overlap waits for "Salvar mesmo assim"; an
 * unconfirmed change leaves the screen as it was, ready to send the same change again; a refused
 * one reads the appointments again and runs `onRefused`; a `401` shows Entrar, which returns to
 * this screen with the change not sent.
 */
export function useStatusChange(
  onSaved: (appointment: Appointment) => void,
  onRefused: () => void = () => undefined,
) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<TapState>({ name: 'idle' });
  const once = useSingleFlight();

  async function apply(tap: Tap, failed: boolean) {
    setState({ name: 'sending', tap, failed });
    const outcome = await changeAppointment(tap.id, {
      status: tap.status,
      overlapConfirmed: tap.overlapConfirmed,
      ...(tap.origin === undefined ? {} : { origin: tap.origin }),
    });
    switch (outcome.kind) {
      case 'saved':
        setState({ name: 'idle' });
        storeChanged(queryClient, outcome.appointment);
        onSaved(outcome.appointment);
        return;
      case 'overlap':
        setState({ name: 'overlap', tap, collisions: outcome.collisions });
        return;
      case 'signed-out':
        setState({ name: 'idle' });
        signedOut(queryClient);
        return;
      case 'refused':
        setState({ name: 'refused' });
        void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
        onRefused();
        return;
      case 'not-confirmed':
        setState({ name: 'failed', tap });
    }
  }

  function send(tap: Tap, failed = false) {
    void once(() => apply(tap, failed));
  }

  return {
    state,
    busy: state.name === 'sending',
    /** True while "Não conseguimos confirmar" is shown. */
    failed: state.name === 'failed' || (state.name === 'sending' && state.failed),
    /** True while "Esta consulta já tinha mudado" is shown. */
    refused: state.name === 'refused',
    send: (tap: Tap) => {
      send(tap);
    },
    retry: () => {
      if (state.name === 'failed') {
        send(state.tap, true);
      }
    },
    confirmOverlap: () => {
      if (state.name === 'overlap') {
        send({ ...state.tap, overlapConfirmed: true });
      }
    },
    dismiss: () => {
      setState({ name: 'idle' });
    },
  };
}
