import { Link, useLocation, useNavigate } from 'react-router';
import type { Appointment, AppointmentStatus } from '../../../shared/appointment.js';
import { type Workplace, workplaceColor } from '../../../shared/workplace.js';
import {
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
import { formatPhone, timeRange } from '../appointment/format.js';
import { TapFailure, TapRefused } from '../appointment/sheets.js';
import { useStatusChange } from '../appointment/use-status-change.js';
import {
  agendaPath,
  appointmentLine,
  appointmentPath,
  backLink,
  type Card,
  clockTime,
  contactLinks,
  editPath,
  isPast,
  nextLine,
  type Now,
  nowIn,
} from './rules.js';
import { showCancelled } from './toast.js';

export type Workplaces = Map<string, Workplace>;

/** The booking form remembers where it was opened from, so "Fechar" returns there. */
export function useBookingOrigin(): { from: string } {
  const location = useLocation();
  return { from: `${location.pathname}${location.search}` };
}

/** "Hoje | Semana": the phone's tabs. */
export function ViewSwitch({ selected }: { selected: 'hoje' | 'semana' }) {
  return (
    <nav className="switch" aria-label="Visão">
      <Link
        className="switch__option"
        to="/"
        aria-current={selected === 'hoje' ? 'page' : undefined}
      >
        Hoje
      </Link>
      <Link
        className="switch__option"
        to="/semana"
        aria-current={selected === 'semana' ? 'page' : undefined}
      >
        Semana
      </Link>
    </nav>
  );
}

/** The tooth floating, in a 1.6 s loop; still when the system asks for reduced motion. */
export function Loader() {
  return (
    <div role="status" className="loader">
      <svg width="120" height="130" viewBox="-4 -8 72 80" aria-hidden="true">
        <defs>
          <clipPath id="loader-tooth">
            <path d={TOOTH_PATH} />
          </clipPath>
        </defs>
        <ellipse className="loader__shadow" cx="32" cy="66" rx="16" ry="2.5" fill="#2A1E5C" />
        <g className="loader__tooth">
          <path d={TOOTH_PATH} fill="#7C5CFF" />
          <g clipPath="url(#loader-tooth)">
            <rect
              className="loader__shine"
              x="0"
              y="0"
              width="8"
              height="70"
              fill="#FFFFFF"
              opacity="0.35"
              transform="skewX(-20)"
            />
          </g>
          <path className="loader__star" d={STAR_PATH} fill="#FFC94A" />
          <path
            className="loader__star loader__star--small"
            d="M62 18L63 20.5L65.5 21.5L63 22.5L62 25L61 22.5L58.5 21.5L61 20.5Z"
            fill="#FFC94A"
          />
        </g>
      </svg>
      <p className="loader__text">
        Carregando sua agenda
        <span className="loader__dot">.</span>
        <span className="loader__dot loader__dot--2">.</span>
        <span className="loader__dot loader__dot--3">.</span>
      </p>
    </div>
  );
}

/** A read failed: never a free day, never an older agenda (capture 07). */
export function Failure({ onRetry }: { onRetry: () => void }) {
  return (
    <>
      <div role="alert" className="failure">
        <div className="failure__icon">
          <NoSignalMark size={48} />
        </div>
        <h2 className="failure__title">Não foi possível carregar sua agenda</h2>
        <p className="failure__text">
          Isso não quer dizer que o dia está livre. Confira a conexão e tente de novo.
        </p>
        <button type="button" className="failure__retry" onClick={onRetry}>
          <RetryMark />
          Tentar de novo
        </button>
      </div>
      <p className="failure__note">
        Para não te mandar ao lugar errado, o Siso não mostra uma agenda antiga quando não consegue
        atualizar.
      </p>
    </>
  );
}

/** A day with no appointment, after a successful read (capture 06). */
export function FreeDay() {
  const origin = useBookingOrigin();
  return (
    <div className="free">
      <div className="free__icon">
        <ToothMark size={56} star="#C98A00" />
      </div>
      <h2 className="free__title">Dia livre</h2>
      <p className="free__text">Nenhuma consulta hoje, em nenhum local.</p>
      <Link className="free__action" to="/agendar" state={origin}>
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
  const line = nextLine(next, today);
  return (
    <div className="next">
      <CalendarMark />
      <p className="next__text">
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
  return <p className="updated">Agenda atualizada às {clockTime(nowIn(timeZone, new Date(at)))}</p>;
}

/** The purple card: the appointment in progress, or the next one (AD-014). */
export function TodayCard({ card, workplaces }: { card: Card; workplaces: Workplaces }) {
  const { appointment, badge } = card;
  const links = appointment.patientPhone === null ? null : contactLinks(appointment.patientPhone);
  return (
    <article className="now-card">
      <div className="now-card__head">
        <span className="now-card__badge">{badge}</span>
        <span className="now-card__range">
          {timeRange(appointment.localStart, appointment.durationMinutes)}
        </span>
      </div>
      <Link className="now-card__name" to={appointmentPath(appointment)}>
        {appointment.patientName}
      </Link>
      <p className="now-card__place">{workplaces.get(appointment.workplaceId)?.name}</p>
      {links === null ? (
        <p className="now-card__place">sem telefone</p>
      ) : (
        <div className="now-card__actions">
          <a className="now-card__action" href={links.tel}>
            <PhoneMark />
            Ligar
          </a>
          <a
            className="now-card__action"
            href={links.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ChatMark />
            WhatsApp
          </a>
        </div>
      )}
    </article>
  );
}

/** A workplace's colour dot; the name always stands beside it. */
export function PlaceDot({
  workplace,
  large,
}: {
  workplace: Workplace | undefined;
  large?: boolean;
}) {
  return (
    <span
      className={large === true ? 'place-dot place-dot--large' : 'place-dot'}
      data-testid="workplace-dot"
      style={{ background: workplaceColor(workplace?.position ?? 1) }}
    />
  );
}

/** A missed appointment's tag on its row (AD-023). */
export function FaltouTag({ appointment }: { appointment: Appointment }) {
  return appointment.status === 'missed' ? <span className="faltou-tag">Faltou</span> : null;
}

/** "Sem mais consultas hoje." with what comes next (AD-017). */
export function DayOver() {
  return <p className="day-over">Sem mais consultas hoje.</p>;
}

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
  if (appointment === undefined) {
    return (
      <>
        <h1 className="consulta__missing">Consulta não encontrada.</h1>
        <Link className="back" to="/">
          Ver agenda
        </Link>
      </>
    );
  }
  const workplace = workplaces.get(appointment.workplaceId);
  const line = appointmentLine(appointment);
  const back = backLink(appointment.localDate, now.day);
  const links = appointment.patientPhone === null ? null : contactLinks(appointment.patientPhone);
  const missed = appointment.status === 'missed';
  return (
    <>
      <Link className="back" to={back.to}>
        <ChevronMark direction="left" />
        {back.label}
      </Link>
      <div className="consulta__header">
        <p className="consulta__place">
          <PlaceDot workplace={workplace} large />
          {workplace?.name}
        </p>
        <h1 id="consulta-paciente" className="consulta__name">
          {appointment.patientName}
        </h1>
        <p className="consulta__when">
          {line.day} · <strong>{line.range}</strong> · {line.length}
        </p>
        {missed ? <p className="consulta__badge">Faltou</p> : null}
      </div>
      <div className="consulta__contact">
        {links === null || appointment.patientPhone === null ? (
          <p className="consulta__phone">sem telefone</p>
        ) : (
          <>
            <p className="consulta__phone">{formatPhone(appointment.patientPhone)}</p>
            <div className="consulta__actions">
              <a className="consulta__action" href={links.tel}>
                <PhoneMark size={20} />
                Ligar
              </a>
              <a
                className="consulta__action"
                href={links.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ChatMark size={20} />
                WhatsApp
              </a>
            </div>
            <p className="consulta__note">Abre o telefone ou o WhatsApp, sem mensagem pronta.</p>
          </>
        )}
      </div>
      <Changes key={appointment.id} appointment={appointment} now={now} />
    </>
  );
}

/**
 * The four changes of a scheduled appointment, or "Desfazer falta" for a missed one (captures 08
 * and 17). "Cancelar consulta" lands where the agenda shows that day, with the cancel message.
 * Neither cancelling nor a "Faltou" change takes time from another appointment, so none warns of
 * an overlap.
 */
function Changes({ appointment, now }: { appointment: Appointment; now: Now }) {
  const navigate = useNavigate();
  const change = useStatusChange((saved) => {
    if (saved.status === 'cancelled') {
      const landing = agendaPath(saved.localDate, now.day);
      showCancelled(saved, landing);
      void navigate(landing);
    }
  });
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
        <div role="note" className="consulta__marker">
          <InfoMark />
          <p>
            <strong>Isto é só um marcador na agenda.</strong> Não substitui a anotação da falta no
            prontuário da paciente.
          </p>
        </div>
        <div className="changes">
          <button
            type="button"
            className="changes__item"
            disabled={change.busy}
            onClick={() => {
              tap('scheduled');
            }}
          >
            <UndoMark />
            <span className="changes__label">Desfazer falta</span>
          </button>
        </div>
        <p className="consulta__hint">Para mover ou cancelar, desfaça a falta primeiro.</p>
        {failure}
      </>
    );
  }

  const past = isPast(appointment, now);
  return (
    <>
      <div className="changes">
        <Link className="changes__item" to={editPath(appointment)}>
          <MoveMark />
          <span className="changes__label">Mover para outro horário</span>
        </Link>
        <Link className="changes__item" to={editPath(appointment)}>
          <PencilMark />
          <span className="changes__label">Corrigir nome, telefone ou duração</span>
        </Link>
        <button
          type="button"
          className="changes__item changes__item--danger"
          disabled={change.busy}
          onClick={() => {
            tap('cancelled');
          }}
        >
          <CancelMark />
          <span className="changes__label">Cancelar consulta</span>
        </button>
        <button
          type="button"
          className="changes__item changes__item--faltou"
          disabled={!past || change.busy}
          aria-describedby={past ? undefined : 'faltou-depois'}
          onClick={() => {
            tap('missed');
          }}
        >
          <PersonMark />
          <span className="changes__label">
            Faltou
            {past ? null : (
              <span id="faltou-depois" className="changes__sub">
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
