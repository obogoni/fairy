import {
  type ClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link, useLocation } from 'react-router';
import type { AppointmentChoice } from '../../../shared/assistant.js';
import type { Workplace } from '../../../shared/workplace.js';
import { type Conversation, type Shown, useAssistant } from '../../common/assistant.js';
import {
  cardLine,
  choiceLabel,
  countLine,
  questionText,
  sendable,
} from '../../common/assistant-rules.js';
import {
  AlertMark,
  ArrowMark,
  AssistantMark,
  ClipboardMark,
  CloseMark,
  PlusMark,
} from '../../common/brand.js';
import { whenLine } from '../../common/format.js';
import { PlaceDot } from '../../common/place.js';
import { errorClass, hiddenClass } from '../../common/ui.js';
import { panelClass } from './parts.js';

type Workplaces = ReadonlyMap<string, Workplace>;

const HELP =
  'Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente.';
const TOO_LONG = 'Mensagem longa demais. Corte um pedaço antes de enviar.';
const EXAMPLE = 'Ex.: marcar Pedro na quinta às 15h no Odonto Centro';

/** "Mensagem colada" over a pasted message, in the box and in the conversation (capture 04). */
const pastedClass = 'text-12 font-bold tracking-eyebrow text-muted uppercase';

/** The phone's sheet; under a question it starts 112 px from the top (captures 05 to 07). */
const sheetClass = {
  fit: 'absolute right-0 bottom-0 left-0 box-border flex max-h-sheet flex-col gap-4 rounded-t-28 bg-lavender px-5 pt-2.5 pb-5 outline-none',
  tall: 'absolute top-28 right-0 bottom-0 left-0 box-border flex max-h-sheet flex-col gap-4 rounded-t-28 bg-lavender px-5 pt-2.5 pb-5 outline-none',
} as const;

/** The buttons under a conversation, by their look (captures 15 to 17). */
const actionClass = {
  primary:
    'flex min-h-13 cursor-pointer items-center justify-center rounded-26 border-none bg-lilac px-5 py-0 font-body text-16 font-bold text-white',
  dark: 'flex min-h-13 cursor-pointer items-center justify-center rounded-26 border-none bg-indigo px-5 py-0 font-body text-16 font-bold text-white',
  outline:
    'flex min-h-13 cursor-pointer items-center justify-center rounded-26 border-1.5 border-border bg-white px-5 py-0 font-body text-16 font-bold text-indigo',
} as const;

/** A column 8 px apart: the box with its hint, the desktop bar with its line, the actions. */
const stackClass = 'flex flex-col gap-2';

/** A 16 px bold line: the box's label, a card's name, the alert's title. */
const strongClass = 'text-16 font-bold';

/** What the assistant says, and the line under it (captures 05 to 11). */
const questionClass = 'pt-1 font-title text-20 leading-120 font-semibold';
const subClass = 'text-15 leading-140 text-muted';

/** "Nenhuma destas" and "Procurar na agenda" under the cards (captures 10 and 11). */
const linkClass =
  'mt-2 cursor-pointer self-start border-none bg-transparent px-0 py-1 font-body text-15 font-bold text-link underline';

/** The line under the desktop's bar: the hint, or the box's error (captures 20 to 22). */
const deskLineClass = {
  hint: 'pl-16 text-14 leading-150 text-muted',
  error: 'pl-16 text-14 leading-150 text-danger',
} as const;

/**
 * A box that knows whether its text arrived pasted: by "Colar mensagem" or a keyboard paste into
 * it while empty. Emptying it forgets that (AC 5, 6).
 */
function usePastedText() {
  const [text, setText] = useState('');
  const [pasted, setPasted] = useState(false);
  return {
    text,
    pasted,
    set: (value: string, wasPasted = pasted) => {
      setText(value);
      setPasted(value === '' ? false : wasPasted);
    },
    onPaste: (event: ClipboardEvent) => {
      if (text === '' && event.clipboardData.getData('text') !== '') {
        setPasted(true);
      }
    },
    clear: () => {
      setText('');
      setPasted(false);
    },
  };
}

