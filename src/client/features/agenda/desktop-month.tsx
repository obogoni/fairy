import { useNavigate } from 'react-router';
import './month.css';
import './desktop-month.css';
import { stateOf } from '../../common/reads.js';
import { DesktopFrame } from './desktop-frame.js';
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
import { AgendaWaiting } from './parts.js';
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

/**
 * The month on the desktop (month-screens 04 and 05): the chosen day on the left, where today sits
 * on the week, and the month on the right, in the week's place.
 */
export function DesktopMonth({
  chosen,
  ready,
}: {
  chosen: { month: string; day: string };
  ready: Ready;
}) {
  const { now, base } = ready;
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

  return (
    <DesktopFrame
      view="mes"
      period={monthNav(chosen.month, now.day)}
      body={body}
      panel={null}
      ready={ready}
    />
  );
}
