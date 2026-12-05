import { Outlet, useLocation } from 'react-router';
import { OverlapSheet, SheetOverlay, TAP_REFUSED } from '../../common/sheets.js';
import type { Workplaces } from './parts.js';
import './toast.css';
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
      <div role="alert" className="toast">
        <p className="toast__text">Não conseguimos confirmar. Confira a conexão e tente de novo.</p>
        <button
          type="button"
          className="toast__action"
          disabled={change.busy}
          onClick={change.retry}
        >
          Tentar de novo
        </button>
      </div>
    );
  } else if (change.refused) {
    message = (
      <div role="alert" className="toast">
        <p className="toast__text">{TAP_REFUSED}</p>
      </div>
    );
  } else {
    message = (
      <div role="status" className="toast">
        <p className="toast__text">
          Consulta de {appointment.patientName} cancelada. O horário ficou livre.
        </p>
        <button type="button" className="toast__action" disabled={change.busy} onClick={undo}>
          Desfazer
        </button>
      </div>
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
