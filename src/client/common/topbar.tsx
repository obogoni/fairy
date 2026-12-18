import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronMark, PlusMark, SettingsMark, ToothMark } from './brand.js';
import { labelClass, optionClass, stepClass } from './ui.js';

/** The week or month the agenda shows: its label, where the arrows lead, and whether it holds today. */
export interface PeriodNav {
  label: string;
  previous: string;
  next: string;
  current: boolean;
}

/** The desktop agenda's views (AD-043, AD-044); Hoje is the left column of the week. */
export type DeskView = 'semana' | 'mes';

const STEPS = {
  semana: { previous: 'Semana anterior', next: 'Próxima semana', home: '/' },
  mes: { previous: 'Mês anterior', next: 'Próximo mês', home: '/mes' },
} as const;

/**
 * The desktop header (captures 20, 33 and 36; month-screens 04): the logo, "Cancelados",
 * "+ Agendar" and Ajustes. Cancelados opens on today. The agenda adds the "Semana | Mês" switch
 * (AD-043, AD-044) and, once its week or month is known, its arrows, with "Hoje" beside them on
 * any week or month but this one. The phone's screens draw their own top row.
 */
export function Topbar({
  view,
  period,
}: {
  view?: DeskView | undefined;
  period?: PeriodNav | undefined;
}) {
  const location = useLocation();
  const here = `${location.pathname}${location.search}`;
  const label = useRef<HTMLHeadingElement>(null);
  // "Hoje" removes itself once this week or month is shown: its focus moves to the label.
  const focusLabel = (location.state as { focus?: unknown } | null)?.focus === 'week-label';
  const hasLabel = period !== undefined;
  useEffect(() => {
    if (focusLabel && hasLabel) {
      label.current?.focus();
    }
  }, [focusLabel, hasLabel, location.key]);
  const option = (option: DeskView, to: string, name: string) => (
    <Link
      className={view === option ? optionClass.desk.on : optionClass.desk.off}
      to={view === option ? here : to}
      aria-current={view === option ? 'page' : undefined}
    >
      {name}
    </Link>
  );
  return (
    <header className="hidden md:flex md:flex-wrap md:items-center md:gap-4">
      <Link
        className="flex items-center gap-2 font-title text-24 font-bold text-indigo no-underline"
        to="/"
        aria-label="Siso, ir para a agenda"
      >
        <ToothMark size={32} />
        <span>siso</span>
      </Link>
      {view === undefined ? null : (
        <>
          <nav
            className="ml-3 grid auto-cols-29 grid-flow-col gap-1 rounded-24 bg-mist p-1"
            aria-label="Visão"
          >
            {option('semana', '/semana', 'Semana')}
            {option('mes', '/mes', 'Mês')}
          </nav>
          {period === undefined ? null : (
            <div className="flex items-center gap-2">
              <Link className={stepClass} to={period.previous} aria-label={STEPS[view].previous}>
                <ChevronMark direction="left" />
              </Link>
              <h1 ref={label} className="m-0 font-title text-24 font-semibold" tabIndex={-1}>
                {period.label}
              </h1>
              <Link className={stepClass} to={period.next} aria-label={STEPS[view].next}>
                <ChevronMark direction="right" />
              </Link>
              {period.current ? null : (
                <Link
                  className="flex min-h-11 items-center rounded-22 bg-white px-4.5 text-16 font-bold text-indigo no-underline"
                  to={STEPS[view].home}
                  state={{ focus: 'week-label' }}
                >
                  Hoje
                </Link>
              )}
            </div>
          )}
        </>
      )}
      <div className="grow" />
      <Link className={labelClass} to="/cancelados">
        Cancelados
      </Link>
      <Link
        className="flex min-h-12 items-center gap-2 rounded-24 bg-indigo px-5.5 text-16 font-bold text-white no-underline hover:text-white"
        to="/agendar"
        state={{ from: here }}
      >
        <PlusMark />
        Agendar
      </Link>
      <Link
        className="flex size-12 items-center justify-center rounded-24 bg-white"
        to="/ajustes"
        aria-label="Ajustes"
      >
        <SettingsMark />
      </Link>
    </header>
  );
}
