import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useState } from 'react';
import { Navigate } from 'react-router';
import { ToothMark } from '../../common/brand.js';
import { LoadState } from '../../common/reads.js';
import { WORKPLACES_KEY, workplacesQuery } from '../../common/workplaces.js';
import { useCreateWorkplace } from './use-create-workplace.js';

/** Primeiro uso (captures 03 and 23): one field, no tour, then the week. */
export function PrimeiroUsoPage() {
  const queryClient = useQueryClient();
  const workplaces = useQuery(workplacesQuery());
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = useCreateWorkplace({
    onCreated: () => undefined,
    // A resent form whose first send was saved: the workplace exists, so first use is done.
    onNameTaken: () => {
      void queryClient.invalidateQueries({ queryKey: WORKPLACES_KEY });
    },
    onFailed: () => {
      setError('Não foi possível salvar. Tente de novo.');
    },
  });

  if (workplaces.isPending || workplaces.isError) {
    return <LoadState reads={[workplaces]} />;
  }
  if (workplaces.data.length > 0) {
    return <Navigate to="/" replace />;
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (name.trim() === '') {
      setError('Dê um nome ao local.');
      return;
    }
    setError(null);
    add.create(name);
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
      <button type="submit" className="button button--primary" disabled={add.pending}>
        Continuar
      </button>
    </form>
  );
}
