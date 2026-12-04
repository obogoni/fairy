import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import type { Appointment, AppointmentStatus } from '../../../shared/appointment.js';
import { signedOut } from '../tenant/api.js';
import { changeStatus, storeChanged } from './api.js';

/** One tap: which appointment, to which status, and whether an overlap was confirmed. */
export interface Tap {
  id: string;
  status: AppointmentStatus;
  overlapConfirmed: boolean;
}

export type TapState =
  | { name: 'idle' }
  /** Sent, no answer yet; `failed` when it is a "Tentar de novo". */
  | { name: 'sending'; tap: Tap; failed: boolean }
  | { name: 'failed'; tap: Tap }
  | { name: 'overlap'; tap: Tap; collisions: Appointment[] };

/**
 * A one-tap change ("Cancelar consulta", "Desfazer", "Faltou", "Desfazer falta"). Saved, the
 * agenda in memory is updated and `onSaved` runs; an overlap waits for "Salvar mesmo assim"; a
 * failure leaves the screen as it was, ready to send the same change again; a `401` shows Entrar,
 * which returns to this screen with the change not sent.
 */
export function useStatusChange(onSaved: (appointment: Appointment) => void) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<TapState>({ name: 'idle' });
  // A double tap reaches the handler twice before the disabled state renders.
  const sending = useRef(false);

  async function send(tap: Tap, failed = false) {
    if (sending.current) {
      return;
    }
    sending.current = true;
    setState({ name: 'sending', tap, failed });
    const outcome = await changeStatus(tap.id, tap.status, tap.overlapConfirmed);
    sending.current = false;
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
      case 'failed':
        setState({ name: 'failed', tap });
    }
  }

  return {
    state,
    busy: state.name === 'sending',
    /** True while "Não conseguimos confirmar" is shown. */
    failed: state.name === 'failed' || (state.name === 'sending' && state.failed),
    send: (tap: Tap) => void send(tap),
    retry: () => {
      if (state.name === 'failed') {
        void send(state.tap, true);
      }
    },
    confirmOverlap: () => {
      if (state.name === 'overlap') {
        void send({ ...state.tap, overlapConfirmed: true });
      }
    },
    dismiss: () => {
      setState({ name: 'idle' });
    },
  };
}
