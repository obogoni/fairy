/** A page that is still loading, or could not load: never shown as empty. */
export function LoadState({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return (
    <main className="screen">
      {failed ? (
        <div role="alert" className="stack-16">
          <p>Não foi possível carregar.</p>
          <button type="button" className="button button--primary" onClick={onRetry}>
            Tentar de novo
          </button>
        </div>
      ) : (
        <p role="status">Carregando…</p>
      )}
    </main>
  );
}
