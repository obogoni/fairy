import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Workplace } from '../../../shared/workplace.js';
import { useSingleFlight } from '../../common/single-flight.js';
import { ALL_WORKPLACES_KEY, WORKPLACES_KEY } from '../../common/workplaces.js';
import { createWorkplace, isNameTaken, isSignedOut } from './api.js';

/**
 * Adds a workplace, once per tap: the new place goes last in the active list, and the agenda's
 * list of every place is read again. A taken name and any other failure but a 401 are reported.
 */
export function useCreateWorkplace({
  onCreated,
  onNameTaken,
  onFailed,
}: {
  onCreated: () => void;
  onNameTaken: () => void;
  onFailed: () => void;
}) {
  const queryClient = useQueryClient();
  const once = useSingleFlight();
  const create = useMutation({
    mutationFn: createWorkplace,
    onSuccess: (workplace) => {
      queryClient.setQueryData<Workplace[]>(WORKPLACES_KEY, (list = []) => [...list, workplace]);
      void queryClient.invalidateQueries({ queryKey: ALL_WORKPLACES_KEY });
      onCreated();
    },
    onError: (failure) => {
      if (isNameTaken(failure)) {
        onNameTaken();
      } else if (!isSignedOut(failure)) {
        onFailed();
      }
    },
  });
  return {
    pending: create.isPending,
    create: (name: string) => {
      // A failed create is already reported by `onError`; the rejection itself says nothing more.
      void once(() => create.mutateAsync(name).catch(() => undefined));
    },
  };
}
