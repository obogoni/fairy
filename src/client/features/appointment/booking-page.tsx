import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { v7 as uuidv7 } from 'uuid';
import { todayIn } from '../../../shared/local-date.js';
import './appointment.css';
import type { Workplace } from '../../../shared/workplace.js';
import { APPOINTMENTS_KEY } from '../../common/appointments.js';
import { shortDate, summaryLine } from '../../common/format.js';
import { agendaPath, editPath, originOf } from '../../common/paths.js';
import { LoadState } from '../../common/reads.js';
import { sessionQuery } from '../../common/session.js';
import { settingsQuery } from '../../common/settings.js';
import { AlreadySavedSheet } from '../../common/sheets.js';
import { activeOnly, allWorkplacesQuery } from '../../common/workplaces.js';
import { saveBooking } from './api.js';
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

/**
 * Nova consulta at `/agendar` (captures 09 and 27): full screen on the phone, a dialog over the
 * agenda on the desktop, which the route draws behind it.
 */
export function BookingPage() {
  const location = useLocation();
  const session = useQuery(sessionQuery());
  // Every workplace: an overlap or a stored booking may be at an archived place.
  const workplaces = useQuery(allWorkplacesQuery());
  const settings = useQuery(settingsQuery());
  const tenantId = session.data?.tenantId;

  if (
    workplaces.data === undefined ||
    settings.data === undefined ||
    tenantId === undefined ||
    tenantId === null
  ) {
    return <LoadState reads={[session, workplaces, settings]} />;
  }

  return (
    <BookingForm
      tenantId={tenantId}
      today={todayIn(settings.data.timeZone)}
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
