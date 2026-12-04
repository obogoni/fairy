import { ArchiveMark } from '../../common/brand.js';
import { Sheet, SheetOverlay } from '../appointment/sheets.js';
import { futureLine } from './archive-text.js';

/**
 * "Arquivar <name>?" (captures 19 and 37): it always asks first (AD-024); the count line shows
 * only when the place has future appointments.
 */
export function ArchiveSheet({
  name,
  futureAppointments,
  busy,
  failed,
  onArchive,
  onKeep,
}: {
  name: string;
  futureAppointments: number;
  busy: boolean;
  failed: boolean;
  onArchive: () => void;
  onKeep: () => void;
}) {
  return (
    <SheetOverlay>
      <Sheet icon={<ArchiveMark />} tone="warning" title={`Arquivar ${name}?`}>
        {futureAppointments === 0 ? null : (
          <p className="sheet__text">
            <strong className="sheet__strong">{futureLine(futureAppointments)}</strong> Elas
            continuam na agenda, com o nome do local.
          </p>
        )}
        <p className="sheet__text">
          Depois de arquivado, o local não aparece para novas consultas nem para mover consultas.
          Para voltar a usar, adicione de novo pelo nome.
        </p>
        {failed ? (
          <p role="alert" className="error">
            Não foi possível arquivar. Tente de novo.
          </p>
        ) : null}
        <div className="sheet__actions">
          <button type="button" className="button button--dark" disabled={busy} onClick={onArchive}>
            {futureAppointments === 0 ? 'Arquivar' : 'Arquivar mesmo assim'}
          </button>
          <button type="button" className="button button--outline" disabled={busy} onClick={onKeep}>
            Manter local
          </button>
        </div>
      </Sheet>
    </SheetOverlay>
  );
}
