import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SettingsMark, ToothMark } from '../../common/brand.js';
import { titleClass } from '../../common/ui.js';
import { titleLineClass, ViewSwitch, type View } from './parts.js';

function PhoneBar() {
  return (
    <header className="flex min-h-11 items-center justify-between" data-testid="phone-bar">
      <Link
        className="flex items-center gap-2 font-title text-22 font-bold text-indigo no-underline"
        to="/"
        aria-label="Siso, ir para a agenda"
      >
        <ToothMark size={28} />
        <span>siso</span>
      </Link>
      <Link
        className="flex size-11 items-center justify-center rounded-22 bg-white"
        to="/ajustes"
        aria-label="Ajustes"
      >
        <SettingsMark />
      </Link>
    </header>
  );
}

/** Under a way back ("‹ Dezembro"), the arrows sit beside the title, at the head's foot. */
const headClass = {
  line: 'flex items-center justify-between',
  back: 'flex items-end justify-between',
} as const;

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
    <div className="box-border flex min-h-dvh flex-col gap-3.5 px-5 pt-4 pb-26">
      <PhoneBar />
      <main className="flex grow flex-col gap-3.5">
        <div className={back === undefined ? headClass.line : headClass.back}>
          <div>
            {back ??
              (line === undefined ? null : (
                <p className={titleLineClass} data-testid="title-line">
                  {line}
                </p>
              ))}
            <h1 className={titleClass.settings}>{title}</h1>
          </div>
          {steps}
        </div>
        <ViewSwitch selected={tab} />
        {children}
      </main>
    </div>
  );
}