/** Escape closes the sheet or the panel as "×" does (AC 41). */
function useEscape(onEscape: () => void) {
  const latest = useRef(onEscape);
  useEffect(() => {
    latest.current = onEscape;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        latest.current();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, []);
}

/** The phone's bar on Hoje and Semana (captures 01 and 02), with the round "+" to the form. */
export function PhoneAssistantBar() {
  const assistant = useAssistant();
  const location = useLocation();
  return (
    <div className="fixed right-0 bottom-0 left-0 z-10 flex items-center gap-2 rounded-t-28 bg-white px-4 pt-3 pb-5 shadow-bar">
      <button
        type="button"
        className="flex min-h-13 min-w-0 grow cursor-pointer items-center gap-2.5 rounded-26 border-1.5 border-border bg-lavender py-0 pr-1.5 pl-2.5 text-left font-body text-16 text-muted"
        onClick={() => {
          assistant.show();
        }}
      >
        <AssistantMark />
        <span className="flex min-w-0 grow flex-col">
          <span className="text-15 font-bold text-indigo">Peça ao assistente</span>
          <span className="text-12 whitespace-nowrap">Escreva ou cole do WhatsApp</span>
        </span>
      </button>
      <Link
        className="flex size-13 shrink-0 items-center justify-center rounded-26 bg-indigo text-white"
        to="/agendar"
        state={{ from: `${location.pathname}${location.search}` }}
        aria-label="Agendar"
      >
        <PlusMark />
      </Link>
    </div>
  );
}

/** The heading row of the sheet and the panel: "Assistente" and "×". */
function Head({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3">
      <h2 id="assistente" className="m-0 font-title text-22 font-semibold">
        Assistente
      </h2>
      <button
        type="button"
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-22 border-none bg-white text-indigo"
        aria-label="Fechar"
        onClick={onClose}
      >
        <CloseMark />
      </button>
    </div>
  );
}

/** The phone's empty box (captures 03 and 04): write or paste, then "Enviar". */
function Compose() {
  const assistant = useAssistant();
  const box = usePastedText();
  const field = useRef<HTMLTextAreaElement>(null);
  const check = sendable(box.text);

  async function pasteMessage() {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      // Permission refused, or nothing a page may read.
      text = '';
    }
    if (text.trim() === '') {
      field.current?.focus();
      return;
    }
    box.set(text, true);
  }

  return (
    <form
      className="flex min-h-0 grow flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (check.ok) {
          assistant.start(box.text, box.pasted);
        }
      }}
    >
      <div className="flex min-h-0 grow flex-col gap-4.5">
        <div className={stackClass}>
          <label htmlFor="pedido" className={strongClass}>
            O que você quer agendar, mudar ou cancelar?
          </label>
          {box.pasted ? <p className={pastedClass}>Mensagem colada</p> : null}
          <textarea
            id="pedido"
            ref={field}
            className="box-border resize-none rounded-20 border-2 border-lilac bg-white px-4 py-3.5 font-body text-16 leading-145 text-indigo outline-none placeholder:text-placeholder"
            rows={box.pasted ? 5 : 3}
            autoFocus
            placeholder={EXAMPLE}
            aria-describedby="pedido-dica"
            value={box.text}
            onPaste={box.onPaste}
            onChange={(event) => {
              box.set(event.target.value);
            }}
          />
          {check.tooLong ? (
            <p className={errorClass} role="alert">
              {TOO_LONG}
            </p>
          ) : null}
          <p
            id="pedido-dica"
            className={
              box.pasted ? 'text-13 leading-150 text-muted' : 'text-14 leading-150 text-muted'
            }
          >
            {box.pasted
              ? 'Dá para acrescentar algo antes de enviar, como “é para a filha dela”.'
              : HELP}
          </p>
        </div>
        {box.pasted ? null : (
          <button
            type="button"
            className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-24 border-none bg-mist font-body text-15 font-bold text-link"
            onClick={() => {
              void pasteMessage();
            }}
          >
            <ClipboardMark />
            Colar mensagem
          </button>
        )}
      </div>
      <div className="flex shrink-0 flex-col gap-2">
        <button
          type="submit"
          className="min-h-13 cursor-pointer rounded-26 border-none bg-lilac font-body text-16 font-bold text-white disabled:cursor-default disabled:bg-border"
          disabled={!check.ok}
        >
          Enviar
        </button>
        {box.pasted ? null : (
          <p className="text-center text-13 leading-150 text-muted">
            O assistente preenche a consulta. Nada é salvo sem você.
          </p>
        )}
      </div>
    </form>
  );
}

