import { type ReactNode, type SubmitEvent, useState } from 'react';
import {
  type Appointment,
  type bookingDurations,
  type ChangeAppointmentRequest,
  normalisePhone,
} from '../../../shared/appointment.js';
import type { Workplace } from '../../../shared/workplace.js';
import type { ChangeOutcome } from '../../common/appointments.js';
import { useShowBackdrop } from '../../common/backdrop.js';
import { CloseMark } from '../../common/brand.js';
import { formatPhone, formDay } from '../../common/format.js';
import { NotConfirmedSheet, OverlapSheet, SessionEndedSheet } from '../../common/sheets.js';
import { useSingleFlight } from '../../common/single-flight.js';
import { Button, errorClass } from '../../common/ui.js';
import type { SaveOutcome } from './api.js';
import type { Fields } from './fields.js';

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
  const once = useSingleFlight();

  async function sendOnce(overlapConfirmed: boolean) {
    setRefused(false);
    setPhase((current) => ({
      name: 'saving',
      over: current.name === 'saving' ? current.over : current,
    }));
    const outcome = await save(overlapConfirmed);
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

  function send(overlapConfirmed: boolean) {
    void once(() => sendOnce(overlapConfirmed));
  }

  return {
    saving: phase.name === 'saving',
    /** The phase on screen: while saving, the one the save was sent from. */
    shown: phase.name === 'saving' ? phase.over : phase,
    refused,
    send,
    /** Validates first; nothing is sent while a save is in flight or a field is wrong. */
    submit: (event: SubmitEvent, valid: () => boolean) => {
      event.preventDefault();
      if (valid()) {
        send(false);
      }
    },
    back: () => {
      setPhase({ name: 'editing' });
    },
  };
}

export type FormSend = ReturnType<typeof useFormSend>;

/** A field of the form summed up behind a sheet on the phone. */
const boxClass =
  'box-border flex min-h-13 items-center rounded-18 border-1.5 border-border bg-white px-4 text-17';

/**
 * Nova consulta and Editar consulta around their fields: full screen on the phone, a dialog over
 * the agenda on the desktop; a sheet shows over a compact copy of the form.
 */
export function FormShell({
  titleId,
  title,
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
  banner,
  cover,
  children,
}: {
  titleId: string;
  title: string;
  form: Fields;
  today: string;
  /** Every workplace, archived ones included: an overlap may be at an archived place. */
  workplaces: Map<string, Workplace>;
  send: FormSend;
  /** Where Entrar returns after the session ended. */
  returnTo: string;
  savedSheet?: (appointment: Appointment) => ReactNode;
  summary: ReactNode;
  submitLabel: string;
  onClose: () => void;
  onSubmit: (event: SubmitEvent) => void;
  /** Above the fields: the assistant's banner on a form it filled (capture 08). */
  banner?: ReactNode;
  /**
   * A sheet the dentist answers before the form: over the form, dimmed, on the phone; alone over
   * the agenda on the desktop (captures 09 and 27).
   */
  cover?: ReactNode;
  /** The fields. */
  children: ReactNode;
}) {
  useShowBackdrop();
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

  const covered = sheet === null && cover !== undefined;
  // One declaration, so lint reads every class it can hold (AD-046).
  const layerClass =
    sheet !== null
      ? 'relative min-h-dvh md:fixed md:inset-0 md:box-border md:flex md:min-h-0 md:items-center md:justify-center md:overflow-y-auto md:bg-scrim md:p-8'
      : 'md:fixed md:inset-0 md:box-border md:flex md:min-h-0 md:items-center md:justify-center md:overflow-y-auto md:bg-scrim md:p-8';
  // On the desktop a covering sheet stands alone over the agenda, the form hidden behind it.
  const formClass = covered
    ? 'box-border flex min-h-dvh flex-col justify-between gap-6 bg-lavender px-5 pt-4 pb-6 md:m-auto md:hidden md:min-h-0 md:w-120 md:max-w-full md:rounded-32 md:shadow-sheet'
    : 'box-border flex min-h-dvh flex-col justify-between gap-6 bg-lavender px-5 pt-4 pb-6 md:m-auto md:min-h-0 md:w-120 md:max-w-full md:rounded-32 md:shadow-sheet';

  return (
    <div className={layerClass}>
      {sheet === null ? (
        <form
          className={formClass}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-hidden={covered ? true : undefined}
          inert={covered}
          onSubmit={onSubmit}
          noValidate
        >
          <div className="flex flex-col gap-4">
            <div className="flex min-h-11 items-center justify-between">
              <h1 id={titleId} className="m-0 font-title text-26 font-semibold">
                {title}
              </h1>
              <button
                type="button"
                className="flex size-11 cursor-pointer items-center justify-center rounded-22 border-none bg-white text-indigo"
                aria-label="Fechar"
                onClick={onClose}
              >
                <CloseMark />
              </button>
            </div>
            {banner}
            {children}
          </div>

          <div className="flex flex-col gap-2">
            {summary === null || summary === undefined ? null : (
              <p className="text-center text-14 text-muted" data-testid="form-summary">
                {summary}
              </p>
            )}
            {send.refused ? (
              <p role="alert" className={`${errorClass} text-center`}>
                Não foi possível salvar. Confira os campos.
              </p>
            ) : null}
            <Button variant="primary" type="submit" disabled={saving}>
              {submitLabel}
            </Button>
          </div>
        </form>
      ) : null}
      {covered ? cover : null}
      {sheet === null ? null : (
        <>
          <div className="flex flex-col gap-3.5 px-5 py-4 md:hidden" aria-hidden="true">
            <p className="m-0 flex min-h-11 items-center font-title text-26 font-semibold">
              {title}
            </p>
            <div className={boxClass}>{form.patientName}</div>
            <div className={boxClass}>
              {normalisePhone(form.patientPhone)
                ? formatPhone(form.patientPhone.replace(/\D/g, ''))
                : ''}
            </div>
            <div className={boxClass}>
              {formDay(form.day, today)} · {form.localStart} · {form.durationMinutes} min
            </div>
          </div>
          <div className="fixed inset-0 bg-scrim md:hidden" />
          {sheet}
        </>
      )}
    </div>
  );
}
