import { useQuery } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useDropToastOnLeave } from '../agenda/toast.js';
import { fetchSession, SESSION_KEY } from './api.js';

/**
 * Screens behind sign-in. Signed out, the dentist goes to Entrar, which remembers the path that
 * was open so sign-in returns to it.
 */
export function SignedIn() {
  const location = useLocation();
  const session = useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession });
  useDropToastOnLeave();
  if (session.isPending) {
    return (
      <main className="screen">
        <p role="status">Carregando…</p>
      </main>
    );
  }
  if (session.isError) {
    return (
      <main className="screen">
        <div role="alert" className="stack-16">
          <p>Não foi possível carregar.</p>
          <button
            type="button"
            className="button button--primary"
            onClick={() => void session.refetch()}
          >
            Tentar de novo
          </button>
        </div>
      </main>
    );
  }
  if (session.data.tenantId === null) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/entrar" replace state={{ from }} />;
  }
  return <Outlet />;
}
