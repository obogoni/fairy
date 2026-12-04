import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import type { Appointment } from '../../../shared/appointment.js';
import { parseDay, todayIn } from '../../../shared/local-date.js';
import './appointment.css';
import type { Workplace } from '../../../shared/workplace.js';
import { readAppointments } from '../agenda/api.js';
import { appointmentPath, editPath } from '../agenda/rules.js';
import { fetchSession, SESSION_KEY } from '../tenant/api.js';
import {
  activeOnly,
  ALL_WORKPLACES_KEY,
  fetchAllWorkplaces,
  fetchSettings,
  SETTINGS_KEY,
  WORKPLACES_KEY,
} from '../workplace/api.js';
import { LoadState } from '../workplace/load-state.js';
import { APPOINTMENTS_KEY, rangeKey, saveChange, storeChanged } from './api.js';
import { clearEditDraft, readEditDraft, writeEditDraft } from './draft.js';
import { AppointmentFields, type Errors, type Fields, validate } from './fields.js';
import { FormShell, requestOf, useFormSend } from './form-shell.js';
import { changeLine, editDay, formatPhone } from './format.js';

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
    queryKey: rangeKey(dia ?? '', dia ?? ''),
    queryFn: () => readAppointments(dia ?? '', dia ?? ''),
    enabled: dia !== undefined,
  });
  const tenantId = session.data?.tenantId;
  // Once found, the appointment stays the one edited: a save moves it out of this day's read
  // before the address changes.
  const [kept, setKept] = useState<Appointment | undefined>(undefined);
  const [recheck, setRecheck] = useState(false);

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
  const current = day.data.find((a) => a.id === id && a.localDate === dia);
  const stored = kept ?? current;
  if (kept === undefined && stored !== undefined) {
    setKept(stored);
  }
  // A save refused because the appointment changed elsewhere reads the day again: no longer
  // scheduled there, it returns to its screen, which shows it as it is now.
  if (stored?.status !== 'scheduled' || (recheck && current?.status !== 'scheduled')) {
    return <Navigate to={back} replace />;
  }
  return (
    <EditForm
      key={stored.id}
      tenantId={tenantId}
      today={todayIn(settings.data.timeZone)}
      stored={stored}
      workplaces={workplaces.data}
      onRecheck={setRecheck}
    />
  );
}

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
  onRecheck,
}: {
  tenantId: string;
  today: string;
  stored: Appointment;
  /** Every workplace, archived ones included. */
  workplaces: Workplace[];
  /** On while a refused save's answer is shown: the page then checks the day read again. */
  onRecheck: (on: boolean) => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const initial = fieldsOf(stored);
  const [form, setForm] = useState<Fields>(
    () => readEditDraft(tenantId, stored.id)?.fields ?? initial,
  );
  const [errors, setErrors] = useState<Errors>({});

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

  const send = useFormSend({
    save: (overlapConfirmed) => {
      onRecheck(false);
      return saveChange(stored.id, requestOf(form, overlapConfirmed));
    },
    onStored: (outcome) => {
      clearEditDraft();
      storeChanged(queryClient, outcome.appointment);
      void navigate(appointmentPath(outcome.appointment));
      return undefined;
    },
    // The appointment or the chosen place changed elsewhere: both are read again.
    onRefused: () => {
      void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
      void queryClient.invalidateQueries({ queryKey: WORKPLACES_KEY });
      onRecheck(true);
    },
  });

  return (
    <FormShell
      titleId="editar-consulta"
      title="Editar consulta"
      backdrop={{ view: 'semana', de: stored.localDate }}
      form={form}
      today={today}
      workplaces={byId}
      send={send}
      returnTo={editPath(stored)}
      summary={changeLine(
        { day: stored.localDate, start: stored.localStart, workplaceId: stored.workplaceId },
        { day: form.day, start: form.localStart, workplaceId: form.workplaceId },
        workplace?.name,
      )}
      submitLabel="Salvar alterações"
      onClose={close}
      onSubmit={(event) => {
        send.submit(event, () => {
          const found = validate(form, workplace);
          setErrors(found);
          return Object.keys(found).length === 0;
        });
      }}
    >
      <AppointmentFields
        fields={form}
        errors={errors}
        today={today}
        places={places}
        otherDay={editDay}
        onChange={change}
      />
    </FormShell>
  );
}
