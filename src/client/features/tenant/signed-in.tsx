import { useQuery } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router';
import { LoadState } from '../../common/reads.js';
import { sessionQuery } from '../../common/session.js';

/**
 * Screens behind sign-in. Signed out, the dentist goes to Entrar, which remembers the path that
 * was open so sign-in returns to it.
 */
export function SignedIn() {
  const location = useLocation();
  const session = useQuery(sessionQuery());
  if (session.isPending || session.isError) {
    return <LoadState reads={[session]} />;
  }
  if (session.data.tenantId === null) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/entrar" replace state={{ from }} />;
  }
  return <Outlet />;
}
