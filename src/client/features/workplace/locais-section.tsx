import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useState } from 'react';
import type { Workplace } from '../../../shared/workplace.js';
import { PlaceDot } from '../../common/place.js';
import { useSingleFlight } from '../../common/single-flight.js';
import {
  Button,
  Card,
  errorClass,
  eyebrowClass,
  hiddenClass,
  inputClass,
} from '../../common/ui.js';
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
    <Card look="locais">
      <h2 className={eyebrowClass.heading}>Locais</h2>
      <ul className="m-0 list-none p-0">
        {workplaces.map((workplace) => (
          <li key={workplace.id} className="flex min-h-11 items-center gap-2.5">
            <PlaceDot workplace={workplace} large />
            <span className="grow text-16 font-semibold">{workplace.name}</span>
            <button
              type="button"
              className="shrink-0 cursor-pointer border-none bg-transparent px-1 py-3 font-body text-14 font-bold text-link underline hover:text-indigo"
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
      <form className="flex gap-2 pt-1.5" onSubmit={submit} noValidate>
        <label htmlFor="novo-local" className={hiddenClass}>
          Nome do novo local
        </label>
        <input
          id="novo-local"
          className={`${inputClass.normal} min-w-0 grow`}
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
        <Button variant="small" type="submit" disabled={add.pending}>
          Adicionar
        </Button>
      </form>
      {error === null ? null : (
        <p id="novo-local-erro" role="alert" className={errorClass}>
          {error}
        </p>
      )}
      {archiveError !== null && asking === null ? (
        <p role="alert" className={errorClass}>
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
    </Card>
  );
}
