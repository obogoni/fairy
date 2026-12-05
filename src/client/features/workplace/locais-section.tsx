import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useState } from 'react';
import type { Workplace } from '../../../shared/workplace.js';
import { PlaceDot } from '../../common/place.js';
import { useSingleFlight } from '../../common/single-flight.js';
import { WORKPLACES_KEY } from '../../common/workplaces.js';
import { archiveWorkplace, isSignedOut } from './api.js';
import { ArchiveSheet } from './archive-sheet.js';
import { useCreateWorkplace } from './use-create-workplace.js';

/** The place "Arquivar" was used on, and its count once the server answered. */
interface Asking {
  workplace: Workplace;
  futureAppointments: number;
}

/**
 * LOCAIS on Ajustes (captures 18 and 36): every active workplace with its colour and "Arquivar",
 * and a field to add one.
 */
export function LocaisSection({ workplaces }: { workplaces: Workplace[] }) {
  const queryClient = useQueryClient();
  const [asking, setAsking] = useState<Asking | null>(null);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const once = useSingleFlight();
  // Unconfirmed it only counts; confirmed it archives the place and the lists are read again.
  const archive = useMutation({
    mutationFn: ({ workplace, confirmed }: { workplace: Workplace; confirmed: boolean }) =>
      archiveWorkplace(workplace.id, confirmed),
    onSuccess: (outcome, { workplace }) => {
      if (outcome.kind === 'asked') {
        setAsking({ workplace, futureAppointments: outcome.futureAppointments });
        return;
      }
      setAsking(null);
      void queryClient.invalidateQueries({ queryKey: WORKPLACES_KEY });
    },
    onError: (failure) => {
      if (!isSignedOut(failure)) {
        setArchiveError('Não foi possível arquivar. Tente de novo.');
      }
    },
  });

  function startArchive(workplace: Workplace, confirmed: boolean) {
    void once(() => {
      setArchiveError(null);
      // A failed archive is already reported by `onError`.
      return archive.mutateAsync({ workplace, confirmed }).catch(() => undefined);
    });
  }
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = useCreateWorkplace({
    onCreated: () => {
      setName('');
    },
    onNameTaken: () => {
      setError('Já existe um local com esse nome.');
    },
    onFailed: () => {
      setError('Não foi possível salvar. Tente de novo.');
    },
  });

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (name.trim() === '') {
      return;
    }
    setError(null);
    add.create(name);
  }

  return (
    <section className="card settings__section settings__section--locais">
      <h2 className="eyebrow">Locais</h2>
      <ul className="locais">
        {workplaces.map((workplace) => (
          <li key={workplace.id} className="locais__item">
            <PlaceDot workplace={workplace} large />
            <span className="locais__name">{workplace.name}</span>
            <button
              type="button"
              className="locais__archive"
              disabled={archive.isPending}
              aria-label={`Arquivar ${workplace.name}`}
              onClick={() => {
                startArchive(workplace, false);
              }}
            >
              Arquivar
            </button>
          </li>
        ))}
      </ul>
      <form className="locais__add" onSubmit={submit} noValidate>
        <label htmlFor="novo-local" className="visually-hidden">
          Nome do novo local
        </label>
        <input
          id="novo-local"
          className="input"
          type="text"
          autoComplete="off"
          placeholder="Nome do novo local"
          value={name}
          aria-invalid={error === null ? undefined : true}
          aria-describedby={error === null ? undefined : 'novo-local-erro'}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <button type="submit" className="button-small" disabled={add.pending}>
          Adicionar
        </button>
      </form>
      {error === null ? null : (
        <p id="novo-local-erro" role="alert" className="error">
          {error}
        </p>
      )}
      {archiveError !== null && asking === null ? (
        <p role="alert" className="error">
          {archiveError}
        </p>
      ) : null}
      {asking === null ? null : (
        <ArchiveSheet
          name={asking.workplace.name}
          futureAppointments={asking.futureAppointments}
          busy={archive.isPending}
          failed={archiveError !== null}
          onArchive={() => {
            startArchive(asking.workplace, true);
          }}
          onKeep={() => {
            setAsking(null);
            setArchiveError(null);
          }}
        />
      )}
    </section>
  );
}
