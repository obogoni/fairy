import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import type { Appointment } from '../../../shared/appointment.js';
import { parseDay } from '../../../shared/local-date.js';
import { useAssistant } from '../../common/assistant.js';
import { longDate } from '../../common/format.js';
import { appointmentPath } from '../../common/paths.js';
import { PlaceDot, PlaceLine } from '../../common/place.js';
import { stateOf } from '../../common/reads.js';
import { eyebrowClass, Steps } from '../../common/ui.js';
import { PhoneAssistantBar, PhoneAssistantSheet } from './assistant.js';
import { Cancelados } from './cancelados.js';
import {
  AgendaWaiting,
  Consulta,
  ContactLinks,
  DayOver,
  FaltouTag,
  FreeDay,
  NextLine,
  rowClass,
  rowsClass,
  TodayCard,
  UpdatedAt,
  type Workplaces,
} from './parts.js';
import { Shell } from './phone-shell.js';
import { Dia, DiaWaiting, Mes, MesWaiting } from './month-view.js';
import {
  canceladosPath,
  cancelledLabel,
  earlierLine,
  hojeView,
  weekDays,
  weekLabel,
  weekOf,
  weekSteps,
} from './rules.js';
import { CancelledMessage } from './toast-view.js';
import {
  useCancelledRows,
  useDayRows,
  useHojeRows,
  useWeekRows,
  type Base,
  type Ready,
  type Target,
} from './use-agenda.js';

/** The appointment's screen, and Cancelados', on the phone (captures 08 and 15). */
const consultaPageClass = 'box-border flex min-h-dvh flex-col gap-4 px-5 pt-4 pb-7';

/** The phone before the settings and workplaces are read, or when they could not be. */
export function PhoneWaiting({ target, base }: { target: Target; base: Base }) {
  if (target.view === 'consulta' || target.view === 'cancelados') {
    return (
      <main className={consultaPageClass}>
        <AgendaWaiting reads={base.reads} at="consulta" />
      </main>
    );
  }
  if (target.view === 'mes') {
    return <MesWaiting target={target} base={base} />;
  }
  if (target.view === 'dia') {
    return <DiaWaiting target={target} base={base} />;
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
      <AgendaWaiting reads={base.reads} at="phone" />
    </Shell>
  );
}

