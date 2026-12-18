import { Button, screenClass } from './ui.js';

/** A read as a screen waits on it: TanStack Query's result, as much as the screens need. */
export interface Read {
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
}

/**
 * `failed` as soon as one read failed, even with older data in memory: a failed refresh is never
 * shown as data. `loading` while a first read, or a retry after a failure, is in flight.
 */
export type ReadState = 'loading' | 'failed' | 'ready';

export function stateOf(reads: Read[]): ReadState {
  if (reads.some((read) => read.isError && !read.isFetching)) {
    return 'failed';
  }
  return reads.some((read) => read.isPending || read.isError) ? 'loading' : 'ready';
}

export function retryAll(reads: Read[]): void {
  for (const read of reads) {
    void read.refetch();
  }
}

/** A page that is still loading, or could not load: never shown as empty. */
export function LoadState({ reads }: { reads: Read[] }) {
  return (
    <main className={screenClass.plain}>
      {stateOf(reads) === 'failed' ? (
        <div role="alert" className="flex flex-col gap-4">
          <p>Não foi possível carregar.</p>
          <Button
            variant="primary"
            type="button"
            onClick={() => {
              retryAll(reads);
            }}
          >
            Tentar de novo
          </Button>
        </div>
      ) : (
        <p role="status">Carregando…</p>
      )}
    </main>
  );
}
