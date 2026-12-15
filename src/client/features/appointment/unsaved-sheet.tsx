import type { ReactNode } from 'react';
import type { Fields } from './fields.js';
import { unsavedLine } from './proposal.js';

/**
 * A proposal arrived while the tab holds another typed booking or edit: nothing is lost silently
 * (captures 09 and 27, AD-034; MC-32 for an edit).
 */
export function UnsavedSheet({
  kind,
  draft,
  today,
  place,
  onSwitch,
  onKeep,
}: {
  kind: 'booking' | 'edit';
  draft: Fields;
  today: string;
  place: string | undefined;
  onSwitch: () => void;
  onKeep: () => void;
}): ReactNode {
  const text = unsavedLine(draft, today, place, kind);
  return (
    <div className="unsaved-layer">
      <section
        className="unsaved"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sem-salvar"
        aria-describedby="sem-salvar-texto"
      >
        <h2 id="sem-salvar" className="unsaved__title">
          {kind === 'edit'
            ? 'Você tem uma alteração sem salvar'
            : 'Você tem uma consulta sem salvar'}
        </h2>
        <p id="sem-salvar-texto" className="unsaved__text">
          {text.line}
        </p>
        <div className="unsaved__actions">
          <button
            type="button"
            className="unsaved__button unsaved__button--primary"
            onClick={onSwitch}
          >
            Trocar pela do pedido
          </button>
          <button type="button" className="unsaved__button" onClick={onKeep}>
            {text.keep}
          </button>
        </div>
        <p className="unsaved__note">{text.note}</p>
      </section>
    </div>
  );
}