export function PhoneAgenda({ target, ready }: { target: Target; ready: Ready }) {
  const assistant = useAssistant();
  // The assistant's bar and sheet are on Hoje, Semana and Mês (month-screens 01 to 03).
  const withAssistant = target.view !== 'consulta' && target.view !== 'cancelados';
  const sheet = withAssistant && assistant.open;
  return (
    <>
      <div inert={sheet}>
        <PhoneView target={target} ready={ready} />
        {withAssistant ? <PhoneAssistantBar /> : null}
      </div>
      {sheet ? <PhoneAssistantSheet today={ready.now.day} workplaces={ready.workplaces} /> : null}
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
  if (target.view === 'mes') {
    return <Mes ready={ready} de={target.de} />;
  }
  if (target.view === 'dia') {
    return <Dia ready={ready} dia={target.dia} />;
  }
  if (target.view === 'cancelados') {
    const day = parseDay(target.dia);
    if (day === undefined) {
      return <Navigate to={canceladosPath(ready.now.day)} replace />;
    }
    return (
      <main className={consultaPageClass}>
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
    <Link className="self-end text-14 font-semibold" to={canceladosPath(today)}>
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
  const phone = appointment.patientPhone;
  return (
    <li className="box-border flex min-h-17 items-center gap-3 rounded-20 bg-white py-3 pr-3 pl-4">
      <span className={ended === true ? rowClass.timeEnded : rowClass.time} data-testid="row-time">
        {appointment.localStart}
      </span>
      <span className={rowClass.who}>
        <Link
          className={ended === true ? rowClass.nameEnded : rowClass.name}
          to={appointmentPath(appointment)}
          data-testid="row-name"
        >
          {appointment.patientName}
        </Link>
        <PlaceLine workplace={workplace}>{phone === null ? ' · sem telefone' : null}</PlaceLine>
      </span>
      <FaltouTag appointment={appointment} />
      {phone === null ? null : (
        <ContactLinks name={appointment.patientName} phone={phone} look="row" />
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
        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-20 border-1.5 border-border bg-transparent px-4 py-0 text-left font-body text-muted"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span className="grow text-14" data-testid="earlier-line">
          {earlierLine(earlier)}
        </span>
        <span className="text-14 font-bold text-link" data-testid="earlier-toggle">
          {open ? 'Ocultar' : 'Ver'}
        </span>
      </button>
      {open ? (
        <ul className={rowsClass} aria-label="Mais cedo">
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
    content = <AgendaWaiting reads={reads} at="phone" />;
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
              <p className={eyebrowClass.line}>Depois</p>
              <ul className={rowsClass} aria-label="Depois">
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

/** A day's title in the week: in a card of its rows, or a free day's box; today's in the link colour. */
const weekDayClass = {
  section: 'mb-1 text-14 font-bold',
  sectionToday: 'mb-1 text-14 font-bold text-link',
  free: 'text-14 font-bold',
  freeToday: 'text-14 font-bold text-link',
} as const;

/** A week row's time and name, greyed once it has ended. */
const weekRowClass = {
  time: 'w-11 shrink-0 font-bold',
  timeEnded: 'w-11 shrink-0 font-bold text-muted',
  name: 'font-semibold wrap-anywhere',
  nameEnded: 'font-regular wrap-anywhere text-muted',
} as const;

function Semana({ ready, de }: { ready: Ready; de: string | null }) {
  const { now, workplaces, base } = ready;
  const monday = weekOf(de, now.day);
  const rows = useWeekRows(monday);
  const reads = [...base.reads, rows];
  const state = stateOf(reads);
  let content;
  if (state !== 'ready' || rows.data === undefined) {
    content = <AgendaWaiting reads={reads} at="phone" />;
  } else {
    content = (
      <>
        <div className="flex flex-col gap-3">
          {weekDays(rows.data, monday, now).map((day) => {
            const heading = day.isToday ? `${day.label} · hoje` : day.label;
            const id = `dia-${day.day}`;
            const free = day.rows.length === 0;
            let headClass: string = weekDayClass.section;
            if (free) {
              headClass = day.isToday ? weekDayClass.freeToday : weekDayClass.free;
            } else if (day.isToday) {
              headClass = weekDayClass.sectionToday;
            }
            const head = (
              <p id={id} className={headClass}>
                {heading}
              </p>
            );
            if (free) {
              return (
                <section
                  key={day.day}
                  className="flex items-center justify-between rounded-20 border-1.5 border-dashed border-border px-4 py-3"
                  aria-labelledby={id}
                >
                  {head}
                  <p className="text-14 text-muted">Livre</p>
                </section>
              );
            }
            return (
              <section
                key={day.day}
                className="flex flex-col gap-1 rounded-20 bg-white px-4 py-3"
                aria-labelledby={id}
              >
                {head}
                {day.rows.map(({ appointment, status }) => (
                  <Link
                    key={appointment.id}
                    className="flex min-h-11 items-center gap-3 text-15 text-indigo no-underline"
                    to={appointmentPath(appointment)}
                    data-testid="week-row"
                  >
                    <span
                      className={status === 'ended' ? weekRowClass.timeEnded : weekRowClass.time}
                      data-testid="week-time"
                    >
                      {appointment.localStart}
                    </span>
                    <PlaceDot workplace={workplaces.get(appointment.workplaceId)} />
                    <span className="flex min-w-0 grow flex-col">
                      <span
                        className={status === 'ended' ? weekRowClass.nameEnded : weekRowClass.name}
                        data-testid="week-name"
                      >
                        {appointment.patientName}
                      </span>
                      <span className="text-13 text-muted" data-testid="week-place">
                        {workplaces.get(appointment.workplaceId)?.name}
                      </span>
                    </span>
                    {status === 'in-progress' ? (
                      <span
                        className="shrink-0 rounded-pill bg-sun-soft px-2 py-0.5 text-12 font-bold text-amber"
                        data-testid="week-now"
                      >
                        agora
                      </span>
                    ) : null}
                    <FaltouTag appointment={appointment} />
                  </Link>
                ))}
              </section>
            );
          })}
        </div>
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
  const steps = weekSteps(monday);
  return (
    <Steps
      previous={{ to: steps.previous, label: 'Semana anterior' }}
      next={{ to: steps.next, label: 'Próxima semana' }}
    />
  );
}

function ConsultaScreen({ ready, id, dia }: { ready: Ready; id: string; dia: string | undefined }) {
  if (dia === undefined) {
    return (
      <main className={consultaPageClass}>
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
    <main className={consultaPageClass}>
      {state !== 'ready' || rows.data === undefined ? (
        <AgendaWaiting reads={reads} at="consulta" />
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
