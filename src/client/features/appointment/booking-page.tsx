import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { v7 as uuidv7 } from 'uuid';
import { todayIn } from '../../../shared/local-date.js';
import './appointment.css';
import type { Workplace } from '../../../shared/workplace.js';
import { agendaPath, editPath } from '../agenda/rules.js';
import type { Target } from '../agenda/use-agenda.js';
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
import { AlreadySavedSheet } from './sheets.js';
import {
  clearDraft,
  type Draft,
  readDraft,
  readLastWorkplace,
  writeDraft,
  writeLastWorkplace,
} from './draft.js';
import { AppointmentFields, type Errors, validate } from './fields.js';
import { FormShell, requestOf, useFormSend } from './form-shell.js';
import { shortDate, summaryLine } from './format.js';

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

  const send = useFormSend({
    save: (overlapConfirmed) =>
      saveBooking({ submissionId: form.submissionId, ...requestOf(form, overlapConfirmed) }),
    onStored: (outcome) => {
      clearDraft();
      writeLastWorkplace(outcome.appointment.workplaceId);
      void queryClient.invalidateQueries({ queryKey: APPOINTMENTS_KEY });
      if (outcome.kind === 'repeated') {
        return { name: 'saved', appointment: outcome.appointment };
      }
      void navigate(agendaPath(outcome.appointment.localDate, today));
      return undefined;
    },
  });

  return (
    <FormShell
      titleId="nova-consulta"
      title="Nova consulta"
      backdrop={backdropOf(origin)}
      form={form}
      today={today}
      workplaces={byId}
      send={send}
      returnTo="/agendar"
      savedSheet={(appointment) => (
        <AlreadySavedSheet
          appointment={appointment}
          workplace={byId.get(appointment.workplaceId)}
          today={today}
          onShow={() => void navigate(agendaPath(appointment.localDate, today))}
          onCorrect={() => void navigate(editPath(appointment))}
        />
      )}
      summary={summaryLine({
        day: form.day,
        today,
        start: form.localStart,
        minutes: form.durationMinutes,
        workplace: workplace?.name,
      })}
      submitLabel="Salvar"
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
        places={active}
        otherDay={shortDate}
        onChange={change}
      />
    </FormShell>
  );
}
