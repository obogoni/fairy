import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { v7 as uuidv7 } from 'uuid';
import { type Appointment, bookingDurations, normalisePhone } from '../../../shared/appointment.js';
import { todayIn } from '../../../shared/local-date.js';
import './appointment.css';
import type { Workplace } from '../../../shared/workplace.js';
import { CloseMark } from '../../common/brand.js';
import { Agenda } from '../agenda/agenda-page.js';
import { agendaPath, editPath } from '../agenda/rules.js';
import { type Target, useIsDesktop } from '../agenda/use-agenda.js';
import { fetchSession, SESSION_KEY } from '../tenant/api.js';
import {
  activeOnly,
  ALL_WORKPLACES_KEY,
  fetchAllWorkplaces,
  fetchSettings,
  SETTINGS_KEY,
} from '../workplace/api.js';
import { LoadState } from '../workplace/load-state.js';
import { APPOINTMENTS_KEY, saveBooking } from './api.js';
import { AlreadySavedSheet, NotConfirmedSheet, OverlapSheet, SessionEndedSheet } from './sheets.js';
import {
  clearDraft,
  type Draft,
  readDraft,
  readLastWorkplace,
  writeDraft,
  writeLastWorkplace,
} from './draft.js';
import { AppointmentFields, type Errors, validate } from './fields.js';
import { formatPhone, formDay, shortDate, summaryLine } from './format.js';

/** Where the form was opened from, when that is a path of this app; else the start page. */
function originOf(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && /^\/(?!\/)/.test(from) && !from.startsWith('/agendar')
    ? from
    : '/';
}

/** The agenda page behind the dialog: the week the form was opened from, else this week. */
function backdropOf(origin: string): Target {
  const url = new URL(origin, 'http://localhost');
  return url.pathname === '/semana'
    ? { view: 'semana', de: url.searchParams.get('de') }
    : { view: 'hoje' };
}

/** Nova consulta at `/agendar` (captures 09 and 27): full screen on the phone, a dialog over the agenda on the desktop. */
export function BookingPage() {
  const location = useLocation();
  const session = useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession });
  // Every workplace: an overlap or a stored booking may be at an archived place.
  const workplaces = useQuery({ queryKey: ALL_WORKPLACES_KEY, queryFn: fetchAllWorkplaces });
  const settings = useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchSettings });
  const today = settings.data === undefined ? undefined : todayIn(settings.data.timeZone);
  const tenantId = session.data?.tenantId;

  if (
    today === undefined ||
    workplaces.data === undefined ||
    settings.data === undefined ||
    tenantId === undefined ||
    tenantId === null
  ) {
    return (
      <LoadState
        failed={workplaces.isError || settings.isError}
        onRetry={() => {
          void workplaces.refetch();
          void settings.refetch();
        }}
      />
    );
  }

  return (
    <BookingForm
      tenantId={tenantId}
      today={today}
      origin={originOf(location.state)}
      workplaces={workplaces.data}
      defaultDuration={settings.data.defaultDurationMinutes}
    />
  );
}

type Phase =
  | { name: 'editing' }
  /** A send in flight; the screen it was sent from stays up, its buttons disabled. */
  | { name: 'saving'; over: Phase }
  | { name: 'overlap'; collisions: Appointment[] }
  | { name: 'saved'; appointment: Appointment }
  | { name: 'not-confirmed'; overlapConfirmed: boolean }
  | { name: 'signed-out' };

/** A draft worth keeping: something was typed. */
function typed(draft: Draft): boolean {
  return draft.patientName !== '' || draft.patientPhone !== '' || draft.localStart !== '';
}

