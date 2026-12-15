import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import type { Appointment } from '../../../shared/appointment.js';
import { parseDay, todayIn } from '../../../shared/local-date.js';
import './appointment.css';
import type { Workplace } from '../../../shared/workplace.js';
import { APPOINTMENTS_KEY, appointmentsQuery, storeChanged } from '../../common/appointments.js';
import { useAssistant } from '../../common/assistant.js';
import { AssistantMark } from '../../common/brand.js';
import { changeLine, editDay, formatPhone } from '../../common/format.js';
import { appointmentPath, editPath, originOf } from '../../common/paths.js';
import { type MoveMark, moveMark, sameMove } from '../../common/proposal.js';
import { LoadState } from '../../common/reads.js';
import { sessionQuery } from '../../common/session.js';
import { settingsQuery } from '../../common/settings.js';
import { activeOnly, allWorkplacesQuery, WORKPLACES_KEY } from '../../common/workplaces.js';
import { saveChange } from './api.js';
import { clearEditDraft, readAnyEditDraft, readEditDraft, writeEditDraft } from './draft.js';
import { UnsavedSheet } from './unsaved-sheet.js';
import { edited } from './proposal.js';
import { AppointmentFields, type Errors, type Fields, validate } from './fields.js';
import { FormShell, requestOf, useFormSend } from './form-shell.js';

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
  const session = useQuery(sessionQuery());
  const workplaces = useQuery(allWorkplacesQuery());
  const settings = useQuery(settingsQuery());
  const day = useQuery({ ...appointmentsQuery(dia ?? '', dia ?? ''), enabled: dia !== undefined });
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
    return <LoadState reads={[session, workplaces, settings, day]} />;
  }
  const current = day.data.find((a) => a.id === id && a.localDate === dia);
  // Kept for this address only: the assistant can open another appointment's edit in place.
  const held = kept?.id === id ? kept : undefined;
  const stored = held ?? current;
  if (held === undefined && stored !== undefined) {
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

/** The edit form filled with the assistant's move (MC-28). */
function fieldsOfMove(mark: MoveMark): Fields {
  return {
    patientName: mark.patientName,
    patientPhone: mark.patientPhone === null ? '' : formatPhone(mark.patientPhone),
    day: mark.localDate,
    localStart: mark.localStart,
    durationMinutes: mark.durationMinutes,
    workplaceId: mark.workplaceId,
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
  const location = useLocation();
  const queryClient = useQueryClient();
  const assistant = useAssistant();
  const initial = fieldsOf(stored);
  /** A move on its way, for this or another appointment; read once, as the form opens. */
  const [handed] = useState(() => moveMark(assistant.handoff));
  /**
   * Another edit typed in the tab that the move would replace: it shows on its own form with the
   * sheet, and the dentist chooses (MC-32). An edit kept before its day was stored cannot be
   * opened, and is left as any other edit leaves it.
   */
  const [pending] = useState(() => {
    const draft = handed === undefined ? undefined : readAnyEditDraft(tenantId);
    const ours = draft?.appointmentId === stored.id;
    return draft !== undefined &&
      !sameMove(draft.proposal, handed) &&
      (ours || draft.appointmentDay !== undefined)
      ? draft
      : undefined;
  });
  const elsewhere = pending !== undefined && pending.appointmentId !== stored.id;
  const [asking, setAsking] = useState(pending !== undefined && !elsewhere);
  /** The move handed to this form, when it is this appointment's and nothing is asked first. */
  /**
   * The tab's edit already came from this very move ("Abrir consulta" after "Ver conversa"): it
   * opens as the dentist left it, as Nova consulta does (MC-29).
   */
  const [asLeft] = useState(
    () => handed !== undefined && sameMove(readEditDraft(tenantId, stored.id)?.proposal, handed),
  );
  const offered =
    pending === undefined && !asLeft && handed?.appointmentId === stored.id ? handed : undefined;
  /** The move this edit started from: the one handed now, or the one the tab's edit keeps. */
  const [mark, setMark] = useState(() => offered ?? readEditDraft(tenantId, stored.id)?.proposal);
  const [form, setForm] = useState<Fields>(() =>
    offered === undefined
      ? (readEditDraft(tenantId, stored.id)?.fields ?? initial)
      : fieldsOfMove(offered),
  );
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (elsewhere) {
      // That edit is another appointment's: it is shown on its own form, never dropped here.
      return;
    }
    if (mark === undefined && same(form, fieldsOf(stored))) {
      clearEditDraft();
    } else {
      writeEditDraft({
        tenantId,
        appointmentId: stored.id,
        appointmentDay: stored.localDate,
        fields: form,
        ...(mark === undefined ? {} : { proposal: mark }),
      });
    }
  }, [elsewhere, form, mark, stored, tenantId]);

  useEffect(() => {
    if (elsewhere && pending.appointmentDay !== undefined) {
      void navigate(editPath({ id: pending.appointmentId, localDate: pending.appointmentDay }), {
        replace: true,
        state: location.state as unknown,
      });
    }
  }, [elsewhere, location.state, navigate, pending]);

  // The move is in the form: it is no longer on its way.
  const { takeHandoff } = assistant;
  useEffect(() => {
    if (offered !== undefined || asLeft) {
      takeHandoff();
    }
  }, [asLeft, offered, takeHandoff]);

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
      return saveChange(stored.id, {
        ...requestOf(form, overlapConfirmed),
        // Only an edit that came from the assistant's move says so, with whether it changed.
        ...(mark === undefined
          ? {}
          : { origin: { kind: 'assistant', edited: edited(mark, form) } }),
      });
    },
    onStored: (outcome) => {
      clearEditDraft();
      if (mark !== undefined && sameMove(moveMark(assistant.conversation?.proposal), mark)) {
        // Its move is saved: the conversation that proposed it ends.
        assistant.end();
      }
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

  if (elsewhere) {
    // On its way to the other edit's own form.
    return null;
  }
  return (
    <FormShell
      titleId="editar-consulta"
      title="Editar consulta"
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
      cover={
        asking && handed !== undefined ? (
          <UnsavedSheet
            kind="edit"
            draft={form}
            today={today}
            place={workplace?.name}
            onSwitch={() => {
              setAsking(false);
              if (handed.appointmentId === stored.id) {
                setForm(fieldsOfMove(handed));
                setMark(handed);
                takeHandoff();
              } else {
                // The typed edit goes; the move opens on its own appointment's form.
                setMark(undefined);
                setForm(initial);
                clearEditDraft();
                void navigate(editPath({ id: handed.appointmentId, localDate: handed.fromDate }), {
                  replace: true,
                  state: location.state as unknown,
                });
              }
            }}
            onKeep={() => {
              // The move stays in the conversation, for "Abrir consulta" (MC-39).
              setAsking(false);
              takeHandoff();
            }}
          />
        ) : undefined
      }
      banner={
        mark === undefined ? undefined : (
          <div className="assisted">
            <AssistantMark />
            <p className="assisted__text">Remarcação pedida na mensagem. Confira e salve.</p>
            {sameMove(moveMark(assistant.conversation?.proposal), mark) ? (
              <button
                type="button"
                className="assisted__link"
                onClick={() => {
                  // The edit stays as it is, in the tab, for "Abrir consulta" (MC-29).
                  assistant.back(originOf(location.state), true);
                }}
              >
                Ver conversa
              </button>
            ) : null}
          </div>
        )
      }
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
