import { Navigate, useLocation, useParams, useSearchParams } from 'react-router';
import './agenda.css';
import { DesktopAgenda, DesktopWaiting } from './desktop.js';
import { PhoneAgenda, PhoneWaiting, type Target } from './phone.js';
import { stateOf, useBase, useIsDesktop } from './use-agenda.js';

/**
 * The agenda at `/` (Hoje), `/semana?de=` and `/consulta/<id>?dia=`; any other path is Hoje. The
 * addresses carry an id and a date, never patient data (D4).
 */
export function AgendaPage() {
  const location = useLocation();
  const params = useParams();
  const [search] = useSearchParams();
  let target: Target = { view: 'hoje' };
  if (location.pathname === '/semana') {
    target = { view: 'semana', de: search.get('de') };
  } else if (params.id !== undefined) {
    target = { view: 'consulta', id: params.id, dia: search.get('dia') };
  }
  return <Agenda target={target} />;
}

/** Under 768 px one view per path; from 768 px one page with today and the week. */
export function Agenda({ target }: { target: Target }) {
  const desktop = useIsDesktop();
  const base = useBase();
  // A dentist with no workplace names the first one before anything else.
  if (base.noWorkplace) {
    return <Navigate to="/primeiro-uso" replace />;
  }
  const { now, timeZone, workplaces } = base;
  if (
    stateOf(base.reads) !== 'ready' ||
    now === undefined ||
    timeZone === undefined ||
    workplaces === undefined
  ) {
    return desktop ? (
      <DesktopWaiting target={target} base={base} />
    ) : (
      <PhoneWaiting target={target} base={base} />
    );
  }
  const ready = { now, timeZone, workplaces, base };
  return desktop ? (
    <DesktopAgenda target={target} ready={ready} />
  ) : (
    <PhoneAgenda target={target} ready={ready} />
  );
}
