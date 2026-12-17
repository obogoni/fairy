import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronMark, PlusMark, SettingsMark, ToothMark } from './brand.js';

/** The week the agenda shows: its label, where the arrows lead, and whether it holds today. */
export interface WeekNav {
  label: string;
  previous: string;
  next: string;
  current: boolean;
}

/**
 * The desktop header (captures 20, 33 and 36): the logo, "Cancelados", "+ Agendar" and Ajustes.
 * Cancelados opens on today. The agenda adds the view switch, "Semana" alone (AD-043), and the
 * week navigation once the week is known, with "Hoje" beside it on any week but this one. The
 * phone's screens draw their own top row.
 */
export function Topbar({ week }: { week?: WeekNav | 'unknown' }) {
  const location = useLocation();
  const here = `${location.pathname}${location.search}`;
  const label = useRef<HTMLHeadingElement>(null);
  // "Hoje" removes itself once this week is shown: its focus moves to the week's label.
  const focusLabel = (location.state as { focus?: unknown } | null)?.focus === 'week-label';
  const hasLabel = week !== undefined && week !== 'unknown';
  useEffect(() => {
    if (focusLabel && hasLabel) {
      label.current?.focus();
    }
  }, [focusLabel, hasLabel, location.key]);
  return (
    <header className="topbar">
      <Link className="topbar__logo" to="/" aria-label="Siso, ir para a agenda">
        <ToothMark size={32} />
        <span>siso</span>
      </Link>
      {week === undefined ? null : (
        <>
          <nav className="switch topbar__switch" aria-label="Visão">
            <Link className="switch__option" to={here} aria-current="page">
              Semana
            </Link>
          </nav>
          {week === 'unknown' ? null : (
            <div className="topbar__week">
              <Link className="steps__step" to={week.previous} aria-label="Semana anterior">
                <ChevronMark direction="left" />
              </Link>
              <h1 ref={label} className="topbar__label" tabIndex={-1}>
                {week.label}
              </h1>
              <Link className="steps__step" to={week.next} aria-label="Próxima semana">
                <ChevronMark direction="right" />
              </Link>
              {week.current ? null : (
                <Link className="topbar__hoje" to="/" state={{ focus: 'week-label' }}>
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
