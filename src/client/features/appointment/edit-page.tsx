import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { type Appointment, bookingDurations, normalisePhone } from '../../../shared/appointment.js';
import { parseDay, todayIn } from '../../../shared/local-date.js';
import './appointment.css';
import type { Workplace } from '../../../shared/workplace.js';
import { CloseMark } from '../../common/brand.js';
import { readAppointments } from '../agenda/api.js';
import { Agenda } from '../agenda/agenda-page.js';
import { appointmentPath, editPath } from '../agenda/rules.js';
import { useIsDesktop } from '../agenda/use-agenda.js';
import { fetchSession, SESSION_KEY } from '../tenant/api.js';
import {
  activeOnly,
  ALL_WORKPLACES_KEY,
  fetchAllWorkplaces,
  fetchSettings,
  SETTINGS_KEY,
} from '../workplace/api.js';
import { LoadState } from '../workplace/load-state.js';
import { APPOINTMENTS_KEY, saveChange, storeChanged } from './api.js';
import { clearEditDraft, readEditDraft, writeEditDraft } from './draft.js';
import { AppointmentFields, type Errors, type Fields, validate } from './fields.js';
import { changeLine, editDay, formatPhone, formDay } from './format.js';
import { NotConfirmedSheet, OverlapSheet, SessionEndedSheet } from './sheets.js';

/**
 * Editar consulta at `/consulta/<id>/editar?dia=` (captures 14 and 28): "Mover para outro horário"
 * and "Corrigir nome, telefone ou duração" both open it. Full screen on the phone, a dialog over
 * the agenda on the desktop. Only a scheduled appointment is edited; anything else returns to its
 * screen.
 */
export function EditPage() {
  const params = useParams();
  const [search] = useSearchParams();
  const id = params.id ?? '';
  const dia = parseDay(search.get('dia'));
  const session = useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession });
  const workplaces = useQuery({ queryKey: ALL_WORKPLACES_KEY, queryFn: fetchAllWorkplaces });
  const settings = useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchSettings });
  const day = useQuery({
    queryKey: [...APPOINTMENTS_KEY, dia, dia],
    queryFn: () => readAppointments(dia ?? '', dia ?? ''),
    enabled: dia !== undefined,
  });
  const tenantId = session.data?.tenantId;
  // Once found, the appointment stays the one edited: a save moves it out of this day's read
  // before the address changes.
  const [kept, setKept] = useState<Appointment | undefined>(undefined);

  const back = `/consulta/${id}?dia=${dia ?? ''}`;
  if (dia === undefined) {
    return <Navigate to={back} replace />;
  }
  if (
    workplaces.data === undefined ||
    settings.data === undefined ||
    day.data === undefined ||
    tenantId === undefined ||
    tenantId === null
  ) {
    return (
      <LoadState
        failed={workplaces.isError || settings.isError || day.isError}
        onRetry={() => {
          void workplaces.refetch();
          void settings.refetch();
          void day.refetch();
        }}
      />
    );
  }
  const stored = kept ?? day.data.find((a) => a.id === id && a.localDate === dia);
  if (kept === undefined && stored !== undefined) {
    setKept(stored);
  }
  if (stored?.status !== 'scheduled') {
    return <Navigate to={back} replace />;
  }
  return (
    <EditForm
      key={stored.id}
      tenantId={tenantId}
      today={todayIn(settings.data.timeZone)}
      stored={stored}
      workplaces={workplaces.data}
    />
  );
}

type Phase =
  | { name: 'editing' }
  /** A send in flight; the screen it was sent from stays up, its buttons disabled. */
  | { name: 'saving'; over: Phase }
  | { name: 'overlap'; collisions: Appointment[] }
  | { name: 'not-confirmed'; overlapConfirmed: boolean }
  | { name: 'signed-out' };

function fieldsOf(appointment: Appointment): Fields {
  return {
    patientName: appointment.patientName,
    patientPhone: appointment.patientPhone === null ? '' : formatPhone(appointment.patientPhone),
    day: appointment.localDate,
    localStart: appointment.localStart,
    durationMinutes: appointment.durationMinutes,
    workplaceId: appointment.workplaceId,
  };
}

