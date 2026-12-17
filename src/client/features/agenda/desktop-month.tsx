import { Link, useLocation } from 'react-router';
import './month.css';
import './desktop-month.css';
import { appointmentPath } from '../../common/paths.js';
import { Place } from '../../common/place.js';
import { stateOf } from '../../common/reads.js';
import { DesktopFrame, Panel } from './desktop-frame.js';
import {
  chosenCount,
  chosenKicker,
  chosenTitle,
  countLabel,
  dayView,
  monthDayPath,
  monthNav,
  monthWeeks,
  type MonthWeek,
} from './month.js';
import { MonthLegend, WEEKDAY_HEADS } from './month-view.js';
import { AgendaWaiting, Consulta, FaltouTag, type Workplaces } from './parts.js';

/** A day of the desktop month, by its shade: whole class names, so lint finds each (AD-046). */
const dayClass = {
  free: 'dmonth__day dmonth__day--free',
  light: 'dmonth__day dmonth__day--light',
  busy: 'dmonth__day dmonth__day--busy',
  full: 'dmonth__day dmonth__day--full',
} as const;
import { type Ready, useMonthRows } from './use-agenda.js';

/** The month's grid on the desktop (month-screens 04): each day links to itself, chosen. */
function Grid({ weeks, chosen }: { weeks: MonthWeek[]; chosen: string }) {
  return (
    <section className="dmonth__grid" aria-label="Dias do mês">
      <div className="dmonth__heads" aria-hidden="true">
        {WEEKDAY_HEADS.map((head) => (
          <span key={head}>{head}</span>
        ))}
      </div>
      <div className="dmonth__days">
        {weeks.flat().map((cell, index) => {
          if (cell === null) {
            return <span key={`vazio-${String(index)}`} aria-hidden="true" />;
          }
          const isChosen = cell.day === chosen;
          let markClass = '';
          if (isChosen) {
            markClass = ' dmonth__day--chosen';
          } else if (cell.isToday) {
            markClass = ' dmonth__day--today';
          }
          return (
            <Link
              key={cell.day}
              className={`${dayClass[cell.shade]}${markClass}`}
              to={monthDayPath(cell.day)}
              aria-label={cell.label}
              aria-current={isChosen ? 'true' : undefined}
            >
              <span className="dmonth__date">{cell.date}</span>
              <span className="dmonth__count">{countLabel(cell.count)}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** A row of the chosen day: start, patient, place; it opens the appointment over the month. */
function ChosenRow({
  row,
  day,
  workplaces,
}: {
  row: ReturnType<typeof dayView>['rows'][number];
  day: string;
  workplaces: Workplaces;
}) {
  const { appointment, status } = row;
  return (
    <li>
      <Link
        className={status === 'ended' ? 'dmonth__row dmonth__row--ended' : 'dmonth__row'}
        to={appointmentPath(appointment)}
        state={{ backDay: day }}
      >
        <span className="dmonth__row-time">{appointment.localStart}</span>
        <span className="dmonth__row-who">
          <span className="dmonth__row-name">{appointment.patientName}</span>
          <span className="dmonth__row-place">
            <Place workplace={workplaces.get(appointment.workplaceId)} />
          </span>
        </span>
        <FaltouTag appointment={appointment} />
      </Link>
    </li>
  );
}

/** A free chosen day (month-screens 05): "Agendar consulta" books on it, over the month. */
function ChosenFree({ day }: { day: string }) {
  const location = useLocation();
  return (
    <div className="dmonth__free">
      <p className="dmonth__free-title">Dia livre</p>
      <p className="dmonth__free-text">Nenhuma consulta, em nenhum local.</p>
      <Link
        className="dmonth__free-action"
        to="/agendar"
        state={{ from: `${location.pathname}${location.search}`, day }}
      >
        Agendar consulta
      </Link>
    </div>
  );
}

/**
 * The month on the desktop (month-screens 04 and 05): the chosen day on the left, where today sits
 * on the week, and the month on the right, in the week's place.
 */
export function DesktopMonth({
  chosen,
  consulta,
  ready,
}: {
  chosen: { month: string; day: string };
  /** An appointment opened from the left column: a side panel over the month (Q3). */
  consulta?: { id: string; dia: string | undefined } | undefined;
  ready: Ready;
}) {
  const { now, workplaces, base } = ready;
  const rows = useMonthRows(chosen.month);
  const reads = [...base.reads, rows];

  let body;
  // Never a grid, a free day or a left column before the month is read (Must never 1).
  if (stateOf(reads) !== 'ready' || rows.data === undefined) {
    body = <AgendaWaiting reads={reads} at="desk" />;
  } else {
    const day = dayView(rows.data, chosen.day, now);
    body = (
      <div className="dmonth">
        <aside className="dmonth__chosen" aria-label="Dia escolhido">
          <p className="dmonth__kicker">{chosenKicker(chosen.day, now.day)}</p>
          <h2 className="dmonth__title">{chosenTitle(chosen.day)}</h2>
          <p className="eyebrow dmonth__count-line">{chosenCount(day.rows.length)}</p>
          {day.rows.length === 0 ? (
            <ChosenFree day={chosen.day} />
          ) : (
            <ul className="dmonth__rows" aria-label="Consultas">
              {day.rows.map((row) => (
                <ChosenRow
                  key={row.appointment.id}
                  row={row}
                  day={chosen.day}
                  workplaces={workplaces}
                />
              ))}
            </ul>
          )}
        </aside>
        <main className="dmonth__month">
          <Grid weeks={monthWeeks(rows.data, chosen.month, now.day)} chosen={chosen.day} />
          <div className="dmonth__foot">
            <MonthLegend />
            <p className="dmonth__help">Clique num dia para ver as consultas ao lado.</p>
          </div>
        </main>
      </div>
    );
  }

  let panel = null;
  if (consulta !== undefined && rows.data !== undefined && stateOf(reads) === 'ready') {
    panel = (
      <Panel
        label="Consulta"
        closeTo={monthDayPath(chosen.day)}
        content={
          <Consulta
            appointment={rows.data.find(
              (a) => a.id === consulta.id && a.localDate === consulta.dia,
            )}
            workplaces={workplaces}
            now={now}
          />
        }
      />
    );
  }

  return (
    <DesktopFrame
      view="mes"
      period={monthNav(chosen.month, now.day)}
      body={body}
      panel={panel}
      ready={ready}
    />
  );
}
