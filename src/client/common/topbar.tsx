import { Link } from 'react-router';
import { PlusMark, SettingsMark, ToothMark } from './brand.js';

/**
 * The header: the siso logo, "+ Agendar" and the Ajustes button, without "Cancelados" until
 * Appointment changes (AD-010). Ajustes shows it on the desktop only; the day list shows it on the
 * phone too, where "+ Agendar" floats instead. `fromDay` is the day the booking form returns to.
 */
export function Topbar({ always = false, fromDay }: { always?: boolean; fromDay?: string }) {
  return (
    <header className={always ? 'topbar topbar--always' : 'topbar'}>
      <Link className="topbar__logo" to="/" aria-label="Siso, ir para a agenda">
        <ToothMark size={32} />
        <span>siso</span>
      </Link>
      <div className="topbar__spacer" />
      <Link className="topbar__agendar" to="/agendar" state={{ fromDay }}>
        <PlusMark />
        Agendar
      </Link>
      <Link className="topbar__settings" to="/ajustes" aria-label="Ajustes">
        <SettingsMark />
      </Link>
    </header>
  );
}
