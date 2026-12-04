import { type ReactNode, type SubmitEvent, useRef, useState } from 'react';
import {
  type Appointment,
  type bookingDurations,
  type ChangeAppointmentRequest,
  normalisePhone,
} from '../../../shared/appointment.js';
import type { Workplace } from '../../../shared/workplace.js';
import { CloseMark } from '../../common/brand.js';
import { Agenda } from '../agenda/agenda-page.js';
import { type Target, useIsDesktop } from '../agenda/use-agenda.js';
import type { ChangeOutcome, SaveOutcome } from './api.js';
import type { Fields } from './fields.js';
import { formatPhone, formDay } from './format.js';
import { NotConfirmedSheet, OverlapSheet, SessionEndedSheet } from './sheets.js';

export type FormPhase =
  | { name: 'editing' }
  /** A send in flight; the screen it was sent from stays up, its buttons disabled. */
  | { name: 'saving'; over: FormPhase }
  | { name: 'overlap'; collisions: Appointment[] }
  | { name: 'saved'; appointment: Appointment }
  | { name: 'not-confirmed'; overlapConfirmed: boolean }
  | { name: 'signed-out' };

type Outcome = SaveOutcome | ChangeOutcome;

/** An outcome that means the appointment is stored. */
export type Stored = Extract<Outcome, { appointment: Appointment }>;

/** The body both forms send, from what was typed. */
export function requestOf(fields: Fields, overlapConfirmed: boolean): ChangeAppointmentRequest {
  return {
    patientName: fields.patientName,
    patientPhone: normalisePhone(fields.patientPhone) ?? null,
    workplaceId: fields.workplaceId ?? '',
    localDate: fields.day,
    localStart: fields.localStart,
    durationMinutes: fields.durationMinutes as (typeof bookingDurations)[number],
    overlapConfirmed,
  };
}

/**
 * A form's save, one at a time. An overlap, an unconfirmed save and an ended session each show
 * their sheet over the form; a refused one returns to the form with "Não foi possível salvar" and
 * runs `onRefused`; a stored one runs `onStored`, which may name the phase to show next.
 */
export function useFormSend({
  save,
  onStored,
  onRefused = () => undefined,
}: {
  save: (overlapConfirmed: boolean) => Promise<Outcome>;
  onStored: (outcome: Stored) => FormPhase | undefined;
  onRefused?: () => void;
}) {
  const [phase, setPhase] = useState<FormPhase>({ name: 'editing' });
  const [refused, setRefused] = useState(false);
  // A double tap reaches the handler twice before the disabled state renders.
  const sending = useRef(false);

  async function send(overlapConfirmed: boolean) {
    if (sending.current) {
      return;
    }
    sending.current = true;
    setRefused(false);
    setPhase((current) => ({
      name: 'saving',
      over: current.name === 'saving' ? current.over : current,
    }));
    const outcome = await save(overlapConfirmed);
    sending.current = false;
    switch (outcome.kind) {
      case 'overlap':
        setPhase({ name: 'overlap', collisions: outcome.collisions });
        return;
      case 'signed-out':
        setPhase({ name: 'signed-out' });
        return;
      case 'not-confirmed':
        setPhase({ name: 'not-confirmed', overlapConfirmed });
        return;
      case 'refused':
        setRefused(true);
        setPhase({ name: 'editing' });
        onRefused();
        return;
      default: {
        const next = onStored(outcome);
        if (next !== undefined) {
          setPhase(next);
        }
      }
    }
  }

  return {
    saving: phase.name === 'saving',
    /** The phase on screen: while saving, the one the save was sent from. */
    shown: phase.name === 'saving' ? phase.over : phase,
    refused,
    send: (overlapConfirmed: boolean) => void send(overlapConfirmed),
    /** Validates first; nothing is sent while a save is in flight or a field is wrong. */
    submit: (event: SubmitEvent, valid: () => boolean) => {
      event.preventDefault();
      if (!sending.current && valid()) {
        void send(false);
      }
    },
    back: () => {
      setPhase({ name: 'editing' });
    },
  };
}

export type FormSend = ReturnType<typeof useFormSend>;

/**
 * Nova consulta and Editar consulta around their fields: full screen on the phone, a dialog over
 * the agenda on the desktop; a sheet shows over a compact copy of the form.
 */
export function FormShell({
  titleId,
  title,
  backdrop,
  form,
  today,
  workplaces,
  send,
  returnTo,
  savedSheet,
  summary,
  submitLabel,
  onClose,
  onSubmit,
  children,
}: {
  titleId: string;
  title: string;
  /** The agenda page behind the dialog on the desktop. */
  backdrop: Target;
  form: Fields;
  today: string;
  /** Every workplace, archived ones included: an overlap may be at an archived place. */
  workplaces: Map<string, Workplace>;
  send: FormSend;
  /** Where Entrar returns after the session ended. */
  returnTo: string;
  savedSheet?: (appointment: Appointment) => ReactNode;
  summary: string | null;
  submitLabel: string;
  onClose: () => void;
  onSubmit: (event: SubmitEvent) => void;
  /** The fields. */
  children: ReactNode;
}) {
  const desktop = useIsDesktop();
  const { shown, saving } = send;

  let sheet: ReactNode = null;
  if (shown.name === 'overlap') {
    sheet = (
      <OverlapSheet
        collisions={shown.collisions}
        workplaces={workplaces}
        busy={saving}
        onConfirm={() => {
          send.send(true);
        }}
        onBack={send.back}
      />
    );
  } else if (shown.name === 'saved') {
    sheet = savedSheet?.(shown.appointment) ?? null;
  } else if (shown.name === 'not-confirmed') {
    const again = shown.overlapConfirmed;
    sheet = (
      <NotConfirmedSheet
        busy={saving}
        onRetry={() => {
          send.send(again);
        }}
        onBack={send.back}
      />
    );
  } else if (shown.name === 'signed-out') {
    sheet = <SessionEndedSheet returnTo={returnTo} />;
  }

  return (
    <div className="booking">
      {desktop ? (
        <div className="booking__backdrop" aria-hidden="true" inert>
          <Agenda target={backdrop} />
        </div>
      ) : null}
      <div className={sheet === null ? 'booking__layer' : 'booking__layer booking__layer--sheet'}>
        {sheet === null ? (
          <form
            className="booking__form"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onSubmit={onSubmit}
            noValidate
          >
            <div className="booking__fields">
              <div className="booking__head">
                <h1 id={titleId} className="booking__title">
                  {title}
                </h1>
                <button
                  type="button"
                  className="booking__close"
                  aria-label="Fechar"
                  onClick={onClose}
                >
                  <CloseMark />
                </button>
              </div>
              {children}
            </div>

            <div className="booking__footer">
              {summary === null ? null : <p className="booking__summary">{summary}</p>}
              {send.refused ? (
                <p role="alert" className="error booking__refused">
                  Não foi possível salvar. Confira os campos.
                </p>
              ) : null}
              <button type="submit" className="button button--primary" disabled={saving}>
                {submitLabel}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="booking__compact" aria-hidden="true">
              <p className="booking__title">{title}</p>
              <div className="booking__box">{form.patientName}</div>
              <div className="booking__box">
                {normalisePhone(form.patientPhone)
                  ? formatPhone(form.patientPhone.replace(/\D/g, ''))
                  : ''}
              </div>
              <div className="booking__box">
                {formDay(form.day, today)} · {form.localStart} · {form.durationMinutes} min
              </div>
            </div>
            <div className="booking__dim" />
            {sheet}
          </>
        )}
      </div>
    </div>
  );
}
