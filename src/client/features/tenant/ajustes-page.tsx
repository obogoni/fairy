import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { forgetBooking } from '../appointment/draft.js';
import { AgendaSection } from '../workplace/agenda-section.js';
import { fetchSettings, fetchWorkplaces, SETTINGS_KEY, WORKPLACES_KEY } from '../workplace/api.js';
import { LoadState } from '../workplace/load-state.js';
import { LocaisSection } from '../workplace/locais-section.js';
import { endAllSessions, signedOut } from './api.js';
import { Topbar } from '../../common/topbar.js';

/**
 * Ajustes (captures 18 and 36): LOCAIS without Arquivar (AD-007), AGENDA and CONTA. On the
 * desktop, the header shows the logo, "+ Agendar" and the Ajustes button (AD-010).
 */
export function AjustesPage() {
  const queryClient = useQueryClient();
  const workplaces = useQuery({ queryKey: WORKPLACES_KEY, queryFn: fetchWorkplaces });
  const settings = useQuery({ queryKey: SETTINGS_KEY, queryFn: fetchSettings });
  const signOut = useMutation({
    mutationFn: endAllSessions,
    onSuccess: () => {
      forgetBooking();
      signedOut(queryClient);
    },
  });

  if (workplaces.isPending || settings.isPending || workplaces.isError || settings.isError) {
    return (
      <LoadState
        failed={workplaces.isError || settings.isError}
        onRetry={() => {
          void workplaces.refetch();
          void settings.refetch();
        }}
      />
    );
  }

  return (
    <div className="page">
      <Topbar />
      <main className="settings">
        <Link className="back" to="/">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
          Agenda
        </Link>
        <h1 className="title title--settings">Ajustes</h1>
        <LocaisSection workplaces={workplaces.data} />
        <AgendaSection settings={settings.data} />
        <section className="card settings__section">
          <h2 className="eyebrow">Conta</h2>
          <p className="settings__text">Você entra com sua conta Google.</p>
          <button
            type="button"
            className="button button--danger"
            disabled={signOut.isPending}
            onClick={() => {
              signOut.mutate();
            }}
          >
            Sair de todos os aparelhos
          </button>
          {signOut.isError ? (
            <p role="alert" className="error">
              Não foi possível sair. Tente de novo.
            </p>
          ) : null}
        </section>
      </main>
    </div>
  );
}
