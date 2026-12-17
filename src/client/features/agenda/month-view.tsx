import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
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

/** A legend swatch, and what each shade adds to it: whole class names (AD-046). */
const swatchClass = 'box-border size-4 rounded-5';
const swatchShadeClass = {
  free: 'border-1.5 border-dashed border-border',
  light: 'bg-mist',
  busy: 'bg-lilac-light',
  full: 'bg-link',
} as const;

/** The legend under the phone's month, and under the desktop's, which spaces it wider. */
const legendClass = {
  phone: 'm-0 flex list-none flex-wrap items-center gap-2.5 px-1 text-13 text-muted',
  wide: 'm-0 flex list-none flex-wrap items-center gap-4 p-0 text-13 text-muted',
} as const;

/** A day of the phone's month, what each shade adds to it, and today's outline (AD-046). */
const dayClass =
  'box-border flex h-13 flex-col items-center justify-between rounded-14 py-1.75 no-underline';
const dayShadeClass = {
  free: 'border-1.5 border-dashed border-border text-muted',
  light: 'bg-mist text-indigo',
  busy: 'bg-lilac-light text-indigo',
  full: 'bg-link text-white',
} as const;
const todayClass = 'outline-2.5 outline-sun outline-offset-1';

/** What each shade means (`shadeOf`), under the phone's and the desktop's (`wide`) month. */
export function MonthLegend({ wide = false }: { wide?: boolean }) {
  return (
    <ul className={wide ? legendClass.wide : legendClass.phone} aria-label="Legenda">
      {LEGEND.map((item) => (
        <li key={item.shade} className="flex items-center gap-1.5">
          <span className={`${swatchClass} ${swatchShadeClass[item.shade]}`} aria-hidden="true" />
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
    <section
      className="flex flex-col gap-1.5 rounded-20 bg-white px-2.5 py-3"
      aria-label="Dias do mês"
    >
      <div
        className="grid grid-cols-7 gap-1 text-center text-12 font-bold text-muted"
        aria-hidden="true"
      >
        {WEEKDAY_HEADS.map((head) => (
          <span key={head}>{head}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {weeks.flat().map((cell, index) =>
          cell === null ? (
            <span key={`vazio-${String(index)}`} aria-hidden="true" />
          ) : (
            <Link
              key={cell.day}
              className={`${dayClass} ${dayShadeClass[cell.shade]}${cell.isToday ? ` ${todayClass}` : ''}`}
              to={monthDayPath(cell.day)}
              aria-label={cell.label}
            >
              <span className="text-15 leading-18px font-bold">{cell.date}</span>
              <span className="text-11 leading-12px font-bold opacity-85">
                {cell.count === 0 ? '' : cell.count}
              </span>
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
      <p className="m-0 px-1 text-13 text-muted">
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
        <Link className="back -ml-1 inline-flex min-h-7 gap-0.5 text-15" to={back.to}>
          <ChevronMark direction="left" className="size-4.5" />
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
        className={
          status === 'ended'
            ? 'row row--ended min-h-15 px-4 py-2.5 text-indigo no-underline'
            : 'row min-h-15 px-4 py-2.5 text-indigo no-underline'
        }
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
