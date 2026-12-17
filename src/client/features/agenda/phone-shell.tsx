import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SettingsMark, ToothMark } from '../../common/brand.js';
import { ViewSwitch, type View } from './parts.js';

function PhoneBar() {
  return (
    <header className="agenda__bar">
      <Link className="agenda__logo" to="/" aria-label="Siso, ir para a agenda">
        <ToothMark size={28} />
        <span>siso</span>
      </Link>
      <Link className="agenda__settings" to="/ajustes" aria-label="Ajustes">
        <SettingsMark />
      </Link>
    </header>
  );
}

/** Under a way back ("‹ Dezembro"), the arrows sit beside the title, at the head's foot. */
const headClass = { line: 'agenda__head', back: 'agenda__head items-end' } as const;

/** A line over the title is a way back when it is a link, not text. */
function isWayBack(line: ReactNode): boolean {
  return line !== undefined && line !== null && typeof line !== 'string';
}

/**
 * Hoje, Semana and Mês share the header, the title and the tabs (captures 04 and 05, month-screens
 * 01 to 03). Over the title, a line ("2026") or a way back ("‹ Dezembro").
 */
export function Shell({
  title,
  line,
  tab,
  steps,
  children,
}: {
  title: string;
  line: ReactNode;
  tab: View;
  steps?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="agenda">
      <PhoneBar />
      <main className="agenda__main">
        <div className={isWayBack(line) ? headClass.back : headClass.line}>
          <div>
            {typeof line === 'string' ? <p className="agenda__line">{line}</p> : line}
            <h1 className="agenda__title">{title}</h1>
          </div>
          {steps}
        </div>
        <ViewSwitch selected={tab} />
        {children}
      </main>
    </div>
  );
}
