import { type ReactNode, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useAssistant } from '../../common/assistant.js';
import { type DeskView, type PeriodNav, Topbar } from '../../common/topbar.js';
import { pageClass } from '../../common/ui.js';
import { DesktopAssistantBar, DesktopAssistantPanel } from './assistant.js';
import { panelClass } from './parts.js';
import { CancelledMessage } from './toast-view.js';
import type { Ready } from './use-agenda.js';

/**
 * The desktop page around a view's body: the header, the assistant bar, and the side panel - an
 * appointment, Cancelados or the assistant's conversation (captures 23 to 26, 34).
 */
export function DesktopFrame({
  view,
  period,
  body,
  panel,
  ready,
}: {
  view: DeskView;
  period: PeriodNav;
  body: ReactNode;
  panel: ReactNode;
  ready: Ready;
}) {
  const assistant = useAssistant();
  const { conversation } = assistant;
  let shown = panel;
  if (shown === null && assistant.open && conversation !== null) {
    shown = (
      <DesktopAssistantPanel
        conversation={conversation}
        today={ready.now.day}
        workplaces={ready.workplaces}
      />
    );
  }
  return (
    <>
      <div className={pageClass} inert={shown !== null}>
        <Topbar view={view} period={period} />
        <DesktopAssistantBar />
        {body}
      </div>
      {shown}
      <CancelledMessage workplaces={ready.workplaces} />
    </>
  );
}

/**
 * An appointment or Cancelados as a side panel over the dimmed page, the week or the month still
 * in view (captures 26 and 34; FRY-69 Q3).
 */
export function Panel({
  label,
  closeTo,
  content,
}: {
  label: string;
  closeTo: string;
  content: ReactNode;
}) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        void navigate(closeTo);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [navigate, closeTo]);
  return (
    <div
      className={panelClass.dim}
      data-testid="panel-dim"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          void navigate(closeTo);
        }
      }}
    >
      <div
        ref={dialog}
        className={panelClass.consulta}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        {content}
      </div>
    </div>
  );
}
