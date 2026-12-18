import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { ChevronMark } from '../../common/brand.js';
import { LoadState } from '../../common/reads.js';
import { endAllSessions, signedOut } from '../../common/session.js';
import { settingsQuery } from '../../common/settings.js';
import { Topbar } from '../../common/topbar.js';
import {
  backClass,
  Button,
  Card,
  errorClass,
  eyebrowClass,
  pageClass,
  titleClass,
} from '../../common/ui.js';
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
    <div className={pageClass}>
      <Topbar />
      <main className="box-border flex flex-col gap-2.5 px-5 pt-4 pb-6 md:mx-auto md:w-full md:max-w-160 md:px-0 md:pt-2 md:pb-8">
        <Link className={backClass} to="/">
          <ChevronMark direction="left" />
          Agenda
        </Link>
        <h1 className={titleClass.settings}>Ajustes</h1>
        <LocaisSection workplaces={workplaces.data} />
        <AgendaSection settings={settings.data} />
        <Card look="settings">
          <h2 className={eyebrowClass.heading}>Conta</h2>
          <p className="text-15">Você entra com sua conta Google.</p>
          <Button
            variant="danger"
            type="button"
            disabled={signOut.isPending}
            onClick={() => {
              signOut.mutate();
            }}
          >
            Sair de todos os aparelhos
          </Button>
          {signOut.isError ? (
            <p role="alert" className={errorClass}>
              Não foi possível sair. Tente de novo.
            </p>
          ) : null}
        </Card>
      </main>
    </div>
  );
}
