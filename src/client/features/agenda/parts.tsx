import { type ReactNode, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import type { Appointment, AppointmentStatus } from '../../../shared/appointment.js';
import type { Workplace } from '../../../shared/workplace.js';
import {
  AssistantMark,
  CalendarMark,
  CancelMark,
  ChatMark,
  ChevronMark,
  InfoMark,
  MoveMark,
  NoSignalMark,
  PencilMark,
  PersonMark,
  PhoneMark,
  PlusMark,
  RetryMark,
  STAR_PATH,
  ToothMark,
  TOOTH_PATH,
  UndoMark,
} from '../../common/brand.js';
import { useAssistant } from '../../common/assistant.js';
import { formatPhone, timeRange } from '../../common/format.js';
import { agendaPath, appointmentPath, editPath, originOf } from '../../common/paths.js';
import { PlaceDot } from '../../common/place.js';
import { type Read, retryAll, stateOf } from '../../common/reads.js';
import { TapFailure, TapRefused } from '../../common/sheets.js';
import { backClass, optionClass } from '../../common/ui.js';
import {
  appointmentLine,
  type Card,
  clockTime,
  contactLinks,
  isPast,
  nextLine,
  type Now,
  nowIn,
} from './rules.js';
import { consultaBack } from './month.js';
import { showCancelled } from './toast.js';
import { useStatusChange } from './use-status-change.js';

export type Workplaces = Map<string, Workplace>;

/**
 * The line over the title of Hoje, Semana, Mês and Cancelados (captures 04, 05 and 15); the title
 * itself is `titleClass.settings`, the size Ajustes's title has too.
 */
export const titleLineClass = 'text-15 text-muted';

/** An appointment's row in a day's list: Hoje's "Depois" and "Mais cedo", and the month's day. */
export const rowClass = {
  time: 'w-12 shrink-0 text-16 font-bold',
  timeEnded: 'w-12 shrink-0 text-16 font-bold text-muted',
  who: 'min-w-0 grow',
  name: 'text-16 font-bold text-indigo no-underline wrap-anywhere',
  nameEnded: 'text-16 font-bold text-muted no-underline wrap-anywhere',
} as const;

/**
 * An appointment as a side panel over the dimmed page on the desktop (capture 26), and the
 * assistant's conversation in the same frame with its own padding and gap (FRY-84).
 */
export const panelClass = {
  dim: 'fixed inset-0 bg-scrim',
  consulta:
    'absolute inset-y-0 right-0 box-border flex w-110 max-w-full flex-col gap-4 overflow-y-auto bg-lavender px-5 pt-4 pb-7 shadow-panel outline-none',
  assistant:
    'absolute inset-y-0 right-0 box-border flex w-110 max-w-full flex-col gap-4.5 overflow-y-auto bg-lavender px-6 pt-5 pb-6 shadow-panel outline-none',
} as const;

/** The list those rows sit in. */
export const rowsClass = 'm-0 flex list-none flex-col gap-2 p-0';

/** The booking form remembers where it was opened from, so "Fechar" returns there. */
export function useBookingOrigin(): { from: string } {
  const location = useLocation();
  return { from: `${location.pathname}${location.search}` };
}

/** Which of the phone's tabs is selected. */
export type View = 'hoje' | 'semana' | 'mes';

/** "Hoje | Semana | Mês": the phone's tabs (month-screens 01). */
export function ViewSwitch({ selected }: { selected: View }) {
  const tab = (view: View, to: string, name: string) => (
    <Link
      className={selected === view ? optionClass.phone.on : optionClass.phone.off}
      to={to}
      aria-current={selected === view ? 'page' : undefined}
    >
      {name}
    </Link>
  );
  return (
    <nav className="grid grid-cols-3 gap-1 rounded-24 bg-mist p-1" aria-label="Visão">
      {tab('hoje', '/', 'Hoje')}
      {tab('semana', '/semana', 'Semana')}
      {tab('mes', '/mes', 'Mês')}
    </nav>
  );
}

/** The two stars twinkle about their own centre. */
const starClass = {
  large: 'origin-center transform-fill animate-loader-twinkle motion-reduce:animate-none',
  small: 'origin-center transform-fill animate-loader-twinkle-small motion-reduce:animate-none',
} as const;

/** The tooth floating, in a 1.6 s loop; still when the system asks for reduced motion. */
function Loader() {
  return (
    <div role="status" className="flex flex-col items-center gap-4.5">
      <svg width="120" height="130" viewBox="-4 -8 72 80" aria-hidden="true">
        <defs>
          <clipPath id="loader-tooth">
            <path d={TOOTH_PATH} />
          </clipPath>
        </defs>
        <ellipse
          className="origin-loader-shadow animate-loader-shadow opacity-35 motion-reduce:animate-none"
          data-testid="loader-shadow"
          cx="32"
          cy="66"
          rx="16"
          ry="2.5"
          fill="#2A1E5C"
        />
        <g className="animate-loader-bob motion-reduce:animate-none" data-testid="loader-tooth">
          <path d={TOOTH_PATH} fill="#7C5CFF" />
          <g clipPath="url(#loader-tooth)">
            <rect
              className="animate-loader-shine motion-reduce:animate-none"
              data-testid="loader-shine"
              x="0"
              y="0"
              width="8"
              height="70"
              fill="#FFFFFF"
              opacity="0.35"
              transform="skewX(-20)"
            />
          </g>
          <path
            className={starClass.large}
            data-testid="loader-star"
            d={STAR_PATH}
            fill="#FFC94A"
          />
          <path
            className={starClass.small}
            data-testid="loader-star"
            d="M62 18L63 20.5L65.5 21.5L63 22.5L62 25L61 22.5L58.5 21.5L61 20.5Z"
            fill="#FFC94A"
          />
        </g>
      </svg>
      <p className="text-17 font-semibold text-indigo">
        Carregando sua agenda
        <span className="animate-loader-dots motion-reduce:animate-none" data-testid="loader-dot">
          .
        </span>
        <span
          className="animate-loader-dots-200ms motion-reduce:animate-none"
          data-testid="loader-dot"
        >
          .
        </span>
        <span
          className="animate-loader-dots-400ms motion-reduce:animate-none"
          data-testid="loader-dot"
        >
          .
        </span>
      </p>
    </div>
  );
}

/** The line under Dia livre's and a failed read's title. */
const stateTextClass = 'text-16 leading-150 text-muted';

/** A read failed: never a free day, never an older agenda (capture 07). */
function Failure({ onRetry }: { onRetry: () => void }) {
  return (
    <>
      <div
        role="alert"
        className="mt-3 flex flex-col items-center gap-3.5 rounded-32 border-2 border-danger-border bg-white px-7 py-10 text-center"
      >
        <div className="flex size-24 items-center justify-center rounded-48 bg-danger-soft">
          <NoSignalMark size={48} />
        </div>
        <h2 className="m-0 font-title text-26 leading-120 font-semibold">
          Não foi possível carregar sua agenda
        </h2>
        <p className={stateTextClass}>
          Isso não quer dizer que o dia está livre. Confira a conexão e tente de novo.
        </p>
        <button
          type="button"
          className="mt-1.5 flex min-h-13 cursor-pointer items-center justify-center gap-2 rounded-26 border-none bg-indigo px-7 py-0 font-body text-16 font-bold text-white"
          onClick={onRetry}
        >
          <RetryMark />
          Tentar de novo
        </button>
      </div>
      <p className="px-3 text-center text-14 leading-150 text-muted">
        Para não te mandar ao lugar errado, o Siso não mostra uma agenda antiga quando não consegue
        atualizar.
      </p>
    </>
  );
}

/**
 * Where a waiting agenda sits: the phone's views, the desktop page, its week column (whose read
 * failing fails the whole page) or Cancelados.
 */
const waitingClass = {
  // Below the tabs, centred in the screen: the room kept for "+ Agendar" is given back.
  phone: {
    loading: 'flex grow items-center justify-center pb-30 -mb-26',
    failure: null,
    column: null,
  },
  // The appointment's screen, which keeps no room for "+ Agendar".
  consulta: { loading: 'flex grow items-center justify-center pb-30', failure: null, column: null },
  desk: {
    loading: 'flex justify-center pt-50',
    failure: 'flex flex-col items-center gap-4 pt-12',
    column: 'flex w-full max-w-130 flex-col gap-4',
  },
  week: { loading: null, failure: null, column: null },
  cancelados: { loading: 'flex justify-center py-12', failure: null, column: null },
} as const;

/**
 * Agenda reads that are not ready: the tooth while they load, the failure with "Tentar de novo"
 * (every read again) once one failed.
 */
export function AgendaWaiting({ reads, at }: { reads: Read[]; at: keyof typeof waitingClass }) {
  const place = waitingClass[at];
  if (stateOf(reads) !== 'failed') {
    return place.loading === null ? (
      <Loader />
    ) : (
      <div className={place.loading}>
        <Loader />
      </div>
    );
  }
  const failure = (
    <Failure
      onRetry={() => {
        retryAll(reads);
      }}
    />
  );
  return place.failure === null ? (
    failure
  ) : (
    <div className={place.failure}>
      <div className={place.column}>{failure}</div>
    </div>
  );
}

/** Whole class names, so lint and search find each one (AD-046). */
const actionClass = {
  'now-card':
    'flex min-h-11 grow items-center justify-center gap-2 rounded-22 bg-white text-15 font-bold text-indigo no-underline',
  'desk-card':
    'flex min-h-11 grow items-center justify-center gap-2 rounded-22 bg-white text-16 font-bold text-indigo no-underline',
  // `text-link` now beats the page's `a:hover`, which turned it índigo under the pointer: the
  // hover is written here to keep it.
  row: 'flex size-11 shrink-0 items-center justify-center rounded-22 bg-lavender text-link hover:text-indigo',
  consulta:
    'flex min-h-13 items-center justify-center gap-2 rounded-26 bg-lilac text-16 font-bold text-white no-underline',
} as const;
const actionsClass = {
  'now-card': 'flex gap-2.5 pt-1.5',
  'desk-card': 'flex gap-2.5 pt-1.5',
  consulta: 'grid grid-cols-2 gap-2.5',
} as const;

/**
 * "Ligar" and "WhatsApp" for a stored phone: on the card (`desk-card` on the desktop's today
 * panel), on a row, or on the appointment.
 */
export function ContactLinks({
  name,
  phone,
  look,
}: {
  /** The patient's name, for the row's labels. */
  name: string;
  /** The stored digits with area code. */
  phone: string;
  look: 'now-card' | 'desk-card' | 'row' | 'consulta';
}) {
  const links = contactLinks(phone);
  const row = look === 'row';
  const size = look === 'consulta' ? 20 : 18;
  const anchors = (
    <>
      <a
        className={actionClass[look]}
        href={links.tel}
        aria-label={row ? `Ligar para ${name}` : undefined}
      >
        <PhoneMark size={size} />
        {row ? null : 'Ligar'}
      </a>
      <a
        className={actionClass[look]}
        href={links.whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={row ? `Abrir WhatsApp de ${name}` : undefined}
      >
        <ChatMark size={size} />
        {row ? null : 'WhatsApp'}
      </a>
    </>
  );
  return row ? anchors : <div className={actionsClass[look]}>{anchors}</div>;
}

const freeClass = {
  phone: 'mt-3 flex flex-col items-center gap-3.5 rounded-32 bg-white px-7 py-10 text-center',
  wide: 'mt-0 flex flex-col items-center gap-3.5 rounded-32 bg-white px-7 py-10 text-center',
} as const;

/**
 * A day with no appointment, after a successful read (capture 06): today on Hoje, another day
 * opened from the month (month-screens 03).
 */
export function FreeDay({
  text = 'Nenhuma consulta hoje, em nenhum local.',
  day,
  wide = false,
}: {
  text?: string;
  /** The day "Agendar consulta" books on (Q1); today when not named. */
  day?: string;
  /** In the desktop's today panel, which spaces it without the phone's top margin. */
  wide?: boolean;
}) {
  const origin = useBookingOrigin();
  return (
    <div className={wide ? freeClass.wide : freeClass.phone}>
      <div className="flex size-24 items-center justify-center rounded-48 bg-sun-soft">
        <ToothMark size={56} star="#C98A00" />
      </div>
      <h2 className="m-0 font-title text-28 font-semibold">Dia livre</h2>
      <p className={stateTextClass}>{text}</p>
      <Link
        className="mt-1.5 flex min-h-13 items-center justify-center gap-2 rounded-26 bg-lilac px-7 text-16 font-bold text-white no-underline"
        to="/agendar"
        state={{ ...origin, day }}
      >
        <PlusMark size={18} />
        Agendar consulta
      </Link>
    </div>
  );
}

/** "Próxima: amanhã, 08:00 · Tiago Nunes", when something is booked in the next 40 days. */
export function NextLine({ next, today }: { next: Appointment | undefined; today: string }) {
  if (next === undefined) {
    return null;
  }
  return <NextLineOf line={nextLine(next, today)} />;
}

/** "Próxima: **seg 28, 08:30** · Ana Souza", in the words a view chose. */
export function NextLineOf({ line }: { line: { when: string; name: string } }) {
  return (
    <div
      className="flex items-center gap-3 rounded-20 border-1.5 border-border px-4 py-3.5"
      data-testid="next-line"
    >
      <CalendarMark className="shrink-0" />
      <p className="grow text-15">
        Próxima: <strong>{line.when}</strong> · {line.name}
      </p>
    </div>
  );
}

/** When the agenda on screen was read, in the tenant's zone. */
export function UpdatedAt({ at, timeZone }: { at: number; timeZone: string }) {
  if (at === 0) {
    return null;
  }
  return (
    <p className="text-center text-13 text-muted">
      Agenda atualizada às {clockTime(nowIn(timeZone, new Date(at)))}
    </p>
  );
}

/**
 * The purple card: the appointment in progress, or the next one (AD-014). `wide` in the desktop's
 * today panel: more padding, larger actions (capture 20).
 */
const cardClass = {
  phone: 'flex flex-col gap-1.5 rounded-28 bg-lilac px-5 py-4.5 text-white',
  wide: 'flex flex-col gap-1.5 rounded-28 bg-lilac p-5 text-white',
} as const;

const cardPlaceClass = 'text-15 text-mist';

export function TodayCard({
  card,
  workplaces,
  wide = false,
}: {
  card: Card;
  workplaces: Workplaces;
  wide?: boolean;
}) {
  const { appointment, badge } = card;
  const phone = appointment.patientPhone;
  return (
    <article className={wide ? cardClass.wide : cardClass.phone} data-testid="today-card">
      <div className="flex items-center gap-2">
        <span
          className="rounded-pill bg-sun px-2.5 py-0.75 text-12 font-bold text-indigo"
          data-testid="card-badge"
        >
          {badge}
        </span>
        <span className="text-15 font-semibold" data-testid="card-range">
          {timeRange(appointment.localStart, appointment.durationMinutes)}
        </span>
      </div>
      <Link
        className="font-title text-24 font-semibold text-white no-underline wrap-anywhere"
        to={appointmentPath(appointment)}
      >
        {appointment.patientName}
      </Link>
      <p className={cardPlaceClass}>{workplaces.get(appointment.workplaceId)?.name}</p>
      {phone === null ? (
        <p className={cardPlaceClass}>sem telefone</p>
      ) : (
        <ContactLinks
          name={appointment.patientName}
          phone={phone}
          look={wide ? 'desk-card' : 'now-card'}
        />
      )}
    </article>
  );
}

const faltouClass = {
  row: 'shrink-0 self-center rounded-pill bg-danger-soft px-2 py-0.5 text-12 font-bold text-danger-deep',
  inCard:
    'mt-1 shrink-0 self-start rounded-pill bg-danger-soft px-2 py-0.5 text-12 font-bold text-danger-deep',
} as const;

/** A missed appointment's tag on its row (AD-023). */
export function FaltouTag({
  appointment,
  inCard = false,
}: {
  appointment: Appointment;
  /** Under a week card's place, at its start (capture 35). */
  inCard?: boolean;
}) {
  if (appointment.status !== 'missed') {
    return null;
  }
  return (
    <span className={inCard ? faltouClass.inCard : faltouClass.row} data-testid="faltou-tag">
      Faltou
    </span>
  );
}

/** "Sem mais consultas hoje." with what comes next (AD-017). */
export function DayOver() {
  return <p className="text-16 text-muted">Sem mais consultas hoje.</p>;
}

/** The patient's name over the appointment, or that it was not found. */
const consultaNameClass = 'm-0 font-title text-32 leading-115 font-semibold wrap-anywhere';

const phoneClass = 'text-15 text-muted';

/** One appointment: who, where, when, the ways to reach the patient, and its changes (capture 08). */
export function Consulta({
  appointment,
  workplaces,
  now,
}: {
  appointment: Appointment | undefined;
  workplaces: Workplaces;
  now: Now;
}) {
  // Opened from the month's day, it goes back there (Q2).
  const location = useLocation();
  if (appointment === undefined) {
    return (
      <>
        <h1 className={consultaNameClass}>Consulta não encontrada.</h1>
        <Link className={backClass} to="/">
          Ver agenda
        </Link>
      </>
    );
  }
  const workplace = workplaces.get(appointment.workplaceId);
  const line = appointmentLine(appointment);
  const back = consultaBack(location.state, appointment.localDate, now.day);
  const phone = appointment.patientPhone;
  const missed = appointment.status === 'missed';
  return (
    <ConsultaOf
      appointment={appointment}
      now={now}
      header={
        <>
          <Link className={backClass} to={back.to}>
            <ChevronMark direction="left" />
            {back.label}
          </Link>
          <div className="flex flex-col gap-1.5">
            <p className="flex items-center gap-2 text-15 text-muted" data-testid="consulta-place">
              <PlaceDot workplace={workplace} large />
              {workplace?.name}
            </p>
            <h1 id="consulta-paciente" className={consultaNameClass}>
              {appointment.patientName}
            </h1>
            <p className="text-17" data-testid="consulta-when">
              {line.day} · <strong>{line.range}</strong> · {line.length}
            </p>
            {missed ? (
              <p
                className="mt-1 shrink-0 self-start rounded-pill bg-danger-soft px-3 py-1 text-14 font-bold text-danger-deep"
                data-testid="faltou-badge"
              >
                Faltou
              </p>
            ) : null}
          </div>
        </>
      }
      contact={
        <div className="flex flex-col gap-3 rounded-28 bg-white p-5">
          {phone === null ? (
            <p className={phoneClass} data-testid="consulta-phone">
              sem telefone
            </p>
          ) : (
            <>
              <p className={phoneClass} data-testid="consulta-phone">
                {formatPhone(phone)}
              </p>
              <ContactLinks name={appointment.patientName} phone={phone} look="consulta" />
              <p className="text-13 leading-150 text-muted">
                Abre o telefone ou o WhatsApp, sem mensagem pronta.
              </p>
            </>
          )}
        </div>
      }
    />
  );
}

/**
 * The appointment's screen, with the assistant's cancel card under the header when its proposal
 * opened this screen for this scheduled appointment (captures 13 and 31, MC-33, MC-37). While the
 * card shows, the list has no "Cancelar consulta" row (AD-039).
 */
function ConsultaOf({
  appointment,
  now,
  header,
  contact,
}: {
  appointment: Appointment;
  now: Now;
  header: ReactNode;
  contact: ReactNode;
}) {
  const location = useLocation();
  const assistant = useAssistant();
  const proposal = assistant.conversation?.proposal;
  const state = location.state as { cancel?: string; from?: string } | null;
  const proposed =
    state?.cancel === appointment.id &&
    proposal?.kind === 'cancel' &&
    proposal.appointmentId === appointment.id &&
    appointment.status === 'scheduled';
  const { takeHandoff } = assistant;
  useEffect(() => {
    if (proposed) {
      takeHandoff();
    }
  }, [proposed, takeHandoff]);
  return (
    <>
      {header}
      {proposed ? (
        <CancelCard appointment={appointment} now={now} from={originOf(location.state)} />
      ) : null}
      {contact}
      <Changes key={appointment.id} appointment={appointment} now={now} hideCancel={proposed} />
    </>
  );
}

/** The tap that cancels, landing where the agenda shows that day, with the cancel message. */
function useCancelTap(now: Now, onCancelled: () => void = () => undefined) {
  const navigate = useNavigate();
  return useStatusChange((saved) => {
    if (saved.status === 'cancelled') {
      const landing = agendaPath(saved.localDate, now.day);
      onCancelled();
      showCancelled(saved, landing);
      void navigate(landing);
    }
  });
}

/** "Pedido para cancelar esta consulta." with "Cancelar consulta" and "Não é esta" (capture 13). */
function CancelCard({
  appointment,
  now,
  from,
}: {
  appointment: Appointment;
  now: Now;
  from: string;
}) {
  const assistant = useAssistant();
  // The cancel is saved: the conversation that asked for it ends.
  const change = useCancelTap(now, assistant.end);
  let failure = null;
  if (change.failed) {
    failure = <TapFailure busy={change.busy} onRetry={change.retry} />;
  } else if (change.refused) {
    failure = <TapRefused />;
  }
  return (
    <section
      className="flex flex-col rounded-28 bg-mist px-5 pt-4.5 pb-7"
      aria-labelledby="cancel-card-title"
    >
      <div className="flex items-center gap-2.5">
        <AssistantMark />
        <h2
          id="cancel-card-title"
          className="m-0 text-15 leading-130 font-bold tracking-cancel-title"
        >
          Pedido para cancelar esta consulta.
        </h2>
      </div>
      <p className="mt-3 text-14 leading-150 text-muted">
        Confira o dia e o horário. O horário fica livre, e dá para desfazer.
      </p>
      <button
        type="button"
        className="mt-3 flex min-h-13 cursor-pointer items-center justify-center gap-2.5 rounded-26 border-none bg-danger font-body text-16 font-bold text-white disabled:cursor-default disabled:opacity-60"
        disabled={change.busy}
        onClick={() => {
          change.send({
            id: appointment.id,
            status: 'cancelled',
            overlapConfirmed: false,
            origin: { kind: 'assistant', edited: false },
          });
        }}
      >
        <CancelMark />
        Cancelar consulta
      </button>
      <button
        type="button"
        className="mt-5 cursor-pointer self-center border-none bg-transparent px-2 py-1 font-body text-15 font-bold text-link underline"
        onClick={() => {
          assistant.notThis(from);
        }}
      >
        Não é esta
      </button>
      {failure}
    </section>
  );
}

/** The appointment's changes: a white card of rows, a mist line between each two (capture 08). */
const changesClass = 'flex flex-col rounded-28 bg-white px-5 py-2';

/**
 * Each change, a link or a button drawn alike. "Cancelar" is red; "Faltou" is taller and, while
 * the appointment has not passed, greyed rather than faded.
 */
const changeClass = {
  plain:
    'flex min-h-14 cursor-pointer items-center gap-3.5 border-x-0 border-t-0 border-b border-mist bg-transparent p-0 text-left font-body text-16 font-bold text-indigo no-underline last:border-b-0 disabled:cursor-default disabled:opacity-60',
  // A link measures 56 px inside its line, where a button's 56 px holds it (Preflight, FRY-87).
  link: 'box-content flex min-h-14 cursor-pointer items-center gap-3.5 border-x-0 border-t-0 border-b border-mist bg-transparent p-0 text-left font-body text-16 font-bold text-indigo no-underline last:border-b-0',
  danger:
    'flex min-h-14 cursor-pointer items-center gap-3.5 border-x-0 border-t-0 border-b border-mist bg-transparent p-0 text-left font-body text-16 font-bold text-danger no-underline last:border-b-0 disabled:cursor-default disabled:opacity-60',
  // Under the pointer "Faltou" drops to 56 px, as agenda.css's `.changes__item:hover` made it: a
  // bug kept as it was (FRY-85), fixed in FRY-91.
  faltou:
    'flex min-h-16 cursor-pointer items-center gap-3.5 border-x-0 border-t-0 border-b border-mist bg-transparent p-0 text-left font-body text-16 font-bold text-indigo no-underline last:border-b-0 hover:min-h-14 disabled:cursor-default disabled:text-muted',
} as const;

const changeLabelClass = 'flex grow flex-col';

/**
 * The four changes of a scheduled appointment, or "Desfazer falta" for a missed one (captures 08
 * and 17). "Cancelar consulta" lands where the agenda shows that day, with the cancel message.
 * Neither cancelling nor a "Faltou" change takes time from another appointment, so none warns of
 * an overlap.
 */
function Changes({
  appointment,
  now,
  hideCancel = false,
}: {
  appointment: Appointment;
  now: Now;
  /** The assistant's card holds "Cancelar consulta" (AD-039). */
  hideCancel?: boolean;
}) {
  const change = useCancelTap(now);
  let failure = null;
  if (change.failed) {
    failure = <TapFailure busy={change.busy} onRetry={change.retry} />;
  } else if (change.refused) {
    failure = <TapRefused />;
  }
  const tap = (status: AppointmentStatus) => {
    change.send({ id: appointment.id, status, overlapConfirmed: false });
  };

  if (appointment.status === 'missed') {
    return (
      <>
        <div
          role="note"
          className="flex gap-3 rounded-24 bg-sun-soft px-4.5 py-4 text-15 leading-150 text-amber-deep"
        >
          <InfoMark className="shrink-0" />
          <p>
            <strong>Isto é só um marcador na agenda.</strong> Não substitui a anotação da falta no
            prontuário da paciente.
          </p>
        </div>
        <div className={changesClass} data-testid="consulta-changes">
          <button
            type="button"
            className={changeClass.plain}
            data-testid="change"
            disabled={change.busy}
            onClick={() => {
              tap('scheduled');
            }}
          >
            <UndoMark />
            <span className={changeLabelClass}>Desfazer falta</span>
          </button>
        </div>
        <p className="text-14 leading-150 text-muted">
          Para mover ou cancelar, desfaça a falta primeiro.
        </p>
        {failure}
      </>
    );
  }

  const past = isPast(appointment, now);
  return (
    <>
      <div className={changesClass} data-testid="consulta-changes">
        <Link className={changeClass.link} to={editPath(appointment)} data-testid="change">
          <MoveMark />
          <span className={changeLabelClass}>Mover para outro horário</span>
        </Link>
        <Link className={changeClass.link} to={editPath(appointment)} data-testid="change">
          <PencilMark />
          <span className={changeLabelClass}>Corrigir nome, telefone ou duração</span>
        </Link>
        {hideCancel ? null : (
          <button
            type="button"
            className={changeClass.danger}
            data-testid="change"
            disabled={change.busy}
            onClick={() => {
              tap('cancelled');
            }}
          >
            <CancelMark />
            <span className={changeLabelClass}>Cancelar consulta</span>
          </button>
        )}
        <button
          type="button"
          className={changeClass.faltou}
          data-testid="change"
          disabled={!past || change.busy}
          aria-describedby={past ? undefined : 'faltou-depois'}
          onClick={() => {
            tap('missed');
          }}
        >
          <PersonMark />
          <span className={changeLabelClass}>
            Faltou
            {past ? null : (
              <span id="faltou-depois" className="text-13 font-regular">
                Disponível depois do horário da consulta
              </span>
            )}
          </span>
        </button>
      </div>
      {failure}
    </>
  );
}
