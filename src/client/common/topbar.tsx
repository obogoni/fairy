import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronMark, PlusMark, SettingsMark, ToothMark } from './brand.js';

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
      className="switch__option"
      to={view === option ? here : to}
      aria-current={view === option ? 'page' : undefined}
    >
      {name}
    </Link>
  );
  return (
    <header className="topbar">
      <Link className="topbar__logo" to="/" aria-label="Siso, ir para a agenda">
        <ToothMark size={32} />
        <span>siso</span>
      </Link>
      {view === undefined ? null : (
        <>
          <nav className="switch topbar__switch" aria-label="Visão">
            {option('semana', '/semana', 'Semana')}
            {option('mes', '/mes', 'Mês')}
          </nav>
          {period === undefined ? null : (
            <div className="topbar__week">
              <Link className="steps__step" to={period.previous} aria-label={STEPS[view].previous}>
                <ChevronMark direction="left" />
              </Link>
              <h1 ref={label} className="topbar__label" tabIndex={-1}>
                {period.label}
              </h1>
              <Link className="steps__step" to={period.next} aria-label={STEPS[view].next}>
                <ChevronMark direction="right" />
              </Link>
              {period.current ? null : (
                <Link
                  className="topbar__hoje"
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
      <div className="topbar__spacer" />
      <Link className="topbar__cancelados" to="/cancelados">
        Cancelados
      </Link>
      <Link className="topbar__agendar" to="/agendar" state={{ from: here }}>
        <PlusMark />
        Agendar
      </Link>
      <Link className="topbar__settings" to="/ajustes" aria-label="Ajustes">
        <SettingsMark />
      </Link>
    </header>
  );
}
