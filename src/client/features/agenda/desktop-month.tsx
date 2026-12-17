import { Link, useLocation, useNavigate } from 'react-router';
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
import { AgendaWaiting, Consulta, FaltouTag, type Workplaces } from './parts.js';
import { type Ready, useMonthRows } from './use-agenda.js';

const WEEKDAY_HEADS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const LEGEND = [
  { shade: 'free', text: 'Livre' },
  { shade: 'light', text: '1–2' },
  { shade: 'busy', text: '3–4' },
  { shade: 'full', text: '5 ou mais' },
] as const;

/** The month's grid on the desktop (month-screens 04): a click chooses a day, by its address. */
function Grid({ weeks, chosen }: { weeks: MonthWeek[]; chosen: string }) {
  const navigate = useNavigate();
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
          let mark = '';
          if (isChosen) {
            mark = ' dmonth__day--chosen';
          } else if (cell.isToday) {
            mark = ' dmonth__day--today';
          }
          return (
            <button
              key={cell.day}
              type="button"
              className={`dmonth__day dmonth__day--${cell.shade}${mark}`}
              aria-label={cell.label}
              aria-pressed={isChosen}
              onClick={() => {
                void navigate(monthDayPath(cell.day));
              }}
            >
              <span className="dmonth__date">{cell.date}</span>
              <span className="dmonth__count">{countLabel(cell.count)}</span>
            </button>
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
            <ul className="legend" aria-label="Legenda">
              {LEGEND.map((item) => (
                <li key={item.shade} className="legend__item">
                  <span
                    className={`legend__swatch legend__swatch--${item.shade}`}
                    aria-hidden="true"
                  />
                  {item.text}
                </li>
              ))}
            </ul>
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
