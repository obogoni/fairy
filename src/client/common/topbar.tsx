import { Link } from 'react-router';
import { SettingsMark, ToothMark } from './brand.js';

/**
 * The header: the siso logo and the Ajustes button (AD-005, until Appointment adds "Cancelados"
 * and "+ Agendar"). Ajustes shows it on the desktop only; the week shows it on the phone too.
 */
export function Topbar({ always = false }: { always?: boolean }) {
  return (
    <header className={always ? 'topbar topbar--always' : 'topbar'}>
      <Link className="topbar__logo" to="/" aria-label="Siso, ir para a agenda">
        <ToothMark size={32} />
        <span>siso</span>
      </Link>
      <div className="topbar__spacer" />
      <Link className="topbar__settings" to="/ajustes" aria-label="Ajustes">
        <SettingsMark />
      </Link>
    </header>
  );
}
