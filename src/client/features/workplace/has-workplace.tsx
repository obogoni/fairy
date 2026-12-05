import { useQuery } from '@tanstack/react-query';
import { Navigate, Outlet } from 'react-router';
import { LoadState } from '../../common/reads.js';
import { workplacesQuery } from '../../common/workplaces.js';

/** Screens that need a workplace: a dentist with none goes to Primeiro uso first. */
export function HasWorkplace() {
  const workplaces = useQuery(workplacesQuery());
  if (workplaces.isPending || workplaces.isError) {
    return <LoadState reads={[workplaces]} />;
  }
  if (workplaces.data.length === 0) {
    return <Navigate to="/primeiro-uso" replace />;
  }
  return <Outlet />;
}
