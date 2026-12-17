import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
import './month.css';
import { parseDay } from '../../../shared/local-date.js';
import { ChevronMark } from '../../common/brand.js';
import { appointmentPath } from '../../common/paths.js';
import { Place } from '../../common/place.js';
import { stateOf } from '../../common/reads.js';
import {
  dayBack,
  dayCount,
  dayNextLine,
  daySteps,
  dayTitle,
  dayView,
  freeDayText,
  monthAsked,
  monthDayPath,
  monthSteps,
  monthTitle,
  monthWeeks,
  type MonthWeek,
} from './month.js';
import { AgendaWaiting, FaltouTag, FreeDay, NextLineOf, type Workplaces } from './parts.js';
import { Shell } from './phone-shell.js';
import { type Base, type Ready, type Target, useDayAheadRows, useMonthRows } from './use-agenda.js';

/** The grid's weekday heads, Monday first: the phone's and the desktop's month. */
export const WEEKDAY_HEADS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const LEGEND = [
  { shade: 'free', text: 'Livre' },
  { shade: 'light', text: '1–2' },
  { shade: 'busy', text: '3–4' },
  { shade: 'full', text: '5 ou mais' },
] as const;

/** A legend swatch, by its shade: whole class names, so lint finds each (AD-046). */
const swatchClass = {
  free: 'legend__swatch legend__swatch--free',
  light: 'legend__swatch legend__swatch--light',
  busy: 'legend__swatch legend__swatch--busy',
  full: 'legend__swatch legend__swatch--full',
} as const;

/** A day of the phone's month, by its shade: whole class names, so lint finds each (AD-046). */
const dayClass = {
  free: 'month__day month__day--free',
  light: 'month__day month__day--light',
  busy: 'month__day month__day--busy',
  full: 'month__day month__day--full',
} as const;

/** What each shade means (`shadeOf`), under the phone's and the desktop's month. */
export function MonthLegend() {
  return (
    <ul className="legend" aria-label="Legenda">
      {LEGEND.map((item) => (
        <li key={item.shade} className="legend__item">
          <span className={swatchClass[item.shade]} aria-hidden="true" />
          {item.text}
        </li>
      ))}
    </ul>
  );
}

/** "Mês anterior" and "Próximo mês". */
function MonthSteps({ month }: { month: string }) {
  const steps = monthSteps(month);
  return (
    <div className="steps">
      <Link className="steps__step" to={steps.previous} aria-label="Mês anterior">
        <ChevronMark direction="left" />
      </Link>
      <Link className="steps__step" to={steps.next} aria-label="Próximo mês">
        <ChevronMark direction="right" />
      </Link>
    </div>
  );
}

/** The month's shell: the year over the month's name, its arrows and "Mês" selected. */
function MonthShell({ month, children }: { month: string; children: ReactNode }) {
  const title = monthTitle(month);
  return (
    <Shell title={title.name} line={title.year} tab="mes" steps={<MonthSteps month={month} />}>
      {children}
    </Shell>
  );
}

/** The month before the settings and workplaces are read: the title only once today is known. */
export function MesWaiting({
  target,
  base,
}: {
  target: Extract<Target, { view: 'mes' }>;
  base: Base;
}) {
  const waiting = <AgendaWaiting reads={base.reads} at="phone" />;
  if (base.now === undefined) {
    return (
      <Shell title="Mês" line={undefined} tab="mes">
        {waiting}
      </Shell>
    );
  }
  return <MonthShell month={monthAsked(target.de, base.now.day)}>{waiting}</MonthShell>;
}

function Grid({ weeks }: { weeks: MonthWeek[] }) {
  return (
    <section className="month" aria-label="Dias do mês">
      <div className="month__heads" aria-hidden="true">
        {WEEKDAY_HEADS.map((head) => (
          <span key={head}>{head}</span>
        ))}
      </div>
      <div className="month__days">
        {weeks.flat().map((cell, index) =>
          cell === null ? (
            <span key={`vazio-${String(index)}`} className="month__empty" aria-hidden="true" />
          ) : (
            <Link
              key={cell.day}
              className={
                cell.isToday ? `${dayClass[cell.shade]} month__day--today` : dayClass[cell.shade]
              }
              to={monthDayPath(cell.day)}
              aria-label={cell.label}
            >
              <span className="month__date">{cell.date}</span>
              <span className="month__count">{cell.count === 0 ? '' : cell.count}</span>
            </Link>
          ),
        )}
      </div>
    </section>
  );
}