function Mine({ children }: { children: ReactNode }) {
  return (
    <div className="flex justify-end" data-testid="dentist-line">
      <p className="rounded-18 rounded-tr-4 bg-indigo px-3.5 py-2.5 text-15 font-bold wrap-anywhere whitespace-pre-wrap text-white">
        <span className={hiddenClass}>Você: </span>
        {children}
      </p>
    </div>
  );
}

function FromAssistant({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5" data-testid="assistant-said">
      <AssistantMark />
      <div className="flex min-w-0 grow flex-col gap-2.5">{children}</div>
    </div>
  );
}

function Line({
  shown,
  current,
  today,
  workplaces,
}: {
  shown: Shown;
  /** The question being asked now: its choices are taps. */
  current: boolean;
  today: string;
  workplaces: Workplaces;
}) {
  const assistant = useAssistant();
  switch (shown.kind) {
    case 'request':
      return shown.pasted ? (
        <div className="flex flex-col items-start gap-1" data-testid="pasted-message">
          <p className={pastedClass}>Mensagem colada</p>
          <p
            data-testid="pasted-text"
            className="box-content max-w-75 rounded-18 rounded-tl-4 border-1.5 border-mist bg-white px-3.5 py-3 text-15 leading-140 wrap-anywhere whitespace-pre-wrap"
          >
            {shown.text}
          </p>
        </div>
      ) : (
        <Mine>{shown.text}</Mine>
      );
    case 'reply':
      return <Mine>{shown.text}</Mine>;
    case 'choice':
      return (
        <Mine>
          {shown.label ?? choiceLabel(shown.field, shown.value, { today, workplaces }).text}
        </Mine>
      );
    case 'question':
      if (shown.appointments !== undefined && shown.appointments.length > 0) {
        return (
          <AppointmentCards
            appointments={shown.appointments}
            current={current}
            workplaces={workplaces}
          />
        );
      }
      if (shown.field === 'appointmentId') {
        return <NoMatch current={current} />;
      }
      return (
        <FromAssistant>
          <p className={questionClass} data-testid="assistant-question">
            {questionText(shown.field)}
          </p>
          {current
            ? shown.choices.map((value) => {
                const label = choiceLabel(shown.field, value, { today, workplaces });
                return (
                  <button
                    key={value}
                    type="button"
                    className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-24 border-1.5 border-border bg-white px-4 py-0 text-left font-body text-16 font-bold text-indigo"
                    onClick={() => {
                      assistant.choose(value);
                    }}
                  >
                    {label.dot === undefined ? null : (
                      <PlaceDot workplace={undefined} large color={label.dot} />
                    )}
                    {label.text}
                  </button>
                );
              })
            : null}
        </FromAssistant>
      );
  }
}

const NO_MATCH =
  'Não encontrei consulta marcada com esse nome nas próximas 6 semanas. Escreva o nome como está na agenda.';

