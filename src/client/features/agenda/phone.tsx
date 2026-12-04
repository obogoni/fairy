import { type ReactNode, useState } from 'react';
import { Link, Navigate } from 'react-router';
import type { Appointment } from '../../../shared/appointment.js';
import { addDays, parseDay } from '../../../shared/local-date.js';
import {
  ChatMark,
  ChevronMark,
  PhoneMark,
  PlusMark,
  SettingsMark,
  ToothMark,
} from '../../common/brand.js';
import { longDate } from '../appointment/format.js';
import { Cancelados } from './cancelados.js';
import {
  Consulta,
  DayOver,
  Failure,
  FaltouTag,
  FreeDay,
  Loader,
  NextLine,
  PlaceDot,
  TodayCard,
  UpdatedAt,
  useBookingOrigin,
  ViewSwitch,
  type Workplaces,
} from './parts.js';
import {
  appointmentPath,
  canceladosPath,
  cancelledLabel,
  contactLinks,
  earlierLine,
  hojeView,
  weekDays,
  weekLabel,
  weekOf,
} from './rules.js';
import { CancelledMessage } from './toast-view.js';
import {
  retryAll,
  stateOf,
  useCancelledRows,
  useDayRows,
  useHojeRows,
  useWeekRows,
  type Base,
  type Ready,
  type ReadState,
  type Target,
} from './use-agenda.js';

function PhoneBar() {
  return (
    <header className="agenda__bar">
      <Link className="agenda__logo" to="/" aria-label="Siso, ir para a agenda">
        <ToothMark size={28} />
        <span>siso</span>
      </Link>
      <Link className="agenda__settings" to="/ajustes" aria-label="Ajustes">
        <SettingsMark />
      </Link>
    </header>
  );
}

function Fab() {
  const origin = useBookingOrigin();
  return (
    <Link className="fab" to="/agendar" state={origin}>
      <PlusMark />
      Agendar
    </Link>
  );
}

/** Hoje and Semana share the header, the title and the tabs (captures 04 and 05). */
function Shell({
  title,
  line,
  tab,
  steps,
  children,
}: {
  title: 'Hoje' | 'Semana';
  line: string | undefined;
  tab: 'hoje' | 'semana';
  steps?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="agenda">
      <PhoneBar />
      <main className="agenda__main">
        <div className="agenda__head">
          <div>
            {line === undefined ? null : <p className="agenda__line">{line}</p>}
            <h1 className="agenda__title">{title}</h1>
          </div>
          {steps}
        </div>
        <ViewSwitch selected={tab} />
        {children}
      </main>
    </div>
  );
}

function State({ state, onRetry }: { state: Exclude<ReadState, 'ready'>; onRetry: () => void }) {
  return state === 'failed' ? (
    <Failure onRetry={onRetry} />
  ) : (
    <div className="agenda__loading">
      <Loader />
    </div>
  );
}

/** The phone before the settings and workplaces are read, or when they could not be. */
export function PhoneWaiting({ target, base }: { target: Target; base: Base }) {
  const state = stateOf(base.reads);
  const waiting = state === 'ready' ? 'loading' : state;
  const retry = () => {
    retryAll(base.reads);
  };
  if (target.view === 'consulta' || target.view === 'cancelados') {
    return (
      <main className="consulta">
        <State state={waiting} onRetry={retry} />
      </main>
    );
  }
  const hoje = target.view === 'hoje';
  // Without the settings "today" is unknown, so the date line is left out.
  const line =
    base.now === undefined
      ? undefined
      : hoje
        ? longDate(base.now.day)
        : weekLabel(weekOf(target.de, base.now.day));
  return (
    <Shell title={hoje ? 'Hoje' : 'Semana'} line={line} tab={hoje ? 'hoje' : 'semana'}>
      <State state={waiting} onRetry={retry} />
    </Shell>
  );
}

export function PhoneAgenda({ target, ready }: { target: Target; ready: Ready }) {
  return (
    <>
      <PhoneView target={target} ready={ready} />
      <CancelledMessage workplaces={ready.workplaces} />
    </>
  );
}

