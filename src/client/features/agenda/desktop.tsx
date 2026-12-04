import { type ReactNode, useEffect, useRef } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import './desktop.css';
import { addDays, parseDay } from '../../../shared/local-date.js';
import { workplaceColor } from '../../../shared/workplace.js';
import { Topbar, type WeekNav } from '../../common/topbar.js';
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
} from './parts.js';
import {
  agendaPath,
  appointmentPath,
  canceladosPath,
  hojeView,
  weekDays,
  weekLabel,
  weekOf,
} from './rules.js';
import { CancelledMessage } from './toast-view.js';
import {
  retryAll,
  stateOf,
  useHojeRows,
  useWeekRows,
  type Base,
  type Ready,
  type Target,
} from './use-agenda.js';

/**
 * The week a path asks for: its `de`, the appointment's or Cancelados' `dia`, or the week that
 * holds today.
 */
function mondayOf(target: Target, today: string): string {
  if (target.view === 'semana') {
    return weekOf(target.de, today);
  }
  return weekOf(target.view === 'hoje' ? null : target.dia, today);
}

function weekNav(monday: string): WeekNav {
  return {
    label: weekLabel(monday),
    previous: `/semana?de=${addDays(monday, -7)}`,
    next: `/semana?de=${addDays(monday, 7)}`,
  };
}

/** The desktop before the settings and workplaces are read, or when they could not be. */
export function DesktopWaiting({ target, base }: { target: Target; base: Base }) {
  const monday = base.now === undefined ? undefined : mondayOf(target, base.now.day);
  return (
    <div className="page">
      <Topbar week={monday === undefined ? 'unknown' : weekNav(monday)} />
      {stateOf(base.reads) === 'failed' ? (
        <div className="desk__failure">
          <div className="desk__failure-column">
            <Failure
              onRetry={() => {
                retryAll(base.reads);
              }}
            />
          </div>
        </div>
      ) : (
        <div className="desk__loading">
          <Loader />
        </div>
      )}
    </div>
  );
}

/** Today on the left and the week on the right, on one page (capture 20). */
export function DesktopAgenda({ target, ready }: { target: Target; ready: Ready }) {
  if (target.view === 'cancelados' && parseDay(target.dia) === undefined) {
    return <Navigate to={canceladosPath(ready.now.day)} replace />;
  }
  return <DesktopPage target={target} ready={ready} />;
}