/** "Qual consulta?" with one card per matching appointment (capture 10, MC-23). */
function AppointmentCards({
  appointments,
  current,
  workplaces,
}: {
  appointments: AppointmentChoice[];
  current: boolean;
  workplaces: Workplaces;
}) {
  const assistant = useAssistant();
  return (
    <FromAssistant>
      <p className={questionClass} data-testid="assistant-question">
        {questionText('appointmentId')}
      </p>
      <p className={subClass} data-testid="assistant-detail">
        {countLine(appointments.length)}
      </p>
      {current ? (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {appointments.map((appointment) => {
            const place = workplaces.get(appointment.workplaceId);
            return (
              <li key={appointment.id}>
                <button
                  type="button"
                  className="box-border flex w-full cursor-pointer flex-col items-start gap-0.5 rounded-24 border-1.5 border-border bg-white px-4 py-3 text-left font-body text-16 text-indigo"
                  onClick={() => {
                    assistant.choose(appointment.id);
                  }}
                >
                  <span className={strongClass}>{appointment.patientName}</span>
                  <span className="text-15">{cardLine(appointment)}</span>
                  {place === undefined ? null : (
                    <span className="flex items-center gap-1.5 text-13 text-muted">
                      <PlaceDot workplace={place} />
                      {place.name}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {current ? (
        <button
          type="button"
          className={linkClass}
          onClick={() => {
            assistant.noneOfThese();
          }}
        >
          Nenhuma destas
        </button>
      ) : null}
    </FromAssistant>
  );
}

/** "Qual consulta?" when no appointment matches, with the way to the agenda (capture 11). */
function NoMatch({ current }: { current: boolean }) {
  const assistant = useAssistant();
  return (
    <FromAssistant>
      <p className={questionClass} data-testid="assistant-question">
        {questionText('appointmentId')}
      </p>
      <p className={subClass} data-testid="assistant-detail">
        {NO_MATCH}
      </p>
      {current ? (
        <button
          type="button"
          className={linkClass}
          onClick={() => {
            assistant.searchAgenda();
          }}
        >
          Procurar na agenda
        </button>
      ) : null}
    </FromAssistant>
  );
}

/** The conversation so far, then where it stands (captures 05 to 07, 15 to 17). */
function Thread({
  conversation,
  today,
  workplaces,
}: {
  conversation: Conversation;
  today: string;
  workplaces: Workplaces;
}) {
  const { phase, shown, proposal } = conversation;
  return (
    <div className="flex flex-col gap-4.5" data-testid="assistant-thread">
      {shown.map((line, index) => (
        <Line
          key={index}
          shown={line}
          current={phase === 'asking' && index === shown.length - 1}
          today={today}
          workplaces={workplaces}
        />
      ))}
      {phase === 'reading' ? (
        <div className="flex items-center gap-2.5" data-testid="assistant-said">
          <AssistantMark />
          <p className="text-16 font-bold text-link">Lendo o pedido</p>
          <span className="flex gap-1" aria-hidden="true">
            <span
              className="size-2 rounded-4 bg-lilac motion-reduce:animate-none motion-reduce:opacity-60 animate-blink"
              data-testid="reading-dot"
            />
            <span
              className="size-2 rounded-4 bg-lilac motion-reduce:animate-none motion-reduce:opacity-60 animate-blink-200ms"
              data-testid="reading-dot"
            />
            <span
              className="size-2 rounded-4 bg-lilac motion-reduce:animate-none motion-reduce:opacity-60 animate-blink-400ms"
              data-testid="reading-dot"
            />
          </span>
        </div>
      ) : null}
      {phase === 'nothing' ? (
        <FromAssistant>
          <p className={questionClass} data-testid="assistant-question">
            Não encontrei um pedido de consulta nesta mensagem.
          </p>
          <p className={subClass} data-testid="assistant-detail">
            Ela não pede para marcar, mudar ou cancelar.
          </p>
        </FromAssistant>
      ) : null}
      {phase === 'unavailable' || phase === 'capped' ? (
        <div
          data-testid="assistant-alert"
          className="flex items-start gap-3 rounded-20 bg-danger-soft px-4 py-3.5 text-danger"
        >
          <AlertMark size={12} className="mt-1.25 shrink-0" />
          <div className="flex flex-col gap-1">
            <p className={strongClass}>
              {phase === 'capped'
                ? 'O assistente já leu muitos pedidos hoje.'
                : 'O assistente não está disponível agora.'}
            </p>
            <p className="text-14 leading-145 text-indigo">
              {phase === 'capped'
                ? 'Ele volta amanhã. Seu pedido continua aqui, e o formulário funciona como sempre.'
                : 'Seu pedido continua aqui. Tente de novo em alguns minutos ou agende pelo formulário.'}
            </p>
          </div>
        </div>
      ) : null}
      {phase === 'proposed' && proposal !== null ? (
        <FromAssistant>
          {proposal.kind === 'cancel' ? (
            <p className={questionClass} data-testid="assistant-question">
              Pedido para cancelar esta consulta.
            </p>
          ) : (
            <>
              <p className={questionClass} data-testid="assistant-question">
                Consulta pronta para conferir.
              </p>
              <p className={subClass} data-testid="assistant-detail">
                {whenLine(proposal.localDate, today, proposal.localStart, proposal.durationMinutes)}{' '}
                · {workplaces.get(proposal.workplaceId)?.name}
              </p>
            </>
          )}
        </FromAssistant>
      ) : null}
    </div>
  );
}

/**
 * The reply box under a question, taking typing while a turn reads (AC 9, 12). Its arrow is
 * active under a question (captures 06 and 24); an empty or too long answer sends nothing.
 */
function ReplyBox({
  reading,
  placeholder = 'Ou escreva a resposta',
}: {
  reading: boolean;
  placeholder?: string | undefined;
}) {
  const assistant = useAssistant();
  const [text, setText] = useState('');
  const check = sendable(text);
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        if (!reading && check.ok) {
          assistant.reply(text);
          setText('');
        }
      }}
    >
      <div className="flex items-center gap-2">
        <label htmlFor="resposta" className={hiddenClass}>
          Sua resposta
        </label>
        <input
          id="resposta"
          className="box-border min-h-12 min-w-0 grow rounded-24 border-1.5 border-border bg-white px-4 py-0 font-body text-16 text-indigo outline-none placeholder:text-placeholder focus:border-2 focus:border-lilac"
          type="text"
          autoComplete="off"
          placeholder={placeholder}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
          }}
        />
        <button
          type="submit"
          className="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-24 border-none bg-lilac text-white disabled:cursor-default disabled:bg-border"
          aria-label="Enviar resposta"
          disabled={reading}
        >
          <ArrowMark />
        </button>
      </div>
      {check.tooLong ? (
        <p className={errorClass} role="alert">
          {TOO_LONG}
        </p>
      ) : null}
    </form>
  );
}

/** "Nome do paciente" under the question for the name of an appointment (capture 11). */
function replyPlaceholder(conversation: Conversation): string | undefined {
  const last = conversation.shown.at(-1);
  return last?.kind === 'question' && last.field === 'appointmentId' && last.choices.length === 0
    ? 'Nome do paciente'
    : undefined;
}

/** What the dentist can do next, by where the conversation stands. */
function Actions({ conversation }: { conversation: Conversation }) {
  const assistant = useAssistant();
  const toForm = (look: 'dark' | 'outline') => (
    <button
      type="button"
      className={actionClass[look]}
      onClick={() => {
        assistant.toForm();
      }}
    >
      Agendar pelo formulário
    </button>
  );
  switch (conversation.phase) {
    case 'reading':
    case 'asking': {
      // One reply box for both, so what was typed while reading stays when the question comes.
      const reading = conversation.phase === 'reading';
      return (
        <>
          {reading ? (
            <button
              type="button"
              className="min-h-11 cursor-pointer self-center border-none bg-transparent px-2 py-0 font-body text-15 font-bold text-link underline"
              onClick={() => {
                assistant.fillWithout();
              }}
            >
              Preencher sem o assistente
            </button>
          ) : null}
          <ReplyBox reading={reading} placeholder={replyPlaceholder(conversation)} />
        </>
      );
    }
    case 'nothing':
      return (
        <div className={stackClass}>
          <button
            type="button"
            className={actionClass.primary}
            onClick={() => {
              assistant.again();
            }}
          >
            Fazer outro pedido
          </button>
          {toForm('outline')}
        </div>
      );
    case 'unavailable':
      return (
        <div className={stackClass}>
          {toForm('dark')}
          <button
            type="button"
            className={actionClass.outline}
            onClick={() => {
              assistant.retry();
            }}
          >
            Tentar de novo
          </button>
        </div>
      );
    case 'capped':
      return <div className={stackClass}>{toForm('dark')}</div>;
    case 'proposed':
      return (
        <div className={stackClass}>
          <button
            type="button"
            className={actionClass.primary}
            onClick={() => {
              assistant.openProposal();
            }}
          >
            Abrir consulta
          </button>
        </div>
      );
  }
}

function ConversationView({
  conversation,
  today,
  workplaces,
}: {
  conversation: Conversation;
  today: string;
  workplaces: Workplaces;
}) {
  return (
    <>
      <div className="flex min-h-0 grow flex-col gap-4.5 overflow-y-auto">
        <Thread conversation={conversation} today={today} workplaces={workplaces} />
      </div>
      <div className="flex shrink-0 flex-col gap-2" data-testid="assistant-actions">
        <Actions conversation={conversation} />
      </div>
    </>
  );
}

/** The phone's sheet over Hoje or Semana: the empty box, or the conversation. */
export function PhoneAssistantSheet({
  today,
  workplaces,
}: {
  today: string;
  workplaces: Workplaces;
}) {
  const assistant = useAssistant();
  const { conversation } = assistant;
  useEscape(assistant.end);
  const dialog = useRef<HTMLElement>(null);
  const empty = conversation === null;
  useEffect(() => {
    if (!empty) {
      dialog.current?.focus();
    }
  }, [empty]);
  const tall = conversation?.phase === 'asking';
  return (
    <div className="fixed inset-0 z-30">
      <div className="absolute inset-0 bg-scrim" aria-hidden="true" data-testid="assistant-scrim" />
      <section
        ref={dialog}
        className={tall ? sheetClass.tall : sheetClass.fit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="assistente"
        tabIndex={-1}
      >
        <span className="h-1.25 w-10 shrink-0 self-center rounded-3 bg-border" aria-hidden="true" />
        <Head onClose={assistant.end} />
        {conversation === null ? (
          <Compose />
        ) : (
          <ConversationView conversation={conversation} today={today} workplaces={workplaces} />
        )}
      </section>
    </div>
  );
}

/** The desktop's bar under the header (captures 20 to 22). */
export function DesktopAssistantBar() {
  const assistant = useAssistant();
  const box = usePastedText();
  const [focused, setFocused] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const check = sendable(box.text);
  const { focusBar } = assistant;

  // Only a "Fazer outro pedido" after this bar is drawn moves the focus to it.
  const seen = useRef(focusBar);
  useEffect(() => {
    if (focusBar !== seen.current) {
      seen.current = focusBar;
      field.current?.focus();
    }
  }, [focusBar]);

  function submit() {
    if (check.ok) {
      assistant.start(box.text, box.pasted);
      box.clear();
    }
  }

  return (
    <div className={stackClass}>
      <form
        className="flex items-center gap-3 rounded-30 bg-white py-2.5 pr-2.5 pl-3 shadow-desk-bar"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <AssistantMark size={40} />
        <label htmlFor="pedido-mesa" className={hiddenClass}>
          Pedido ao assistente
        </label>
        <textarea
          id="pedido-mesa"
          ref={field}
          className="box-border h-12 min-w-0 grow resize-none overflow-hidden rounded-24 border-1.5 border-border bg-lavender px-4 py-3 font-body text-16 leading-140 whitespace-nowrap text-indigo outline-none placeholder:text-placeholder focus:border-2 focus:border-lilac"
          rows={1}
          placeholder={`Peça ao assistente. ${EXAMPLE}`}
          aria-describedby={focused && box.text === '' ? 'pedido-mesa-dica' : undefined}
          value={box.text}
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          onPaste={box.onPaste}
          onChange={(event) => {
            box.set(event.target.value);
          }}
          onKeyDown={(event: ReactKeyboardEvent) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <button
          type="submit"
          className="min-h-12 shrink-0 cursor-pointer rounded-24 border-none bg-lilac px-5.5 py-0 font-body text-16 font-bold text-white disabled:cursor-default"
          disabled={!check.ok}
        >
          Enviar
        </button>
      </form>
      {check.tooLong ? (
        <p className={deskLineClass.error} role="alert">
          {TOO_LONG}
        </p>
      ) : null}
      {focused && box.text === '' ? (
        <p id="pedido-mesa-dica" className={deskLineClass.hint}>
          {HELP}
        </p>
      ) : null}
    </div>
  );
}

/** The conversation as a side panel over the dimmed page, the week in view (captures 23 to 25). */
export function DesktopAssistantPanel({
  conversation,
  today,
  workplaces,
}: {
  conversation: Conversation;
  today: string;
  workplaces: Workplaces;
}) {
  const assistant = useAssistant();
  useEscape(assistant.end);
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => {
    dialog.current?.focus();
  }, []);
  return (
    <div className={panelClass.dim} data-testid="assistant-dim">
      <section
        ref={dialog}
        className={panelClass.assistant}
        role="dialog"
        aria-modal="true"
        aria-labelledby="assistente"
        tabIndex={-1}
      >
        <Head onClose={assistant.end} />
        <ConversationView conversation={conversation} today={today} workplaces={workplaces} />
      </section>
    </div>
  );
}