function same(a: Fields, b: Fields): boolean {
  return (Object.keys(a) as (keyof Fields)[]).every((key) => a[key] === b[key]);
}

function EditForm({
  tenantId,
  today,
  stored,
  workplaces,
}: {
  tenantId: string;
  today: string;
  stored: Appointment;
  /** Every workplace, archived ones included. */
  workplaces: Workplace[];
}) {
  const navigate = useNavigate();
  const desktop = useIsDesktop();
  const queryClient = useQueryClient();
  const initial = fieldsOf(stored);
  const [form, setForm] = useState<Fields>(
    () => readEditDraft(tenantId, stored.id)?.fields ?? initial,
  );
  const [errors, setErrors] = useState<Errors>({});
  const [phase, setPhase] = useState<Phase>({ name: 'editing' });
  // A double tap reaches the handler twice before the disabled state renders.
  const sending = useRef(false);

  useEffect(() => {
    if (same(form, fieldsOf(stored))) {
      clearEditDraft();
    } else {
      writeEditDraft({ tenantId, appointmentId: stored.id, fields: form });
    }
  }, [form, stored, tenantId]);

  const byId = new Map(workplaces.map((w) => [w.id, w]));
  // The active places in creation order; the stored place stays offered while it is chosen, even
  // archived (AC 12).
  const places = activeOnly(workplaces);
  const storedPlace = byId.get(stored.workplaceId);
  if (
    storedPlace !== undefined &&
    storedPlace.archivedAt !== null &&
    form.workplaceId === storedPlace.id
  ) {
    places.push(storedPlace);
  }
  const workplace = places.find((w) => w.id === form.workplaceId);

  function change(patch: Partial<Fields>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function close() {
    clearEditDraft();
    void navigate(appointmentPath(stored));
  }

  async function send(overlapConfirmed: boolean) {
    if (sending.current) {
      return;
    }
    sending.current = true;
    setPhase((current) => ({
      name: 'saving',
      over: current.name === 'saving' ? current.over : current,
    }));
    const outcome = await saveChange(stored.id, {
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
      case 'saved':
        clearEditDraft();
        storeChanged(queryClient, outcome.appointment);
        void navigate(appointmentPath(outcome.appointment));
        return;
      case 'overlap':
        setPhase({ name: 'overlap', collisions: outcome.collisions });
        return;
      case 'signed-out':
        setPhase({ name: 'signed-out' });
        return;
      case 'failed':
        setPhase({ name: 'not-confirmed', overlapConfirmed });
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
  const line = changeLine(
    { day: stored.localDate, start: stored.localStart, workplaceId: stored.workplaceId },
    { day: form.day, start: form.localStart, workplaceId: form.workplaceId },
    workplace?.name,
  );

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
    sheet = <SessionEndedSheet returnTo={editPath(stored)} />;
  }

  return (
    <div className="booking">
      {desktop ? (
        <div className="booking__backdrop" aria-hidden="true" inert>
          <Agenda target={{ view: 'semana', de: stored.localDate }} />
        </div>
      ) : null}
      <div className={sheet === null ? 'booking__layer' : 'booking__layer booking__layer--sheet'}>
        {sheet === null ? (
          <form
            className="booking__form"
            role="dialog"
            aria-modal="true"
            aria-labelledby="editar-consulta"
            onSubmit={submit}
            noValidate
          >
            <div className="booking__fields">
              <div className="booking__head">
                <h1 id="editar-consulta" className="booking__title">
                  Editar consulta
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
                places={places}
                otherDay={editDay}
                onChange={change}
              />
            </div>

            <div className="booking__footer">
              {line === null ? null : <p className="booking__summary">{line}</p>}
              <button type="submit" className="button button--primary" disabled={saving}>
                Salvar alterações
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="booking__compact" aria-hidden="true">
              <p className="booking__title">Editar consulta</p>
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
