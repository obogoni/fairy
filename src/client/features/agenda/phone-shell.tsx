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

/**
 * Hoje, Semana and Mês share the header, the title and the tabs (captures 04 and 05, month-screens
 * 01 to 03). Over the title, a line ("2026") or a way back ("‹ Dezembro").
 */
export function Shell({
  title,
  line,
  back,
  tab,
  steps,
  children,
}: {
  title: string;
  line?: string | undefined;
  back?: ReactNode;
  tab: View;
  steps?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="agenda">
      <PhoneBar />
      <main className="agenda__main">
        <div className={back === undefined ? headClass.line : headClass.back}>
          <div>
            {back ?? (line === undefined ? null : <p className="agenda__line">{line}</p>)}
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
