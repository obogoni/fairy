import type { ReactNode } from 'react';
import type { Appointment } from '../../../shared/appointment.js';
import { type Workplace, workplaceColor } from '../../../shared/workplace.js';
import { NoSignalMark, SavedMark, SessionMark, WarningMark } from '../../common/brand.js';
import { signInUrl } from '../tenant/api.js';
import { formDay, timeRange } from './format.js';

/**
 * The answers to a save (captures 10 to 13): a bottom sheet over the form on the phone, a centred
 * dialog over the day list on the desktop.
 */
function Sheet({
  icon,
  tone,
  title,
  children,
}: {
  icon: ReactNode;
  tone: 'warning' | 'saved' | 'error' | 'session';
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div className="sheet__handle" />
      <div className={`sheet__icon sheet__icon--${tone}`}>{icon}</div>
      <h1 id="sheet-title" className="sheet__title">
        {title}
      </h1>
      {children}
    </section>
  );
}

function Row({
  when,
  appointment,
  workplace,
}: {
  when: string;
  appointment: Appointment;
  workplace: Workplace | undefined;
}) {
  return (
    <div className="sheet__row">
      <p className="sheet__when">{when}</p>
      <div className="sheet__who">
        <p className="sheet__name">{appointment.patientName}</p>
        <p className="sheet__place">
          <span
            className="dot dot--small"
            style={{ background: workplaceColor(workplace?.position ?? 1) }}
          />
          {workplace?.name}
        </p>
      </div>
    </div>
  );
}

export function OverlapSheet({
  collisions,
  workplaces,
  busy,
  onConfirm,
  onBack,
}: {
  collisions: Appointment[];
  workplaces: Map<string, Workplace>;
  busy: boolean;
  onConfirm: () => void;
  onBack: () => void;
}) {
  return (
    <Sheet icon={<WarningMark />} tone="warning" title="Esse horário já tem consulta">
      {collisions.map((appointment) => (
        <Row
          key={appointment.id}
          when={timeRange(appointment.localStart, appointment.durationMinutes)}
          appointment={appointment}
          workplace={workplaces.get(appointment.workplaceId)}
        />
      ))}
      <p className="sheet__text">
        Nada foi salvo ainda. Você pode manter as duas consultas ou ajustar o horário.
      </p>
      <div className="sheet__actions">
        <button
          type="button"
          className="button button--primary"
          disabled={busy}
          onClick={onConfirm}
        >
          Salvar mesmo assim
        </button>
        <button type="button" className="button button--outline" disabled={busy} onClick={onBack}>
          Voltar e ajustar
        </button>
      </div>
    </Sheet>
  );
}

/** A repeated submission: what is stored, as it is now. No "Corrigir esta consulta" (AD-010). */
export function AlreadySavedSheet({
  appointment,
  workplace,
  today,
  onShow,
}: {
  appointment: Appointment;
  workplace: Workplace | undefined;
  today: string;
  onShow: () => void;
}) {
  return (
    <Sheet icon={<SavedMark />} tone="saved" title="Essa consulta já estava salva">
      <p className="sheet__text">
        O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:
      </p>
      <Row
        when={`${formDay(appointment.localDate, today)}, ${appointment.localStart}`}
        appointment={appointment}
        workplace={workplace}
      />
      <div className="sheet__actions">
        <button type="button" className="button button--primary" onClick={onShow}>
          Ver na agenda
        </button>
      </div>
    </Sheet>
  );
}

export function NotConfirmedSheet({
  busy,
  onRetry,
  onBack,
}: {
  busy: boolean;
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <Sheet icon={<NoSignalMark />} tone="error" title="Não conseguimos confirmar o salvamento">
      <p className="sheet__text">
        A conexão caiu antes da resposta. Ainda não conte com essa consulta na agenda.
      </p>
      <p className="sheet__text">
        O que você digitou continua aqui. Tentar de novo é seguro: nunca cria a consulta duas vezes.
      </p>
      <div className="sheet__actions">
        <button type="button" className="button button--dark" disabled={busy} onClick={onRetry}>
          Tentar de novo
        </button>
        <button type="button" className="button button--outline" disabled={busy} onClick={onBack}>
          Voltar ao formulário
        </button>
      </div>
    </Sheet>
  );
}

/** The draft stays in the tab; signing in again as the same dentist brings the form back. */
export function SessionEndedSheet() {
  return (
    <Sheet icon={<SessionMark />} tone="session" title="Sua sessão terminou">
      <p className="sheet__text">Por segurança, entre de novo para salvar. Nada foi salvo ainda.</p>
      <p className="sheet__text">
        Depois de entrar com a mesma conta, o formulário volta com o que você digitou.
      </p>
      <div className="sheet__actions">
        <a className="button button--primary" href={signInUrl('/agendar')}>
          Entrar com Google
        </a>
      </div>
    </Sheet>
  );
}