function PhoneView({ target, ready }: { target: Target; ready: Ready }) {
  if (target.view === 'hoje') {
    return <Hoje ready={ready} />;
  }
  if (target.view === 'semana') {
    return <Semana ready={ready} de={target.de} />;
  }
  if (target.view === 'cancelados') {
    const day = parseDay(target.dia);
    if (day === undefined) {
      return <Navigate to={canceladosPath(ready.now.day)} replace />;
    }
    return (
      <main className="consulta">
        <Cancelados ready={ready} day={day} />
      </main>
    );
  }
  return <ConsultaScreen ready={ready} id={target.id} dia={parseDay(target.dia)} />;
}

/** Hoje's link to Cancelados, with today's count once it is read. */
function CanceladosLink({ today }: { today: string }) {
  const cancelled = useCancelledRows(today);
  return (
    <Link className="agenda__cancelados" to={canceladosPath(today)}>
      {cancelled.data === undefined ? 'Cancelados' : cancelledLabel(cancelled.data.length)}
    </Link>
  );
}

/** A row of "Depois" and of "Mais cedo": start, patient, place, and the two ways to reach them. */
function Row({
  appointment,
  workplaces,
  ended,
}: {
  appointment: Appointment;
  workplaces: Workplaces;
  ended?: boolean;
}) {
  const workplace = workplaces.get(appointment.workplaceId);
  const links = appointment.patientPhone === null ? null : contactLinks(appointment.patientPhone);
  return (
    <li className={ended === true ? 'row row--ended' : 'row'}>
      <span className="row__time">{appointment.localStart}</span>
      <span className="row__who">
        <Link className="row__name" to={appointmentPath(appointment)}>
          {appointment.patientName}
        </Link>
        <span className="row__place">
          <PlaceDot workplace={workplace} />
          {workplace?.name}
          {links === null ? ' · sem telefone' : null}
        </span>
      </span>
      <FaltouTag appointment={appointment} />
      {links === null ? null : (
        <>
          <a
            className="row__contact"
            href={links.tel}
            aria-label={`Ligar para ${appointment.patientName}`}
          >
            <PhoneMark />
          </a>
          <a
            className="row__contact"
            href={links.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Abrir WhatsApp de ${appointment.patientName}`}
          >
            <ChatMark />
          </a>
        </>
      )}
    </li>
  );
}

/** The ended appointments of today, folded into one line until "Ver" (AD-018). */
function Earlier({ earlier, workplaces }: { earlier: Appointment[]; workplaces: Workplaces }) {
  const [open, setOpen] = useState(false);
  if (earlier.length === 0) {
    return null;
  }
  return (
    <>
      <button
        type="button"
        className="earlier"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span className="earlier__line">{earlierLine(earlier)}</span>
        <span className="earlier__toggle">{open ? 'Ocultar' : 'Ver'}</span>
      </button>
      {open ? (
        <ul className="rows" aria-label="Mais cedo">
          {earlier.map((appointment) => (
            <Row key={appointment.id} appointment={appointment} workplaces={workplaces} ended />
          ))}
        </ul>
      ) : null}
    </>
  );
}

function Hoje({ ready }: { ready: Ready }) {
  const { now, workplaces, timeZone, base } = ready;
  const rows = useHojeRows(now.day);
  const reads = [...base.reads, rows];
  const state = stateOf(reads);
  let content;
  if (state !== 'ready' || rows.data === undefined) {
    content = (
      <State
        state={state === 'failed' ? 'failed' : 'loading'}
        onRetry={() => {
          retryAll(reads);
        }}
      />
    );
  } else {
    const view = hojeView(rows.data, now);
    const after = (
      <>
        <NextLine next={view.next} today={now.day} />
        <UpdatedAt at={rows.dataUpdatedAt} timeZone={timeZone} />
      </>
    );
    if (view.kind === 'free') {
      content = (
        <>
          <FreeDay />
          {after}
        </>
      );
    } else {
      content = (
        <>
          {view.cards.map((card) => (
            <TodayCard key={card.appointment.id} card={card} workplaces={workplaces} />
          ))}
          {view.later.length === 0 ? null : (
            <>
              <p className="eyebrow">Depois</p>
              <ul className="rows" aria-label="Depois">
                {view.later.map((appointment) => (
                  <Row key={appointment.id} appointment={appointment} workplaces={workplaces} />
                ))}
              </ul>
            </>
          )}
          {view.kind === 'over' ? <DayOver /> : null}
          {view.kind === 'over' ? <NextLine next={view.next} today={now.day} /> : null}
          <Earlier earlier={view.earlier} workplaces={workplaces} />
          {view.kind === 'over' ? <UpdatedAt at={rows.dataUpdatedAt} timeZone={timeZone} /> : null}
          <Fab />
        </>
      );
    }
  }
  return (
    <Shell
      title="Hoje"
      line={longDate(now.day)}
      tab="hoje"
      steps={<CanceladosLink today={now.day} />}
    >
      {content}
    </Shell>
  );
}

function Semana({ ready, de }: { ready: Ready; de: string | null }) {
  const { now, workplaces, base } = ready;
  const monday = weekOf(de, now.day);
  const rows = useWeekRows(monday);
  const reads = [...base.reads, rows];
  const state = stateOf(reads);
  let content;
  if (state !== 'ready' || rows.data === undefined) {
    content = (
      <State
        state={state === 'failed' ? 'failed' : 'loading'}
        onRetry={() => {
          retryAll(reads);
        }}
      />
    );
  } else {
    content = (
      <>
        <div className="week">
          {weekDays(rows.data, monday, now).map((day) => {
            const heading = day.isToday ? `${day.label} · hoje` : day.label;
            const id = `dia-${day.day}`;
            const head = (
              <p id={id} className={day.isToday ? 'week__day week__day--today' : 'week__day'}>
                {heading}
              </p>
            );
            if (day.rows.length === 0) {
              return (
                <section key={day.day} className="week__free" aria-labelledby={id}>
                  {head}
                  <p className="week__free-text">Livre</p>
                </section>
              );
            }
            return (
              <section key={day.day} className="week__section" aria-labelledby={id}>
                {head}
                {day.rows.map(({ appointment, status }) => (
                  <Link
                    key={appointment.id}
                    className={status === 'ended' ? 'week__row week__row--ended' : 'week__row'}
                    to={appointmentPath(appointment)}
                  >
                    <span className="week__time">{appointment.localStart}</span>
                    <PlaceDot workplace={workplaces.get(appointment.workplaceId)} />
                    <span className="week__who">
                      <span className="week__name">{appointment.patientName}</span>
                      <span className="week__place">
                        {workplaces.get(appointment.workplaceId)?.name}
                      </span>
                    </span>
                    {status === 'in-progress' ? <span className="week__now">agora</span> : null}
                    <FaltouTag appointment={appointment} />
                  </Link>
                ))}
              </section>
            );
          })}
        </div>
        <Fab />
      </>
    );
  }
  return (
    <Shell
      title="Semana"
      line={weekLabel(monday)}
      tab="semana"
      steps={<WeekSteps monday={monday} />}
    >
      {content}
    </Shell>
  );
}

/** "Semana anterior" and "Próxima semana": 7 days at a time, at `/semana?de=<Monday>`. */
function WeekSteps({ monday }: { monday: string }) {
  return (
    <div className="steps">
      <Link
        className="steps__step"
        to={`/semana?de=${addDays(monday, -7)}`}
        aria-label="Semana anterior"
      >
        <ChevronMark direction="left" />
      </Link>
      <Link
        className="steps__step"
        to={`/semana?de=${addDays(monday, 7)}`}
        aria-label="Próxima semana"
      >
        <ChevronMark direction="right" />
      </Link>
    </div>
  );
}

function ConsultaScreen({ ready, id, dia }: { ready: Ready; id: string; dia: string | undefined }) {
  if (dia === undefined) {
    return (
      <main className="consulta">
        <Consulta appointment={undefined} workplaces={ready.workplaces} now={ready.now} />
      </main>
    );
  }
  return <ConsultaOfDay ready={ready} id={id} dia={dia} />;
}

function ConsultaOfDay({ ready, id, dia }: { ready: Ready; id: string; dia: string }) {
  const rows = useDayRows(dia);
  const reads = [...ready.base.reads, rows];
  const state = stateOf(reads);
  return (
    <main className="consulta">
      {state !== 'ready' || rows.data === undefined ? (
        <State
          state={state === 'failed' ? 'failed' : 'loading'}
          onRetry={() => {
            retryAll(reads);
          }}
        />
      ) : (
        <Consulta
          appointment={rows.data.find((a) => a.id === id && a.localDate === dia)}
          workplaces={ready.workplaces}
          now={ready.now}
        />
      )}
    </main>
  );
}