/** The month on the phone (month-screens 01): how busy each day is, never who comes. */
export function Mes({ ready, de }: { ready: Ready; de: string | null }) {
  const { now, base } = ready;
  const month = monthAsked(de, now.day);
  const rows = useMonthRows(month);
  const reads = [...base.reads, rows];
  // Never a free day before the month is read (Must never 1).
  if (stateOf(reads) !== 'ready' || rows.data === undefined) {
    return (
      <MonthShell month={month}>
        <AgendaWaiting reads={reads} at="phone" />
      </MonthShell>
    );
  }
  return (
    <MonthShell month={month}>
      <Grid weeks={monthWeeks(rows.data, month, now.day)} />
      <MonthLegend />
      <p className="month__help">
        Quanto mais escuro, mais cheio o dia. Toque num dia para abrir a agenda dele.
      </p>
    </MonthShell>
  );
}

/** "Dia anterior" and "Próximo dia". */
function DaySteps({ day }: { day: string }) {
  const steps = daySteps(day);
  return (
    <div className="steps">
      <Link className="steps__step" to={steps.previous} aria-label="Dia anterior">
        <ChevronMark direction="left" />
      </Link>
      <Link className="steps__step" to={steps.next} aria-label="Próximo dia">
        <ChevronMark direction="right" />
      </Link>
    </div>
  );
}

/** The day's shell: "‹ Dezembro" over "Sexta, 18", its arrows, and "Mês" still selected. */
function DayShell({ day, children }: { day: string; children: ReactNode }) {
  const back = dayBack(day);
  return (
    <Shell
      title={dayTitle(day)}
      line={
        <Link className="back month__back" to={back.to}>
          <ChevronMark direction="left" />
          {back.label}
        </Link>
      }
      tab="mes"
      steps={<DaySteps day={day} />}
    >
      {children}
    </Shell>
  );
}

/** The day before the settings and workplaces are read; its title needs only its address. */
export function DiaWaiting({
  target,
  base,
}: {
  target: Extract<Target, { view: 'dia' }>;
  base: Base;
}) {
  const day = parseDay(target.dia);
  const waiting = <AgendaWaiting reads={base.reads} at="phone" />;
  return day === undefined ? (
    <Shell title="Mês" line={undefined} tab="mes">
      {waiting}
    </Shell>
  ) : (
    <DayShell day={day}>{waiting}</DayShell>
  );
}

/** A row of the day (month-screens 02): start, patient, place; it opens the appointment. */
function DayRow({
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
        className={status === 'ended' ? 'row month__row row--ended' : 'row month__row'}
        to={appointmentPath(appointment)}
        state={{ backDay: day }}
      >
        <span className="row__time">{appointment.localStart}</span>
        <span className="row__who">
          <span className="row__name">{appointment.patientName}</span>
          <span className="row__place">
            <Place workplace={workplaces.get(appointment.workplaceId)} />
          </span>
        </span>
        <FaltouTag appointment={appointment} />
      </Link>
    </li>
  );
}

/** A day opened from the month (month-screens 02 and 03); today too, never Hoje. */
export function Dia({ ready, dia }: { ready: Ready; dia: string | null }) {
  const day = parseDay(dia);
  if (day === undefined) {
    return <Navigate to="/mes" replace />;
  }
  return <DayOf ready={ready} day={day} />;
}

function DayOf({ ready, day }: { ready: Ready; day: string }) {
  const { now, workplaces, base } = ready;
  const rows = useDayAheadRows(day);
  const reads = [...base.reads, rows];
  // Never "Dia livre" before the day is read (Must never 1).
  if (stateOf(reads) !== 'ready' || rows.data === undefined) {
    return (
      <DayShell day={day}>
        <AgendaWaiting reads={reads} at="phone" />
      </DayShell>
    );
  }
  const view = dayView(rows.data, day, now);
  if (view.rows.length === 0) {
    return (
      <DayShell day={day}>
        <FreeDay text={freeDayText(day)} day={day} />
        {view.next === undefined ? null : <NextLineOf line={dayNextLine(view.next, now.day)} />}
      </DayShell>
    );
  }
  return (
    <DayShell day={day}>
      <p className="eyebrow">{dayCount(view.rows.length)}</p>
      <ul className="rows" aria-label="Consultas">
        {view.rows.map((row) => (
          <DayRow key={row.appointment.id} row={row} day={day} workplaces={workplaces} />
        ))}
      </ul>
    </DayShell>
  );
}