function BookingForm({
  tenantId,
  today,
  origin,
  workplaces,
  defaultDuration,
}: {
  tenantId: string;
  today: string;
  /** The path and query the form was opened from: where "Fechar" returns. */
  origin: string;
  /** Every workplace, archived ones included; only the active ones are offered. */
  workplaces: Workplace[];
  defaultDuration: number;
}) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const queryClient = useQueryClient();
  const active = activeOnly(workplaces);
  const ids = new Set(active.map((w) => w.id));
  const [form, setForm] = useState<Draft>(() => {
    const first = active[0]?.id ?? null;
    const restored = readDraft(tenantId);
    if (restored !== undefined) {
      const kept = restored.workplaceId !== null && ids.has(restored.workplaceId);
      return { ...restored, workplaceId: kept ? restored.workplaceId : first };
    }
    const last = readLastWorkplace();
    return {
      tenantId,
      submissionId: uuidv7(),
      patientName: '',
      patientPhone: '',
      day: today,
      localStart: '',
      durationMinutes: defaultDuration,
      workplaceId: last !== null && ids.has(last) ? last : first,
    };
  });
  const [errors, setErrors] = useState<Errors>({});
  const [refused, setRefused] = useState(false);
  const [phase, setPhase] = useState<Phase>({ name: 'editing' });
  // A double tap reaches the handler twice before the disabled state renders.
  const sending = useRef(false);

  useEffect(() => {
    if (typed(form)) {
      writeDraft(form);
    } else {
      clearDraft();
    }
  }, [form]);

  const workplace = active.find((w) => w.id === form.workplaceId);
  const byId = new Map(workplaces.map((w) => [w.id, w]));

  function change(patch: Partial<Draft>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function close() {
    clearDraft();
    void navigate(origin);
  }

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
    const outcome = await saveBooking({
      submissionId: form.submissionId,
      patientName: form.patientName,
      patientPhone: normalisePhone(form.patientPhone) ?? null,
      workplaceId: form.workplaceId ?? '',
      localDate: form.day,
      localStart: form.localStart,
      durationMinutes: form.durationMinutes as (typeof bookingDurations)[number],
      overlapConfirmed,
    });
    sending.current = false;
    switch (outcome.kind) {
      case 'created':
      case 'repeated':
        clearDraft();
        writeLastWorkplace(outcome.appointment.workplaceId);
        void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
        if (outcome.kind === 'created') {
          void navigate(agendaPath(outcome.appointment.localDate, today));
        } else {
          setPhase({ name: 'saved', appointment: outcome.appointment });
        }
        return;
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
    }
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (sending.current) {
      return;
    }
    const found = validate(form, workplace);
    setErrors(found);
    if (Object.keys(found).length === 0) {
      void send(false);
    }
  }

  const saving = phase.name === 'saving';
  const shown = phase.name === 'saving' ? phase.over : phase;
  const summary = summaryLine({
    day: form.day,
    today,
    start: form.localStart,
    minutes: form.durationMinutes,
    workplace: workplace?.name,
  });

  let sheet = null;
  if (shown.name === 'overlap') {
    sheet = (
      <OverlapSheet
        collisions={shown.collisions}
        workplaces={byId}
        busy={saving}
        onConfirm={() => void send(true)}
        onBack={() => {
          setPhase({ name: 'editing' });
        }}
      />
    );
  } else if (shown.name === 'saved') {
    sheet = (
      <AlreadySavedSheet
        appointment={shown.appointment}
        workplace={byId.get(shown.appointment.workplaceId)}
        today={today}
        onShow={() => void navigate(agendaPath(shown.appointment.localDate, today))}
        onCorrect={() => void navigate(editPath(shown.appointment))}
      />
    );
  } else if (shown.name === 'not-confirmed') {
    const again = shown.overlapConfirmed;
    sheet = (
      <NotConfirmedSheet
        busy={saving}
        onRetry={() => void send(again)}
        onBack={() => {
          setPhase({ name: 'editing' });
        }}
      />
    );
  } else if (shown.name === 'signed-out') {
    sheet = <SessionEndedSheet returnTo="/agendar" />;
  }

  return (
    <div className="booking">
      {desktop ? (
        <div className="booking__backdrop" aria-hidden="true" inert>
          <Agenda target={backdropOf(origin)} />
        </div>
      ) : null}
      <div className={sheet === null ? 'booking__layer' : 'booking__layer booking__layer--sheet'}>
        {sheet === null ? (
          <form
            className="booking__form"
            role="dialog"
            aria-modal="true"
            aria-labelledby="nova-consulta"
            onSubmit={submit}
            noValidate
          >
            <div className="booking__fields">
              <div className="booking__head">
                <h1 id="nova-consulta" className="booking__title">
                  Nova consulta
                </h1>
                <button
                  type="button"
                  className="booking__close"
                  aria-label="Fechar"
                  onClick={close}
                >
                  <CloseMark />
                </button>
              </div>

              <AppointmentFields
                fields={form}
                errors={errors}
                today={today}
                places={active}
                otherDay={shortDate}
                onChange={change}
              />
            </div>

            <div className="booking__footer">
              {summary === null ? null : <p className="booking__summary">{summary}</p>}
              {refused ? (
                <p role="alert" className="error booking__refused">
                  Não foi possível salvar. Confira os campos.
                </p>
              ) : null}
              <button type="submit" className="button button--primary" disabled={saving}>
                Salvar
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="booking__compact" aria-hidden="true">
              <p className="booking__title">Nova consulta</p>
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
