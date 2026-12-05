import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ChevronMark } from '../../common/brand.js';
import { LoadState } from '../../common/reads.js';
import { endAllSessions, signedOut } from '../../common/session.js';
import { settingsQuery } from '../../common/settings.js';
import { Topbar } from '../../common/topbar.js';
import { workplacesQuery } from '../../common/workplaces.js';
import { AgendaSection } from './agenda-section.js';
import { LocaisSection } from './locais-section.js';

/**
 * Ajustes (captures 18 and 36): LOCAIS with "Arquivar", AGENDA and CONTA. On the desktop, the
 * header shows the logo, "Cancelados", "+ Agendar" and the Ajustes button.
 */
export function AjustesPage() {
  const queryClient = useQueryClient();
  const workplaces = useQuery(workplacesQuery());
  const settings = useQuery(settingsQuery());
  const signOut = useMutation({
    mutationFn: endAllSessions,
    onSuccess: () => {
      signedOut(queryClient);
    },
  });

  if (workplaces.isPending || settings.isPending || workplaces.isError || settings.isError) {
    return <LoadState reads={[workplaces, settings]} />;
  }

  return (
    <div className="page">
      <Topbar />
      <main className="settings">
        <Link className="back" to="/">
          <ChevronMark direction="left" />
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
