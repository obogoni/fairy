import { ArchiveMark } from '../../common/brand.js';
import { Sheet, SheetActions, SheetOverlay, SheetText } from '../../common/sheets.js';
import { Button, errorClass } from '../../common/ui.js';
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
          <SheetText>
            <strong className="text-indigo">{futureLine(futureAppointments)}</strong> Elas continuam
            na agenda, com o nome do local.
          </SheetText>
        )}
        <SheetText>
          Depois de arquivado, o local não aparece para novas consultas nem para mover consultas.
          Para voltar a usar, adicione de novo pelo nome.
        </SheetText>
        {failed ? (
          <p role="alert" className={errorClass}>
            Não foi possível arquivar. Tente de novo.
          </p>
        ) : null}
        <SheetActions>
          <Button variant="dark" type="button" disabled={busy} onClick={onArchive}>
            {futureAppointments === 0 ? 'Arquivar' : 'Arquivar mesmo assim'}
          </Button>
          <Button variant="outline" type="button" disabled={busy} onClick={onKeep}>
            Manter local
          </Button>
        </SheetActions>
      </Sheet>
    </SheetOverlay>
  );
}
