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
    <div className="fixed inset-0 z-20 bg-scrim md:flex md:items-center md:justify-center md:bg-transparent md:p-8">
      <section
        className="absolute inset-x-0 bottom-0 box-border flex max-h-dvh flex-col gap-3.5 overflow-y-auto rounded-t-28 bg-lavender px-5 pt-6 pb-7 md:static md:w-120 md:max-w-full md:gap-4 md:rounded-32 md:p-7 md:shadow-sheet"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="sem-salvar"
        aria-describedby="sem-salvar-texto"
      >
        <h2 id="sem-salvar" className="m-0 font-title text-22 font-semibold">
          {kind === 'edit'
            ? 'Você tem uma alteração sem salvar'
            : 'Você tem uma consulta sem salvar'}
        </h2>
        <p id="sem-salvar-texto" className="text-16 leading-145">
          {text.line}
        </p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            className="min-h-13 cursor-pointer rounded-26 border-none bg-lilac px-5 font-body text-16 font-bold text-white"
            onClick={onSwitch}
          >
            Trocar pela do pedido
          </button>
          <button
            type="button"
            className="min-h-13 cursor-pointer rounded-26 border-1.5 border-border bg-white px-5 font-body text-16 font-bold text-indigo"
            onClick={onKeep}
          >
            {text.keep}
          </button>
        </div>
        <p className="text-13 leading-150 text-muted">{text.note}</p>
      </section>
    </div>
  );
}
