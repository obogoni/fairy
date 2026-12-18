import type { ReactNode } from 'react';
import type { Appointment } from '../../shared/appointment.js';
import type { Workplace } from '../../shared/workplace.js';
import { NoSignalMark, SavedMark, SessionMark, WarningMark } from './brand.js';
import { formDay, timeRange } from './format.js';
import { Place } from './place.js';
import { signInUrl } from './session.js';

/** The tone's icon disc, and what each tone adds to it: whole class names (AD-046). */
const iconClass = 'flex size-14 items-center justify-center rounded-28';
const iconToneClass = {
  warning: 'bg-sun-soft',
  saved: 'bg-mint-soft',
  error: 'bg-danger-soft',
  session: 'bg-mist',
} as const;

/**
 * The answers to a save (captures 10 to 13): a bottom sheet over the form on the phone, a centred
 * dialog over the day list on the desktop.
 */
export function Sheet({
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
    <section
      className="fixed right-0 bottom-0 left-0 box-border flex max-h-dvh flex-col gap-4 overflow-y-auto rounded-t-32 bg-white px-6 pt-3 pb-7 md:static md:m-auto md:max-h-none md:w-120 md:max-w-full md:rounded-32 md:p-7 md:shadow-sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
    >
      <div className="h-1.25 w-10 self-center rounded-3 bg-border md:hidden" />
      <div className={`${iconClass} ${iconToneClass[tone]}`}>{icon}</div>
      <h1 id="sheet-title" className="m-0 font-title text-26 leading-120 font-semibold">
        {title}
      </h1>
      {children}
    </section>
  );
}

/** A sheet over a screen that stays as it is: dimmed behind on both widths. */
export function SheetOverlay({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-20 bg-scrim md:box-border md:flex md:items-center md:justify-center md:overflow-y-auto md:p-8">
      {children}
    </div>
  );
}

/** A sheet's paragraph, muted beside its title and rows. */
export function SheetText({ children }: { children: ReactNode }) {
  return <p className="text-16 leading-150 text-muted">{children}</p>;
}

/** A sheet's buttons, one under another. */
export function SheetActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2.5 pt-1">{children}</div>;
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
    <div className="flex items-center gap-3 rounded-20 bg-lavender px-4 py-3.5">
      <p className="w-24 shrink-0 text-15 font-bold">{when}</p>
      <div className="min-w-0 grow">
        <p className="text-16 font-bold">{appointment.patientName}</p>
        <p className="flex items-center gap-1.5 text-13 text-muted">
          <Place workplace={workplace} />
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
  backLabel = 'Voltar e ajustar',
}: {
  collisions: Appointment[];
  workplaces: Map<string, Workplace>;
  busy: boolean;
  onConfirm: () => void;
  onBack: () => void;
  /** "Manter cancelada" when restoring: there is no form to go back to. */
  backLabel?: string;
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
      <SheetText>
        Nada foi salvo ainda. Você pode manter as duas consultas ou ajustar o horário.
      </SheetText>
      <SheetActions>
        <button
          type="button"
          className="button button--primary"
          disabled={busy}
          onClick={onConfirm}
        >
          Salvar mesmo assim
        </button>
        <button type="button" className="button button--outline" disabled={busy} onClick={onBack}>
          {backLabel}
        </button>
      </SheetActions>
    </Sheet>
  );
}

/** A repeated submission: what is stored, as it is now, and the way to correct it. */
export function AlreadySavedSheet({
  appointment,
  workplace,
  today,
  onShow,
  onCorrect,
}: {
  appointment: Appointment;
  workplace: Workplace | undefined;
  today: string;
  onShow: () => void;
  onCorrect: () => void;
}) {
  return (
    <Sheet icon={<SavedMark />} tone="saved" title="Essa consulta já estava salva">
      <SheetText>O primeiro envio chegou. Nada foi duplicado. Ela está assim agora:</SheetText>
      <Row
        when={`${formDay(appointment.localDate, today)}, ${appointment.localStart}`}
        appointment={appointment}
        workplace={workplace}
      />
      <SheetActions>
        <button type="button" className="button button--primary" onClick={onShow}>
          Ver na agenda
        </button>
        <button type="button" className="button button--outline" onClick={onCorrect}>
          Corrigir esta consulta
        </button>
      </SheetActions>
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
      <SheetText>
        A conexão caiu antes da resposta. Ainda não conte com essa consulta na agenda.
      </SheetText>
      <SheetText>
        O que você digitou continua aqui. Tentar de novo é seguro: nunca cria a consulta duas vezes.
      </SheetText>
      <SheetActions>
        <button type="button" className="button button--dark" disabled={busy} onClick={onRetry}>
          Tentar de novo
        </button>
        <button type="button" className="button button--outline" disabled={busy} onClick={onBack}>
          Voltar ao formulário
        </button>
      </SheetActions>
    </Sheet>
  );
}

/** The draft stays in the tab; signing in again as the same dentist brings the form back. */
export function SessionEndedSheet({ returnTo }: { returnTo: string }) {
  return (
    <Sheet icon={<SessionMark />} tone="session" title="Sua sessão terminou">
      <SheetText>Por segurança, entre de novo para salvar. Nada foi salvo ainda.</SheetText>
      <SheetText>
        Depois de entrar com a mesma conta, o formulário volta com o que você digitou.
      </SheetText>
      <SheetActions>
        <a className="button button--primary" href={signInUrl(returnTo)}>
          Entrar com Google
        </a>
      </SheetActions>
    </Sheet>
  );
}

/** The one-tap lines: the failure and the refusal. */
const tapClass =
  'flex items-center gap-3 rounded-20 bg-danger-soft py-3 pr-3 pl-4 text-danger-deep';
const tapTextClass = 'grow text-14 leading-140';

/**
 * A one-tap change that was not confirmed: the screen stays as it was, and "Tentar de novo" sends
 * the same change.
 */
export function TapFailure({ busy, onRetry }: { busy: boolean; onRetry: () => void }) {
  return (
    <div role="alert" className={tapClass}>
      <p className={tapTextClass}>Não conseguimos confirmar. Confira a conexão e tente de novo.</p>
      <button
        type="button"
        className="min-h-11 shrink-0 cursor-pointer rounded-22 border-none bg-white px-4 font-body text-15 font-bold text-indigo"
        disabled={busy}
        onClick={onRetry}
      >
        Tentar de novo
      </button>
    </div>
  );
}

/** The text of a one-tap change refused as it is: the appointment changed elsewhere. */
export const TAP_REFUSED = 'Esta consulta já tinha mudado. Confira como ela está agora.';

/** A one-tap change refused as it is: no "Tentar de novo", the screen shows it as it is now. */
export function TapRefused() {
  return (
    <div role="alert" className={tapClass}>
      <p className={tapTextClass}>{TAP_REFUSED}</p>
    </div>
  );
}