function DesktopPage({ target, ready }: { target: Target; ready: Ready }) {
  const { now, workplaces, timeZone, base } = ready;
  const monday = mondayOf(target, now.day);
  const hoje = useHojeRows(now.day);
  const week = useWeekRows(monday);
  const reads = [...base.reads, hoje, week];
  const state = stateOf(reads);
  // A failed read fails the whole page; only another week's first read leaves today in view.
  const todayReady = stateOf([...base.reads, hoje]) === 'ready';

  let body;
  if (state === 'failed') {
    body = (
      <div className="desk__failure">
        <div className="desk__failure-column">
          <Failure
            onRetry={() => {
              retryAll(reads);
            }}
          />
        </div>
      </div>
    );
  } else if (!todayReady || hoje.data === undefined) {
    body = (
      <div className="desk__loading">
        <Loader />
      </div>
    );
  } else {
    const view = hojeView(hoje.data, now);
    const after = (
      <>
        <NextLine next={view.next} today={now.day} />
        <UpdatedAt at={hoje.dataUpdatedAt} timeZone={timeZone} />
      </>
    );
    const days = week.data === undefined ? undefined : weekDays(week.data, monday, now);
    body = (
      <div className="desk__body">
        <aside className="desk__today" aria-label="Hoje">
          {view.kind === 'free' ? <FreeDay /> : null}
          {view.cards.map((card) => (
            <TodayCard key={card.appointment.id} card={card} workplaces={workplaces} />
          ))}
          {view.later.length === 0 ? null : (
            <div className="desk__later">
              <p className="eyebrow desk__later-title">Depois, hoje</p>
              {view.later.map((appointment) => {
                const workplace = workplaces.get(appointment.workplaceId);
                return (
                  <div key={appointment.id} className="desk__later-row">
                    <span className="desk__later-time">{appointment.localStart}</span>
                    <span className="desk__later-who">
                      <Link className="desk__later-name" to={appointmentPath(appointment)}>
                        {appointment.patientName}
                      </Link>
                      <span className="desk__later-place">
                        <PlaceDot workplace={workplace} />
                        {workplace?.name}
                      </span>
                    </span>
                    <FaltouTag appointment={appointment} />
                  </div>
                );
              })}
            </div>
          )}
          {view.kind === 'over' ? <DayOver /> : null}
          {view.kind === 'day' ? null : after}
        </aside>
        {days === undefined ? (
          <main className="desk__week desk__week--loading">
            <Loader />
          </main>
        ) : (
          <main
            className="desk__week"
            style={{
              gridTemplateColumns: `repeat(${String(days.length)}, minmax(var(--week-column-min), 1fr))`,
            }}
          >
            {days.map((day) => {
              const id = `dia-${day.day}`;
              return (
                <section
                  key={day.day}
                  className={day.isToday ? 'desk__day desk__day--today' : 'desk__day'}
                  aria-labelledby={id}
                >
                  <p id={id} className="desk__day-name">
                    {day.isToday ? `${day.label} · hoje` : day.label}
                  </p>
                  {day.rows.length === 0 ? <p className="desk__free">Livre</p> : null}
                  {day.rows.map(({ appointment, status }) => {
                    const workplace = workplaces.get(appointment.workplaceId);
                    return (
                      <Link
                        key={appointment.id}
                        className={
                          status === 'ended' ? 'desk__card desk__card--ended' : 'desk__card'
                        }
                        to={appointmentPath(appointment)}
                        data-testid="week-card"
                        style={{
                          boxShadow: `inset 4px 0 0 ${workplaceColor(workplace?.position ?? 1)}`,
                        }}
                      >
                        <span className="desk__card-time">{appointment.localStart}</span>
                        <span className="desk__card-name">{appointment.patientName}</span>
                        <span className="desk__card-place">{workplace?.name}</span>
                        <FaltouTag appointment={appointment} />
                      </Link>
                    );
                  })}
                </section>
              );
            })}
          </main>
        )}
      </div>
    );
  }

  let panel = null;
  if (target.view === 'consulta' && state === 'ready' && week.data !== undefined) {
    panel = (
      <Panel
        label="Consulta"
        closeTo={agendaPath(parseDay(target.dia) ?? now.day, now.day)}
        content={
          <Consulta
            appointment={week.data.find(
              (a) => a.id === target.id && a.localDate === parseDay(target.dia),
            )}
            workplaces={workplaces}
            now={now}
          />
        }
      />
    );
  } else if (target.view === 'cancelados') {
    panel = (
      <Panel
        label="Cancelados"
        closeTo="/"
        content={<Cancelados ready={ready} day={parseDay(target.dia) ?? now.day} />}
      />
    );
  }

  return (
    <>
      <div className="page" inert={panel !== null}>
        <Topbar week={weekNav(monday)} />
        {body}
      </div>
      {panel}
      <CancelledMessage workplaces={workplaces} />
    </>
  );
}

/**
 * An appointment or Cancelados as a side panel over the dimmed page, the week still in view
 * (captures 26 and 34).
 */
function Panel({
  label,
  closeTo,
  content,
}: {
  label: string;
  closeTo: string;
  content: ReactNode;
}) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        void navigate(closeTo);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [navigate, closeTo]);
  return (
    <div
      className="panel"
      data-testid="panel-dim"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          void navigate(closeTo);
        }
      }}
    >
      <div
        ref={dialog}
        className="panel__dialog"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        {content}
      </div>
    </div>
  );
}
