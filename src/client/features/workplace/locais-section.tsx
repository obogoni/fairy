import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useRef, useState } from 'react';
import { type Workplace, workplaceColor } from '../../../shared/workplace.js';
import { createWorkplace, isNameTaken, isSignedOut, WORKPLACES_KEY } from './api.js';

/** LOCAIS on Ajustes: every workplace with its colour, and a field to add one. No Arquivar (AD-007). */
export function LocaisSection({ workplaces }: { workplaces: Workplace[] }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  // A double tap reaches the handler twice before the disabled state renders.
  const sending = useRef(false);
  const create = useMutation({
    mutationFn: createWorkplace,
    onSuccess: (workplace) => {
      queryClient.setQueryData<Workplace[]>(WORKPLACES_KEY, (list = []) => [...list, workplace]);
      setName('');
    },
    onError: (failure) => {
      if (isNameTaken(failure)) {
        setError('Já existe um local com esse nome.');
      } else if (!isSignedOut(failure)) {
        setError('Não foi possível salvar. Tente de novo.');
      }
    },
    onSettled: () => {
      sending.current = false;
    },
  });

  function submit(event: SubmitEvent) {
    event.preventDefault();
    if (sending.current || name.trim() === '') {
      return;
    }
    setError(null);
    sending.current = true;
    create.mutate(name);
  }

  return (
    <section className="card settings__section settings__section--locais">
      <h2 className="eyebrow">Locais</h2>
      <ul className="locais">
        {workplaces.map((workplace) => (
          <li key={workplace.id} className="locais__item">
            <span
              className="locais__dot"
              data-testid="workplace-dot"
              style={{ background: workplaceColor(workplace.position) }}
            />
            <span className="locais__name">{workplace.name}</span>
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
        <button type="submit" className="button-small" disabled={create.isPending}>
          Adicionar
        </button>
      </form>
      {error === null ? null : (
        <p id="novo-local-erro" role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
