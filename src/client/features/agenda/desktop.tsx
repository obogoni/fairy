import { Link, Navigate, useLocation } from 'react-router';
import { parseDay } from '../../../shared/local-date.js';
import { workplaceColor } from '../../../shared/workplace.js';
import { agendaPath, appointmentPath } from '../../common/paths.js';
import { Place } from '../../common/place.js';
import { stateOf } from '../../common/reads.js';
import { type PeriodNav, Topbar } from '../../common/topbar.js';
import { eyebrowClass, pageClass } from '../../common/ui.js';
import { Cancelados } from './cancelados.js';
import {
  AgendaWaiting,
  Consulta,
  DayOver,
  FaltouTag,
  FreeDay,
  NextLine,
  TodayCard,
  UpdatedAt,
} from './parts.js';
import {
  canceladosPath,
  hojeView,
  isThisWeek,
  weekDays,
  weekLabel,
  weekOf,
  weekSteps,
} from './rules.js';
import { DesktopFrame, Panel } from './desktop-frame.js';
import { DesktopMonth } from './desktop-month.js';
import { chosenOnDesktop, monthBackDay, monthNav, monthOfDay } from './month.js';
import { useHojeRows, useWeekRows, type Base, type Ready, type Target } from './use-agenda.js';

/**
 * The week a path asks for: its `de`, the appointment's or Cancelados' `dia`, or the week that
 * holds today.
 */
function mondayOf(target: Target, today: string): string {
  if (target.view === 'semana') {
    return weekOf(target.de, today);
  }
  return weekOf(
    target.view === 'consulta' || target.view === 'cancelados' ? target.dia : null,
    today,
  );
}

function weekNav(monday: string, today: string): PeriodNav {
  return { label: weekLabel(monday), ...weekSteps(monday), current: isThisWeek(monday, today) };
}

/** The desktop before the settings and workplaces are read, or when they could not be. */
export function DesktopWaiting({ target, base }: { target: Target; base: Base }) {
  const { now } = base;
  const location = useLocation();
  // An appointment opened from the month waits under the month's header, as it will show.
  const backDay = target.view === 'consulta' ? monthBackDay(location.state) : undefined;
  const month = target.view === 'mes' || target.view === 'dia' || backDay !== undefined;
  let period;
  if (now !== undefined) {
    if (backDay !== undefined) {
      period = monthNav(monthOfDay(backDay), now.day);
    } else if (target.view === 'mes' || target.view === 'dia') {
      period = monthNav(chosenOnDesktop(target, now.day).month, now.day);
    } else {
      period = weekNav(mondayOf(target, now.day), now.day);
    }
  }
  return (
    <div className={pageClass}>
      <Topbar view={month ? 'mes' : 'semana'} period={period} />
      <AgendaWaiting reads={base.reads} at="desk" />
    </div>
  );
}

/** Today on the left and the week on the right, on one page (capture 20). */
export function DesktopAgenda({ target, ready }: { target: Target; ready: Ready }) {
  const location = useLocation();
  // An appointment opened from the month's left column opens over the month (Q3).
  const backDay = target.view === 'consulta' ? monthBackDay(location.state) : undefined;
  if (target.view === 'consulta' && backDay !== undefined) {
    return (
      <DesktopMonth
        chosen={{ month: monthOfDay(backDay), day: backDay }}
        consulta={{ id: target.id, dia: parseDay(target.dia) }}
        ready={ready}
      />
    );
  }
  if (target.view === 'cancelados' && parseDay(target.dia) === undefined) {
    return <Navigate to={canceladosPath(ready.now.day)} replace />;
  }
  if (target.view === 'mes' || target.view === 'dia') {
    return <DesktopMonth chosen={chosenOnDesktop(target, ready.now.day)} ready={ready} />;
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
  if (state === 'failed' || !todayReady || hoje.data === undefined) {
    body = <AgendaWaiting reads={reads} at="desk" />;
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
      <div className="flex items-start gap-6">
        <aside className="flex max-w-80 grow basis-70 flex-col gap-3" aria-label="Hoje">
          {view.kind === 'free' ? <FreeDay wide /> : null}
          {view.cards.map((card) => (
            <TodayCard key={card.appointment.id} card={card} workplaces={workplaces} wide />
          ))}
          {view.later.length === 0 ? null : (
            <div className="flex flex-col gap-2 rounded-24 bg-white p-4">
              <p className={`${eyebrowClass.line} mb-1`}>Depois, hoje</p>
              {view.later.map((appointment) => {
                const workplace = workplaces.get(appointment.workplaceId);
                return (
                  <div
                    key={appointment.id}
                    className="flex items-center gap-3 rounded-18 bg-lavender px-3 py-2.5"
                  >
                    <span className="w-11 shrink-0 text-15 font-bold">
                      {appointment.localStart}
                    </span>
                    <span className="min-w-0 grow">
                      <Link
                        className="block text-15 font-bold text-indigo no-underline wrap-anywhere"
                        to={appointmentPath(appointment)}
                      >
                        {appointment.patientName}
                      </Link>
                      <span className="flex items-center gap-1.5 text-12 text-muted">
                        <Place workplace={workplace} />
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
          <main className="flex min-w-0 grow-999 basis-160 justify-center gap-2 overflow-x-auto pt-45">
            <AgendaWaiting reads={[week]} at="week" />
          </main>
        ) : (
          <main
            className="grid min-w-0 grow-999 basis-160 gap-2 overflow-x-auto"
            style={{
              gridTemplateColumns: `repeat(${String(days.length)}, minmax(var(--min-width-week-column), 1fr))`,
            }}
          >
            {days.map((day) => {
              const id = `dia-${day.day}`;
              return (
                <section
                  key={day.day}
                  className={
                    day.isToday
                      ? 'flex min-w-0 flex-col gap-2 rounded-22 bg-mist p-3'
                      : 'flex min-w-0 flex-col gap-2 rounded-22 p-3'
                  }
                  aria-labelledby={id}
                >
                  <p
                    id={id}
                    className={day.isToday ? 'text-15 font-bold text-link' : 'text-15 font-bold'}
                  >
                    {day.isToday ? `${day.label} · hoje` : day.label}
                  </p>
                  {day.rows.length === 0 ? (
                    <p className="rounded-16 border-1.5 border-dashed border-border p-3.5 text-center text-14 text-muted">
                      Livre
                    </p>
                  ) : null}
                  {day.rows.map(({ appointment, status }) => {
                    const workplace = workplaces.get(appointment.workplaceId);
                    return (
                      <Link
                        key={appointment.id}
                        className={
                          status === 'ended'
                            ? 'flex flex-col gap-0.5 rounded-16 bg-white px-3 py-2.5 text-muted no-underline'
                            : 'flex flex-col gap-0.5 rounded-16 bg-white px-3 py-2.5 text-indigo no-underline'
                        }
                        to={appointmentPath(appointment)}
                        data-testid="week-card"
                        style={{
                          boxShadow: `inset 4px 0 0 ${workplaceColor(workplace?.position ?? 1)}`,
                        }}
                      >
                        <span className="text-13 font-bold">{appointment.localStart}</span>
                        <span className="text-15 leading-125 font-bold wrap-anywhere">
                          {appointment.patientName}
                        </span>
                        <span className="text-12 text-muted">{workplace?.name}</span>
                        <FaltouTag appointment={appointment} inCard />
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
    <DesktopFrame
      view="semana"
      period={weekNav(monday, now.day)}
      body={body}
      panel={panel}
      ready={ready}
    />
  );
}
