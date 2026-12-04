import { useLocation } from 'react-router';
import { OverlapSheet, SheetOverlay } from '../appointment/sheets.js';
import { useStatusChange } from '../appointment/use-status-change.js';
import type { Workplaces } from './parts.js';
import { dropToast, holdToast, useToast } from './toast.js';

/** The cancel message with "Desfazer", on the screen the cancel landed on (captures 15 and 33). */
export function CancelledMessage({ workplaces }: { workplaces: Workplaces }) {
  const toast = useToast();
  const location = useLocation();
  const change = useStatusChange(dropToast);
  if (toast === null || toast.path !== `${location.pathname}${location.search}`) {
    return null;
  }
  const { appointment } = toast;
  const undo = () => {
    holdToast();
    change.send({ id: appointment.id, status: 'scheduled', overlapConfirmed: false });
  };
  return (
    <>
      {change.failed ? (
        <div role="alert" className="toast">
          <p className="toast__text">
            Não conseguimos confirmar. Confira a conexão e tente de novo.
          </p>
          <button
            type="button"
            className="toast__action"
            disabled={change.busy}
            onClick={change.retry}
          >
            Tentar de novo
          </button>
        </div>
      ) : (
        <div role="status" className="toast">
          <p className="toast__text">
            Consulta de {appointment.patientName} cancelada. O horário ficou livre.
          </p>
          <button type="button" className="toast__action" disabled={change.busy} onClick={undo}>
            Desfazer
          </button>
        </div>
      )}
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
