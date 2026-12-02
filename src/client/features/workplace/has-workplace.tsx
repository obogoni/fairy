import { useQuery } from '@tanstack/react-query';
import { Navigate, Outlet } from 'react-router';
import { fetchWorkplaces, WORKPLACES_KEY } from './api.js';
import { LoadState } from './load-state.js';

/** Screens that need a workplace: a dentist with none goes to Primeiro uso first. */
export function HasWorkplace() {
  const workplaces = useQuery({ queryKey: WORKPLACES_KEY, queryFn: fetchWorkplaces });
  if (workplaces.isPending || workplaces.isError) {
    return <LoadState failed={workplaces.isError} onRetry={() => void workplaces.refetch()} />;
  }
  if (workplaces.data.length === 0) {
    return <Navigate to="/primeiro-uso" replace />;
  }
  return <Outlet />;
}
