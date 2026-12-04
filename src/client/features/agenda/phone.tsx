import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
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
import { formatPhone, longDate } from '../appointment/format.js';
import {
  DayOver,
  Failure,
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
  appointmentLine,
  appointmentPath,
  backLink,
  contactLinks,
  earlierLine,
  hojeView,
  type Now,
  weekDays,
  weekLabel,
  weekOf,
} from './rules.js';
import {
  retryAll,
  stateOf,
  useDayRows,
  useHojeRows,
  useWeekRows,
  type Base,
  type ReadState,
} from './use-agenda.js';

/** Which screen a path asks for; the desktop draws them all on one page. */
export type Target =
  | { view: 'hoje' }
  | { view: 'semana'; de: string | null }
  | { view: 'consulta'; id: string; dia: string | null };

/** What the views need once the settings and workplaces are read. */
export interface Ready {
  now: Now;
  timeZone: string;
  workplaces: Workplaces;
  base: Base;
}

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
        <ViewSwitch selected={tab} semanaTo="/semana" />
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
  if (target.view === 'consulta') {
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
  if (target.view === 'hoje') {
    return <Hoje ready={ready} />;
  }
  if (target.view === 'semana') {
    return <Semana ready={ready} de={target.de} />;
  }
  return <ConsultaScreen ready={ready} id={target.id} dia={parseDay(target.dia)} />;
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
    <Shell title="Hoje" line={longDate(now.day)} tab="hoje">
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
export function WeekSteps({ monday }: { monday: string }) {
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

/** One appointment: who, where, when, and the ways to reach the patient (capture 08). */
export function Consulta({
  appointment,
  workplaces,
  today,
}: {
  appointment: Appointment | undefined;
  workplaces: Workplaces;
  today: string;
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
  const back = backLink(appointment.localDate, today);
  const links = appointment.patientPhone === null ? null : contactLinks(appointment.patientPhone);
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
    </>
  );
}

function ConsultaScreen({ ready, id, dia }: { ready: Ready; id: string; dia: string | undefined }) {
  if (dia === undefined) {
    return (
      <main className="consulta">
        <Consulta appointment={undefined} workplaces={ready.workplaces} today={ready.now.day} />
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
          today={ready.now.day}
        />
      )}
    </main>
  );
}
