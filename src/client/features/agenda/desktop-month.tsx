import { Link, useLocation } from 'react-router';
import { appointmentPath } from '../../common/paths.js';
import { PlaceLine } from '../../common/place.js';
import { stateOf } from '../../common/reads.js';
import { eyebrowClass } from '../../common/ui.js';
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
import { type Ready, useMonthRows } from './use-agenda.js';

/**
 * A day of the desktop month, what each shade adds to it, and the outline of the chosen day and of
 * today: whole class names (AD-046). Below 1100 px a cell's sides narrow, so its count stays whole.
 */
const dayClass =
  'box-border flex h-23 min-w-0 flex-col items-start justify-between rounded-16 border-1.5 px-3 py-2.5 text-left font-body no-underline max-lg:px-2';
const dayShadeClass = {
  free: 'border-dashed border-border bg-transparent text-muted',
  light: 'border-mist bg-mist text-indigo',
  busy: 'border-lilac-light bg-lilac-light text-indigo',
  full: 'border-link bg-link text-white',
} as const;
const markClass = {
  chosen: 'outline-3 outline-offset-2 outline-indigo',
  today: 'outline-3 outline-offset-2 outline-sun',
  none: '',
} as const;

/** The month's grid on the desktop (month-screens 04): each day links to itself, chosen. */
function Grid({ weeks, chosen }: { weeks: MonthWeek[]; chosen: string }) {
  return (
    <section className="flex flex-col gap-2" aria-label="Dias do mês">
      <div
        className="grid grid-cols-7 gap-2 text-center text-13 font-bold text-muted"
        aria-hidden="true"
      >
        {WEEKDAY_HEADS.map((head) => (
          <span key={head}>{head}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {weeks.flat().map((cell, index) => {
          if (cell === null) {
            return <span key={`vazio-${String(index)}`} aria-hidden="true" />;
          }
          const isChosen = cell.day === chosen;
          let mark: keyof typeof markClass = 'none';
          if (isChosen) {
            mark = 'chosen';
          } else if (cell.isToday) {
            mark = 'today';
          }
          return (
            <Link
              key={cell.day}
              className={`${dayClass} ${dayShadeClass[cell.shade]} ${markClass[mark]}`}
              to={monthDayPath(cell.day)}
              aria-label={cell.label}
              aria-current={isChosen ? 'true' : undefined}
            >
              <span className="text-16 font-bold">{cell.date}</span>
              <span className="text-13 leading-120 font-bold opacity-85">
                {countLabel(cell.count)}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** A row of the chosen day, greyed once it has ended: its colour is added by status. */
const rowClass = 'flex items-center gap-3 rounded-18 bg-lavender px-3 py-2.5 no-underline';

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
        className={`${rowClass} ${status === 'ended' ? 'text-muted' : 'text-indigo'}`}
        to={appointmentPath(appointment)}
        state={{ backDay: day }}
      >
        <span className="w-11 shrink-0 text-15 font-bold">{appointment.localStart}</span>
        <span className="min-w-0 grow">
          <span className="block text-15 font-bold wrap-anywhere">{appointment.patientName}</span>
          <PlaceLine workplace={workplaces.get(appointment.workplaceId)} />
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
    <div className="flex flex-col items-center gap-2.5 rounded-18 border-1.5 border-dashed border-border px-2 py-5 text-center">
      <p className="m-0 font-title text-20 font-semibold">Dia livre</p>
      <p className="m-0 text-14 text-muted">Nenhuma consulta, em nenhum local.</p>
      <Link
        className="flex min-h-11 items-center rounded-22 bg-lilac px-5 text-15 font-bold text-white no-underline"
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
      <div className="flex flex-wrap items-start gap-6">
        {/* Content-box, as the source: its padding adds to the 280 px (month-screens 05). */}
        <aside
          className="box-content flex max-w-80 grow basis-70 flex-col gap-2 rounded-24 bg-white px-4 pt-5 pb-4"
          aria-label="Dia escolhido"
        >
          <p className="m-0 text-14 font-bold text-link">{chosenKicker(chosen.day, now.day)}</p>
          <h2 className="m-0 font-title text-24 font-semibold">{chosenTitle(chosen.day)}</h2>
          <p className={`${eyebrowClass.line} mb-1.5`}>{chosenCount(day.rows.length)}</p>
          {day.rows.length === 0 ? (
            <ChosenFree day={chosen.day} />
          ) : (
            <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Consultas">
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
        {/* Content-box: its 640 px basis is the grid, the padding outside it (Preflight, FRY-87). */}
        <main className="box-content flex min-w-0 grow-999 basis-160 flex-col gap-2 rounded-24 bg-white p-4">
          <Grid weeks={monthWeeks(rows.data, chosen.month, now.day)} chosen={chosen.day} />
          <div className="flex flex-wrap items-center gap-4 px-1 pt-1.5">
            <MonthLegend wide />
            <p className="m-0 text-13 text-muted">Clique num dia para ver as consultas ao lado.</p>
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
