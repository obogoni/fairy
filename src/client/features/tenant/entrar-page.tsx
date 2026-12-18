import { useLocation } from 'react-router';
import { signInUrl } from '../../common/session.js';
import { GoogleMark, ToothMark } from '../../common/brand.js';
import { Button, screenClass } from '../../common/ui.js';

/** Where to return after signing in: the path the dentist had open, kept in history state. */
export function returnToFrom(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

/** Entrar (captures 01 and 21): invitation only, one button. */
export function EntrarPage() {
  const location = useLocation();
  return (
    <main className={screenClass.split}>
      <div className="flex flex-col items-center gap-4 pt-30 text-center">
        <ToothMark size={88} />
        <h1 className="m-0 font-title text-56 leading-100 font-bold tracking-logo">siso</h1>
        <p className="max-w-70 text-18 leading-140 text-muted">
          Sua agenda de todos os consultórios, num lugar só.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        <Button variant="google" href={signInUrl(returnToFrom(location.state))}>
          <GoogleMark />
          Entrar com Google
        </Button>
        <p className="text-center text-14 leading-150 text-muted">
          O Siso é só para convidados. Entre com o e-mail que recebeu o convite.
        </p>
      </div>
    </main>
  );
}
