import { useLocation } from 'react-router';
import { signInUrl } from '../../common/session.js';
import { GoogleMark, ToothMark } from '../../common/brand.js';

/** Where to return after signing in: the path the dentist had open, kept in history state. */
export function returnToFrom(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

/** Entrar (captures 01 and 21): invitation only, one button. */
export function EntrarPage() {
  const location = useLocation();
  return (
    <main className="screen screen--split">
      <div className="entrar__brand">
        <ToothMark size={88} />
        <h1 className="logo">siso</h1>
        <p className="entrar__tagline">Sua agenda de todos os consultórios, num lugar só.</p>
      </div>
      <div className="stack-16">
        <a className="button button--google" href={signInUrl(returnToFrom(location.state))}>
          <GoogleMark />
          Entrar com Google
        </a>
        <p className="note note--center">
          O Siso é só para convidados. Entre com o e-mail que recebeu o convite.
        </p>
      </div>
    </main>
  );
}
