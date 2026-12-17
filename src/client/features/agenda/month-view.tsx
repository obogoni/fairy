import type { ReactNode } from 'react';
import { Link } from 'react-router';
import './month.css';
import { ChevronMark } from '../../common/brand.js';
import { stateOf } from '../../common/reads.js';
import { monthAsked, monthSteps, monthTitle, monthWeeks, type MonthWeek } from './month.js';
import { AgendaWaiting } from './parts.js';
import { Shell } from './phone-shell.js';
import { type Base, type Ready, type Target, useMonthRows } from './use-agenda.js';

const WEEKDAY_HEADS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const LEGEND = [
  { shade: 'free', text: 'Livre' },
  { shade: 'light', text: '1–2' },
  { shade: 'busy', text: '3–4' },
  { shade: 'full', text: '5 ou mais' },
] as const;

/** The day an address in the grid opens: a date, no patient data (D4). */
export function monthDayPath(day: string): string {
  return `/mes/dia?dia=${day}`;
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
              className={`month__day month__day--${cell.shade}${cell.isToday ? ' month__day--today' : ''}`}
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
      <ul className="legend" aria-label="Legenda">
        {LEGEND.map((item) => (
          <li key={item.shade} className="legend__item">
            <span className={`legend__swatch legend__swatch--${item.shade}`} aria-hidden="true" />
            {item.text}
          </li>
        ))}
      </ul>
      <p className="month__help">
        Quanto mais escuro, mais cheio o dia. Toque num dia para abrir a agenda dele.
      </p>
    </MonthShell>
  );
}
