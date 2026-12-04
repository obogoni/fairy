import { Link, useLocation } from 'react-router';
import { ChevronMark, PlusMark, SettingsMark, ToothMark } from './brand.js';

/** The week the agenda shows: its label and where the arrows lead. */
export interface WeekNav {
  label: string;
  previous: string;
  next: string;
}

/**
 * The desktop header (captures 20, 33 and 36): the logo, "Cancelados", "+ Agendar" and Ajustes.
 * Cancelados opens on today. The agenda adds the "Hoje | Semana" switch, where "Semana"
 * is always the selected one (AD-015), and the week navigation once the week is known. The
 * phone's screens draw their own top row.
 */
export function Topbar({ week }: { week?: WeekNav | 'unknown' }) {
  const location = useLocation();
  const here = `${location.pathname}${location.search}`;
  return (
    <header className="topbar">
      <Link className="topbar__logo" to="/" aria-label="Siso, ir para a agenda">
        <ToothMark size={32} />
        <span>siso</span>
      </Link>
      {week === undefined ? null : (
        <>
          <nav className="switch topbar__switch" aria-label="Visão">
            <Link className="switch__option" to="/">
              Hoje
            </Link>
            <Link className="switch__option" to={here} aria-current="page">
              Semana
            </Link>
          </nav>
          {week === 'unknown' ? null : (
            <div className="topbar__week">
              <Link className="steps__step" to={week.previous} aria-label="Semana anterior">
                <ChevronMark direction="left" />
              </Link>
              <h1 className="topbar__label">{week.label}</h1>
              <Link className="steps__step" to={week.next} aria-label="Próxima semana">
                <ChevronMark direction="right" />
              </Link>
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
