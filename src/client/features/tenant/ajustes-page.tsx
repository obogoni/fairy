import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { endAllSessions, SESSION_KEY } from './api.js';
import { SettingsMark, ToothMark } from './brand.js';

/**
 * Ajustes (captures 18 and 36), CONTA only until Workplace (AD-002). On the desktop, the header
 * keeps the logo and the Ajustes button (AD-005).
 */
export function AjustesPage() {
  const queryClient = useQueryClient();
  const signOut = useMutation({
    mutationFn: endAllSessions,
    onSuccess: () => {
      queryClient.setQueryData(SESSION_KEY, { tenantId: null });
    },
  });
  return (
    <div className="page">
      <header className="topbar">
        <Link className="topbar__logo" to="/" aria-label="Siso, ir para o início">
          <ToothMark size={32} />
          <span>siso</span>
        </Link>
        <div className="topbar__spacer" />
        <Link className="topbar__settings" to="/ajustes" aria-label="Ajustes">
          <SettingsMark />
        </Link>
      </header>
      <main className="settings">
        <h1 className="title title--settings">Ajustes</h1>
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
