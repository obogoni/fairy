import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';
import { OverlapSheet, SheetOverlay, TAP_REFUSED } from '../../common/sheets.js';
import type { Workplaces } from './parts.js';
import {
  type CancelledToast,
  dropToast,
  holdToast,
  releaseToast,
  useDropToastOnLeave,
  useToast,
} from './toast.js';
import { useStatusChange } from './use-status-change.js';

/** Above every signed-in screen: opening another screen takes the cancel message away. */
export function CancelledToastScope() {
  useDropToastOnLeave();
  return <Outlet />;
}

/** The cancel message with "Desfazer", on the screen the cancel landed on (captures 15 and 33). */
export function CancelledMessage({ workplaces }: { workplaces: Workplaces }) {
  const toast = useToast();
  const location = useLocation();
  if (toast === null || toast.path !== `${location.pathname}${location.search}`) {
    return null;
  }
  // The agenda stays mounted across its paths: the key gives each message its own undo state.
  return <Message key={toast.serial} toast={toast} workplaces={workplaces} />;
}

function Message({ toast, workplaces }: { toast: CancelledToast; workplaces: Workplaces }) {
  const change = useStatusChange(dropToast, releaseToast);
  const { appointment } = toast;
  const undo = () => {
    holdToast();
    change.send({ id: appointment.id, status: 'scheduled', overlapConfirmed: false });
  };
  let message;
  if (change.failed) {
    message = (
      <Toast
        role="alert"
        text="Não conseguimos confirmar. Confira a conexão e tente de novo."
        action={{ label: 'Tentar de novo', busy: change.busy, onClick: change.retry }}
      />
    );
  } else if (change.refused) {
    message = <Toast role="alert" text={TAP_REFUSED} />;
  } else {
    message = (
      <Toast
        role="status"
        text={`Consulta de ${appointment.patientName} cancelada. O horário ficou livre.`}
        action={{ label: 'Desfazer', busy: change.busy, onClick: undo }}
      />
    );
  }
  return (
    <>
      {message}
      {change.state.name === 'overlap' ? (
        <SheetOverlay>
          <OverlapSheet
            collisions={change.state.collisions}
            workplaces={workplaces}
            busy={change.busy}
            onConfirm={change.confirmOverlap}
            onBack={dropToast}
            backLabel="Manter cancelada"
          />
        </SheetOverlay>
      ) : null}
    </>
  );
}

interface ToastAction {
  label: string;
  busy: boolean;
  onClick: () => void;
}

/** Above "+ Agendar" on the phone (capture 15), centred at the agenda's foot on desktop (33). */
function Toast({
  role,
  text,
  action,
}: {
  role: 'status' | 'alert';
  text: ReactNode;
  action?: ToastAction;
}) {
  return (
    <div
      role={role}
      className="fixed right-5 bottom-24 left-5 z-10 flex items-center gap-3 rounded-22 bg-indigo py-2.5 pr-2.5 pl-4.5 text-white md:right-auto md:bottom-8 md:left-1/2 md:-translate-x-1/2 md:gap-4 md:rounded-24 md:pl-5.5 md:shadow-toast"
    >
      <p className="grow text-15 leading-135 md:whitespace-nowrap">{text}</p>
      {action ? (
        <button
          type="button"
          className="min-h-11 shrink-0 cursor-pointer rounded-22 border-none bg-sun px-4 font-body text-15 font-bold text-indigo md:px-4.5"
          disabled={action.busy}
          onClick={action.onClick}
        >
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
