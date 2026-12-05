import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { Settings, UpdateSettingsRequest } from '../../../shared/settings.js';
import { SETTINGS_KEY } from '../../common/settings.js';
import { isSignedOut, updateSettings } from './api.js';
import { durationChoices, timeZoneChoices } from './settings-options.js';

type Field = keyof Settings;

/** AGENDA on Ajustes: each choice saves at once; a failed save puts the old value back. */
export function AgendaSection({ settings }: { settings: Settings }) {
  const queryClient = useQueryClient();
  const [failed, setFailed] = useState<Field | null>(null);
  const save = useMutation({
    mutationFn: updateSettings,
    onMutate: (change: UpdateSettingsRequest) => {
      const previous = queryClient.getQueryData<Settings>(SETTINGS_KEY);
      queryClient.setQueryData<Settings>(SETTINGS_KEY, (current) =>
        current === undefined ? current : ({ ...current, ...change } as Settings),
      );
      return { previous };
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(SETTINGS_KEY, saved);
    },
    onError: (failure, change, context) => {
      queryClient.setQueryData(SETTINGS_KEY, context?.previous);
      if (!isSignedOut(failure)) {
        setFailed(
          change.defaultDurationMinutes === undefined ? 'timeZone' : 'defaultDurationMinutes',
        );
      }
    },
    // Overlapping saves can roll back to a stale snapshot; the server's value settles it.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: SETTINGS_KEY });
    },
  });

  const failure = (
    <p className="error" role="alert">
      Não foi possível salvar. Tente de novo.
    </p>
  );

  return (
    <section className="card settings__section settings__section--agenda">
      <h2 className="eyebrow">Agenda</h2>
      <div className="field field--small">
        <label className="field__label field__label--small" htmlFor="duracao">
          Duração padrão
        </label>
        <select
          id="duracao"
          className="select"
          value={settings.defaultDurationMinutes}
          onChange={(event) => {
            const choice = durationChoices.find(
              (option) => String(option.value) === event.target.value,
            );
            if (choice !== undefined) {
              setFailed(null);
              save.mutate({ defaultDurationMinutes: choice.value });
            }
          }}
        >
          {durationChoices.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {failed === 'defaultDurationMinutes' ? (
          failure
        ) : (
          <p className="hint">Vale para as próximas consultas.</p>
        )}
      </div>
      <div className="field field--small">
        <label className="field__label field__label--small" htmlFor="fuso">
          Fuso horário
        </label>
        <select
          id="fuso"
          className="select"
          value={settings.timeZone}
          onChange={(event) => {
            const choice = timeZoneChoices.find((option) => option.value === event.target.value);
            if (choice !== undefined) {
              setFailed(null);
              save.mutate({ timeZone: choice.value });
            }
          }}
        >
          {timeZoneChoices.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {failed === 'timeZone' ? (
          failure
        ) : (
          <p className="hint">Só muda o que é "hoje" e "agora". Horários marcados não mudam.</p>
        )}
      </div>
    </section>
  );
}
