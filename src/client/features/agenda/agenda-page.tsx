import { useState } from 'react';
import { Navigate, Outlet, useLocation, useParams, useSearchParams } from 'react-router';
import './agenda.css';
import type { ShowBackdrop } from '../../common/backdrop.js';
import { parseDay } from '../../../shared/local-date.js';
import { originOf } from '../../common/paths.js';
import { stateOf } from '../../common/reads.js';
import { useIsDesktop } from '../../common/use-is-desktop.js';
import { DesktopAgenda, DesktopWaiting } from './desktop.js';
import { monthAsked, monthOnDesktop } from './month.js';
import { PhoneAgenda, PhoneWaiting } from './phone.js';
import { type Target, useBase } from './use-agenda.js';

/**
 * The agenda at `/` (Hoje), `/semana?de=`, `/mes?de=` and `/mes/dia?dia=` (the phone only), `/consulta/<id>?dia=` and `/cancelados?dia=`; any other
 * path is Hoje. The addresses carry an id and a date, never patient data (D4).
 */
export function AgendaPage() {
  const location = useLocation();
  const params = useParams();
  const [search] = useSearchParams();
  let target: Target = { view: 'hoje' };
  if (location.pathname === '/semana') {
    target = { view: 'semana', de: search.get('de') };
  } else if (location.pathname === '/mes') {
    target = { view: 'mes', de: search.get('de') };
  } else if (location.pathname === '/mes/dia') {
    target = { view: 'dia', dia: search.get('dia') };
  } else if (location.pathname === '/cancelados') {
    target = { view: 'cancelados', dia: search.get('dia') };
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
  // Until FRY-69 the desktop has no month: a month or day address opens the week (Q3).
  if (desktop && target.view === 'dia') {
    const day = parseDay(target.dia);
    return <Navigate to={day === undefined ? '/mes' : `/semana?de=${day}`} replace />;
  }
  if (desktop && target.view === 'mes') {
    return now === undefined ? (
      <DesktopWaiting target={{ view: 'hoje' }} base={base} />
    ) : (
      <Navigate to={monthOnDesktop(monthAsked(target.de, now.day), now.day)} replace />
    );
  }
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

/** The agenda page behind a form: the week the booking form was opened from, else this week. */
function backdropOf(origin: string): Target {
  const url = new URL(origin, 'http://localhost');
  return url.pathname === '/semana'
    ? { view: 'semana', de: url.searchParams.get('de') }
    : { view: 'hoje' };
}

/**
 * The layout of Nova consulta and Editar consulta: on the desktop the agenda sits behind the
 * dialog, inert and hidden from assistive technology (captures 27 and 28). It is a route of its
 * own, so the form's state never reaches it: typing in the form does not draw the agenda again.
 * Behind Nova consulta, the week it was opened from; behind Editar consulta, the week of `dia`.
 * The agenda is drawn only while the form is on screen: a form still loading, or failing to,
 * shows its own screen alone, in view.
 */
export function AgendaBehind() {
  const desktop = useIsDesktop();
  const [formShown, setFormShown] = useState(false);
  const location = useLocation();
  const [search] = useSearchParams();
  const target: Target =
    location.pathname === '/agendar'
      ? backdropOf(originOf(location.state))
      : { view: 'semana', de: search.get('dia') };
  return (
    <div className="booking">
      {desktop && formShown ? (
        <div className="booking__backdrop" aria-hidden="true" inert>
          <Agenda target={target} />
        </div>
      ) : null}
      <Outlet context={setFormShown satisfies ShowBackdrop} />
    </div>
  );
}
