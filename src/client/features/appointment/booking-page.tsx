import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { v7 as uuidv7 } from 'uuid';
import { todayIn } from '../../../shared/local-date.js';
import './appointment.css';
import type { Workplace } from '../../../shared/workplace.js';
import { APPOINTMENTS_KEY } from '../../common/appointments.js';
import { fromAssistant, useAssistant } from '../../common/assistant.js';
import { AssistantMark } from '../../common/brand.js';
import { dayName, editDay, summaryLine } from '../../common/format.js';
import { agendaPath, editPath, originOf } from '../../common/paths.js';
import { type ProposalMark, sameProposal } from '../../common/proposal.js';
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
import {
  originOf as bookingOrigin,
  proposalDraft,
  startForm,
  typed,
  unsavedLine,
} from './proposal.js';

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
      fromConversation={fromAssistant(location.state)}
      workplaces={workplaces.data}
      defaultDuration={settings.data.defaultDurationMinutes}
    />
  );
}

function BookingForm({
  tenantId,
  today,
  origin,
  fromConversation,
  workplaces,
  defaultDuration,
}: {
  tenantId: string;
  today: string;
  /** The path and query the form was opened from: where "Fechar" returns. */
  origin: string;
  /** Opened from the assistant's conversation: "Fechar" shows it again (AC 36, 39). */
  fromConversation: boolean;
  /** Every workplace, archived ones included; only the active ones are offered. */
  workplaces: Workplace[];
  defaultDuration: number;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const assistant = useAssistant();
  const active = activeOnly(workplaces);
  const ids = new Set(active.map((w) => w.id));
  /** The proposal handed to this form, if any; read once, as the form opens. */
  const [offered] = useState<ProposalMark | null>(assistant.handoff);
  const [start] = useState(() => startForm(readDraft(tenantId), offered ?? undefined));
  /** Another typed draft is in the tab and a proposal arrived: the dentist chooses (AC 26). */
  const [asking, setAsking] = useState(start.kind === 'ask');

  /** A draft whose place is no longer offered takes the first one, as a restored draft does. */
  function placed(draft: Draft): Draft {
    const kept = draft.workplaceId !== null && ids.has(draft.workplaceId);
    return { ...draft, workplaceId: kept ? draft.workplaceId : (active[0]?.id ?? null) };
  }

  const [form, setForm] = useState<Draft>(() => {
    const first = active[0]?.id ?? null;
    if (start.kind === 'proposal' && offered !== null) {
      return placed(proposalDraft(tenantId, offered, uuidv7()));
    }
    const restored = readDraft(tenantId);
    if (restored !== undefined) {
      return placed(restored);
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

  // The proposal is in the form (or waiting on the dentist's choice): it is no longer on its way.
  const { takeHandoff } = assistant;
  useEffect(() => {
    if (offered !== null) {
      takeHandoff();
    }
  }, [offered, takeHandoff]);

  const workplace = active.find((w) => w.id === form.workplaceId);
  const summary = summaryLine({
    day: form.day,
    today,
    start: form.localStart,
    minutes: form.durationMinutes,
    workplace: workplace?.name,
  });
  const byId = new Map(workplaces.map((w) => [w.id, w]));

  function change(patch: Partial<Draft>) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function close() {
    clearDraft();
    assistant.back(origin, fromConversation);
  }

  const sentOrigin = bookingOrigin(form);
  const send = useFormSend({
    save: (overlapConfirmed) =>
      saveBooking({
        submissionId: form.submissionId,
        ...requestOf(form, overlapConfirmed),
        ...(sentOrigin === undefined ? {} : { origin: sentOrigin }),
      }),
    onStored: (outcome) => {
      clearDraft();
      if (form.proposal !== undefined) {
        // Its booking is saved: the conversation that proposed it ends (AC 18).
        assistant.end();
      }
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
      summary={summary === null ? null : <DayFirst line={summary} day={dayName(form.day, today)} />}
      submitLabel="Salvar"
      onClose={close}
      banner={
        form.proposal === undefined ? undefined : (
          <div className="assisted">
            <AssistantMark />
            <p className="assisted__text">Preenchido pelo assistente. Confira e salve.</p>
            {sameProposal(assistant.conversation?.proposal ?? undefined, form.proposal) ? (
              <button
                type="button"
                className="assisted__link"
                onClick={() => {
                  // The draft stays as it is, in the tab, for "Abrir consulta" (AC 14, 29).
                  assistant.back(origin, true);
                }}
              >
                Ver conversa
              </button>
            ) : null}
          </div>
        )
      }
      cover={
        asking && offered !== null ? (
          <UnsavedSheet
            draft={form}
            today={today}
            place={active.find((w) => w.id === form.workplaceId)?.name}
            onSwitch={() => {
              setForm(placed(proposalDraft(tenantId, offered, uuidv7())));
              setAsking(false);
            }}
            onKeep={() => {
              setAsking(false);
            }}
          />
        ) : undefined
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
        places={active}
        otherDay={editDay}
        onChange={change}
      />
    </FormShell>
  );
}

/** The summary with its day in bold: "**Quinta, 3 dez** · 15:00 – 16:00 · Odonto Centro". */
function DayFirst({ line, day }: { line: string; day: string }) {
  return (
    <>
      <strong>{day}</strong>
      {line.slice(day.length)}
    </>
  );
}

/**
 * A proposal arrived while the tab holds another typed booking: nothing is lost silently
 * (captures 09 and 27, AD-034).
 */
function UnsavedSheet({
  draft,
  today,
  place,
  onSwitch,
  onKeep,
}: {
  draft: Draft;
  today: string;
  place: string | undefined;
  onSwitch: () => void;
  onKeep: () => void;
}): ReactNode {
  const text = unsavedLine(draft, today, place);
  return (
    <div className="unsaved-layer">
      <section
        className="unsaved"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sem-salvar"
        aria-describedby="sem-salvar-texto"
      >
        <h2 id="sem-salvar" className="unsaved__title">
          Você tem uma consulta sem salvar
        </h2>
        <p id="sem-salvar-texto" className="unsaved__text">
          {text.line}
        </p>
        <div className="unsaved__actions">
          <button
            type="button"
            className="unsaved__button unsaved__button--primary"
            onClick={onSwitch}
          >
            Trocar pela do pedido
          </button>
          <button type="button" className="unsaved__button" onClick={onKeep}>
            {text.keep}
          </button>
        </div>
        <p className="unsaved__note">{text.note}</p>
      </section>
    </div>
  );
}
