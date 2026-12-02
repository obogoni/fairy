import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useRef, useState } from 'react';
import { Navigate } from 'react-router';
import type { Workplace } from '../../../shared/workplace.js';
import { ToothMark } from '../../common/brand.js';
import {
  createWorkplace,
  fetchWorkplaces,
  isNameTaken,
  isSignedOut,
  WORKPLACES_KEY,
} from './api.js';
import { LoadState } from './load-state.js';

/** Primeiro uso (captures 03 and 23): one field, no tour, then the week. */
export function PrimeiroUsoPage() {
  const queryClient = useQueryClient();
  const workplaces = useQuery({ queryKey: WORKPLACES_KEY, queryFn: fetchWorkplaces });
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  // A double tap reaches the handler twice before the disabled state renders.
  const sending = useRef(false);
  const create = useMutation({
    mutationFn: createWorkplace,
    onSuccess: (workplace) => {
      queryClient.setQueryData<Workplace[]>(WORKPLACES_KEY, (list = []) => [...list, workplace]);
    },
    onError: (failure) => {
      if (isNameTaken(failure)) {
        // A resent form whose first send was saved: the workplace exists, so first use is done.
        void queryClient.invalidateQueries({ queryKey: WORKPLACES_KEY });
      } else if (!isSignedOut(failure)) {
        setError('Não foi possível salvar. Tente de novo.');
      }
    },
    onSettled: () => {
      sending.current = false;
    },
  });

  if (workplaces.isPending || workplaces.isError) {
    return <LoadState failed={workplaces.isError} onRetry={() => void workplaces.refetch()} />;
  }
  if (workplaces.data.length > 0) {
    return <Navigate to="/" replace />;
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (sending.current) {
      return;
    }
    if (name.trim() === '') {
      setError('Dê um nome ao local.');
      return;
    }
    setError(null);
    sending.current = true;
    create.mutate(name);
  }

  return (
    <form className="screen screen--split primeiro-uso" onSubmit={submit} noValidate>
      <div className="primeiro-uso__body">
        <ToothMark size={48} />
        <h1 className="title">Onde você atende?</h1>
        <p className="lead">Dê um nome ao seu primeiro local. Só isso e sua semana já abre.</p>
        <div className="field">
          <label className="field__label" htmlFor="local">
            Nome do local
          </label>
          <input
            id="local"
            className="input input--large"
            type="text"
            autoFocus
            autoComplete="off"
            value={name}
            aria-invalid={error === null ? undefined : true}
            aria-describedby={error === null ? 'local-nota' : 'local-erro'}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          {error === null ? (
            <p id="local-nota" className="note">
              Outros locais você adiciona depois, em Ajustes.
            </p>
          ) : (
            <p id="local-erro" role="alert" className="error">
              {error}
            </p>
          )}
        </div>
      </div>
      <button type="submit" className="button button--primary" disabled={create.isPending}>
        Continuar
      </button>
    </form>
  );
}
