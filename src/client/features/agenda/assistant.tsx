import {
  type ClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link, useLocation } from 'react-router';
import './assistant.css';
import {
  type AppointmentChoice,
  SCREENSHOTS_MAX,
  screenshotsIn,
} from '../../../shared/assistant.js';
import { type Workplace, workplaceColor } from '../../../shared/workplace.js';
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
  ImageMark,
  PlusMark,
} from '../../common/brand.js';
import { whenLine } from '../../common/format.js';

type Workplaces = ReadonlyMap<string, Workplace>;

const HELP =
  'Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente.';
/** The desktop's help line: there a print also comes by Ctrl+V (capture 21, SHOT-25). */
const HELP_DESKTOP =
  'Dá para marcar, remarcar ou cancelar. Escreva do seu jeito, ou cole a mensagem do paciente ou um print com Ctrl+V.';
/** An image the browser could not open or bring under 2 MB (SHOT-29). */
const UNREADABLE = 'Não consegui abrir essa imagem. Tente outro print.';

/** The line under a box when the last image picked could not be read. */
function Unreadable() {
  const { pending } = useAssistant();
  return pending === 'unreadable' ? (
    <p className="error" role="alert">
      {UNREADABLE}
    </p>
  ) : null;
}

const TOO_LONG = 'Mensagem longa demais. Corte um pedaço antes de enviar.';
const EXAMPLE = 'Ex.: marcar Pedro na quinta às 15h no Odonto Centro';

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
  const picker = useImagePicker(() => {
    assistant.show();
  });
  return (
    <div className="assist-bar">
      <div className="assist-bar__pill">
        <button
          type="button"
          className="assist-bar__open"
          onClick={() => {
            assistant.show();
          }}
        >
          <AssistantMark />
          <span className="assist-bar__text">
            <span className="assist-bar__title">Peça ao assistente</span>
            <span className="assist-bar__hint">Escreva ou cole do WhatsApp</span>
          </span>
        </button>
        {/* A new request only: with a conversation on hand, the bar opens it (SHOT-09). */}
        {assistant.conversation === null ? (
          <button
            type="button"
            className="assist-bar__image"
            aria-label="Anexar print"
            onClick={picker.open}
          >
            <ImageMark />
          </button>
        ) : null}
        {picker.element}
      </div>
      <Link
        className="assist-bar__plus"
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
    <div className="assist__head">
      <h2 id="assistente" className="assist__title">
        Assistente
      </h2>
      <button type="button" className="assist__close" aria-label="Fechar" onClick={onClose}>
        <CloseMark />
      </button>
    </div>
  );
}

/**
 * A hidden file input for images, and what opens it: the picker on the phone, the file dialog on
 * the desktop. A picked image goes to `assistant.attach`.
 */
function useImagePicker(afterPick?: () => void) {
  const assistant = useAssistant();
  const input = useRef<HTMLInputElement>(null);
  const element = (
    <input
      ref={input}
      type="file"
      accept="image/*"
      hidden
      data-testid="image-input"
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file !== undefined) {
          assistant.attach(file, file.name);
          afterPick?.();
        }
      }}
    />
  );
  return {
    element,
    open: () => {
      input.current?.click();
    },
  };
}

/** The note under an attached print: what the dentist adds, optional (capture 14). */
const PRINT_HELP =
  'O nome no topo da conversa vira o nome do paciente. Você confere antes de salvar.';

/**
 * A print attached on the phone (capture 14): its thumbnail and name, "Remover", the optional
 * note in the same box the request was being written in, and "Ler print".
 */
function AttachedPrint({ box }: { box: ReturnType<typeof usePastedText> }) {
  const assistant = useAssistant();
  const { pending } = assistant;
  const ready = typeof pending === 'object' && pending !== null ? pending : null;
  const check = sendable(box.text);
  const blank = box.text.trim() === '';
  return (
    <form
      className="assist__compose"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready !== null && (blank || check.ok)) {
          assistant.start(box.text, box.pasted, ready);
        }
      }}
    >
      <div className="assist__body">
        <p className="assist__eyebrow">Print anexado</p>
        <div className="print-card">
          {ready === null ? (
            <span className="print-card__thumb" aria-hidden="true" />
          ) : (
            <img className="print-card__thumb" src={ready.previewUrl} alt="Print anexado" />
          )}
          <div className="print-card__text">
            <p className="print-card__name">{ready?.name ?? 'Abrindo o print…'}</p>
            <p className="print-card__help">{PRINT_HELP}</p>
            <button
              type="button"
              className="print-card__remove"
              onClick={() => {
                assistant.clearPending();
              }}
            >
              Remover
            </button>
          </div>
        </div>
        <div className="assist__field">
          <label htmlFor="nota-print" className="assist__note-label">
            Quer acrescentar algo? <span className="assist__optional">(opcional)</span>
          </label>
          <input
            id="nota-print"
            className="assist__note-input"
            type="text"
            autoComplete="off"
            placeholder="Ex.: é para a filha dela"
            value={box.text}
            onChange={(event) => {
              box.set(event.target.value);
            }}
          />
          {check.tooLong ? (
            <p className="error" role="alert">
              {TOO_LONG}
            </p>
          ) : null}
        </div>
      </div>
      <div className="assist__foot">
        <button
          type="submit"
          className="assist__send"
          disabled={ready === null || !(blank || check.ok)}
        >
          Ler print
        </button>
      </div>
    </form>
  );
}

/** The phone's empty box (captures 03 and 04): write or paste, then "Enviar". */
function Compose() {
  const assistant = useAssistant();
  const box = usePastedText();
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useImagePicker();
  const check = sendable(box.text);

  if (
    assistant.pending === 'reading' ||
    (typeof assistant.pending === 'object' && assistant.pending !== null)
  ) {
    return <AttachedPrint box={box} />;
  }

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
      className="assist__compose"
      onSubmit={(event) => {
        event.preventDefault();
        if (check.ok) {
          assistant.start(box.text, box.pasted);
        }
      }}
    >
      <div className="assist__body">
        <div className="assist__field">
          <label htmlFor="pedido" className="assist__label">
            O que você quer agendar, mudar ou cancelar?
          </label>
          {box.pasted ? <p className="assist__eyebrow">Mensagem colada</p> : null}
          <textarea
            id="pedido"
            ref={field}
            className="assist__textarea"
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
            <p className="error" role="alert">
              {TOO_LONG}
            </p>
          ) : null}
          <Unreadable />
          <p id="pedido-dica" className={box.pasted ? 'assist__hint--small' : 'assist__hint'}>
            {box.pasted
              ? 'Dá para acrescentar algo antes de enviar, como “é para a filha dela”.'
              : HELP}
          </p>
        </div>
        {box.pasted ? null : (
          <div className="assist__softs">
            <button
              type="button"
              className="assist__soft"
              onClick={() => {
                void pasteMessage();
              }}
            >
              <ClipboardMark />
              Colar mensagem
            </button>
            <button type="button" className="assist__soft" onClick={picker.open}>
              <ImageMark />
              Anexar print
            </button>
          </div>
        )}
        {picker.element}
      </div>
      <div className="assist__foot">
        {box.pasted ? (
          <div className="assist__foot-row">
            <button type="button" className="assist__print" onClick={picker.open}>
              <ImageMark />
              Print
            </button>
            <button type="submit" className="assist__send" disabled={!check.ok}>
              Enviar
            </button>
          </div>
        ) : (
          <button type="submit" className="assist__send" disabled={!check.ok}>
            Enviar
          </button>
        )}
        {box.pasted ? null : (
          <p className="assist__note">O assistente preenche a consulta. Nada é salvo sem você.</p>
        )}
      </div>
    </form>
  );
}

function Mine({ children }: { children: ReactNode }) {
  return (
    <div className="thread__mine">
      <p className="thread__bubble">
        <span className="visually-hidden">Você: </span>
        {children}
      </p>
    </div>
  );
}

function FromAssistant({ children }: { children: ReactNode }) {
  return (
    <div className="thread__assistant">
      <AssistantMark />
      <div className="thread__said">{children}</div>
    </div>
  );
}

/** A screenshot the dentist sent: "PRINT ANEXADO", its thumbnail, then the note (SHOT-07). */
function PrintLine({ preview, note }: { preview: string; note: string }) {
  return (
    <div className="thread__pasted">
      <p className="assist__eyebrow">Print anexado</p>
      <img className="thread__print" src={preview} alt="Print anexado" />
      {note.trim() === '' ? null : <p className="thread__pasted-text">{note}</p>}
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
      if (shown.preview !== undefined) {
        return <PrintLine preview={shown.preview} note={shown.text} />;
      }
      return shown.pasted ? (
        <div className="thread__pasted">
          <p className="assist__eyebrow">Mensagem colada</p>
          <p className="thread__pasted-text">{shown.text}</p>
        </div>
      ) : (
        <Mine>{shown.text}</Mine>
      );
    case 'reply':
      return shown.preview === undefined ? (
        <Mine>{shown.text}</Mine>
      ) : (
        <PrintLine preview={shown.preview} note={shown.text} />
      );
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
          <p className="thread__question">{questionText(shown.field)}</p>
          {current
            ? shown.choices.map((value) => {
                const label = choiceLabel(shown.field, value, { today, workplaces });
                return (
                  <button
                    key={value}
                    type="button"
                    className="thread__choice"
                    onClick={() => {
                      assistant.choose(value);
                    }}
                  >
                    {label.dot === undefined ? null : (
                      <span className="thread__dot" style={{ background: label.dot }} />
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
      <p className="thread__question">{questionText('appointmentId')}</p>
      <p className="thread__sub">{countLine(appointments.length)}</p>
      {current ? (
        <ul className="thread__cards">
          {appointments.map((appointment) => {
            const place = workplaces.get(appointment.workplaceId);
            return (
              <li key={appointment.id}>
                <button
                  type="button"
                  className="thread__card"
                  onClick={() => {
                    assistant.choose(appointment.id);
                  }}
                >
                  <span className="thread__card-name">{appointment.patientName}</span>
                  <span className="thread__card-when">{cardLine(appointment)}</span>
                  {place === undefined ? null : (
                    <span className="thread__card-place">
                      <span
                        className="thread__dot"
                        style={{ background: workplaceColor(place.position) }}
                      />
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
          className="thread__link"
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
      <p className="thread__question">{questionText('appointmentId')}</p>
      <p className="thread__sub">{NO_MATCH}</p>
      {current ? (
        <button
          type="button"
          className="thread__link"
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
    <div className="thread">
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
        <div className="thread__assistant thread__assistant--center">
          <AssistantMark />
          <p className="thread__reading">Lendo o pedido</p>
          <span className="thread__dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </div>
      ) : null}
      {phase === 'nothing' ? (
        <FromAssistant>
          <p className="thread__question">Não encontrei um pedido de consulta nesta mensagem.</p>
          <p className="thread__sub">Ela não pede para marcar, mudar ou cancelar.</p>
        </FromAssistant>
      ) : null}
      {phase === 'unavailable' || phase === 'capped' ? (
        <div className="thread__alert">
          <AlertMark size={12} />
          <div className="thread__alert-text">
            <p className="thread__alert-title">
              {phase === 'capped'
                ? 'O assistente já leu muitos pedidos hoje.'
                : 'O assistente não está disponível agora.'}
            </p>
            <p className="thread__alert-body">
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
            <p className="thread__question">Pedido para cancelar esta consulta.</p>
          ) : (
            <>
              <p className="thread__question">Consulta pronta para conferir.</p>
              <p className="thread__sub">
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
  const picker = useImagePicker();
  const check = sendable(text);
  const { conversation, pending } = assistant;
  const attached = typeof pending === 'object' && pending !== null ? pending : null;
  const held = conversation === null ? 0 : screenshotsIn(conversation.transcript);
  // A conversation holds at most 2 screenshots (SHOT-09); one attached here counts.
  const canAttach = pending === null && held < SCREENSHOTS_MAX;
  const ready = attached !== null ? text.trim() === '' || check.ok : check.ok;
  return (
    <form
      className="reply"
      onSubmit={(event) => {
        event.preventDefault();
        if (!reading && ready && pending !== 'reading') {
          assistant.reply(text, attached ?? undefined);
          setText('');
        }
      }}
    >
      {pending === null || pending === 'unreadable' ? null : (
        <div className="reply__attached">
          {attached === null ? (
            <span className="reply__thumb" aria-hidden="true" />
          ) : (
            <img className="reply__thumb" src={attached.previewUrl} alt="Print anexado" />
          )}
          <span className="reply__name">{attached?.name ?? 'Abrindo o print…'}</span>
          <button
            type="button"
            className="reply__remove"
            aria-label="Remover print"
            onClick={() => {
              assistant.clearPending();
            }}
          >
            <CloseMark />
          </button>
        </div>
      )}
      <div className="reply__row">
        {canAttach ? (
          <button
            type="button"
            className="reply__image"
            aria-label="Anexar print"
            onClick={picker.open}
          >
            <ImageMark />
          </button>
        ) : null}
        {picker.element}
        <label htmlFor="resposta" className="visually-hidden">
          Sua resposta
        </label>
        <input
          id="resposta"
          className="reply__input"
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
          className="reply__send"
          aria-label="Enviar resposta"
          disabled={reading || pending === 'reading'}
        >
          <ArrowMark />
        </button>
      </div>
      {check.tooLong ? (
        <p className="error" role="alert">
          {TOO_LONG}
        </p>
      ) : null}
      <Unreadable />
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
      className={`assist__action assist__action--${look}`}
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
              className="assist__without"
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
        <div className="assist__actions">
          <button
            type="button"
            className="assist__action assist__action--primary"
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
        <div className="assist__actions">
          {toForm('dark')}
          <button
            type="button"
            className="assist__action assist__action--outline"
            onClick={() => {
              assistant.retry();
            }}
          >
            Tentar de novo
          </button>
        </div>
      );
    case 'capped':
      return <div className="assist__actions">{toForm('dark')}</div>;
    case 'proposed':
      return (
        <div className="assist__actions">
          <button
            type="button"
            className="assist__action assist__action--primary"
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
      <div className="assist__body assist__body--scroll">
        <Thread conversation={conversation} today={today} workplaces={workplaces} />
      </div>
      <div className="assist__foot">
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
    <div className="assist-layer">
      <div className="assist-layer__dim" aria-hidden="true" />
      <section
        ref={dialog}
        className={tall ? 'assist-sheet assist-sheet--tall' : 'assist-sheet'}
        role="dialog"
        aria-modal="true"
        aria-labelledby="assistente"
        tabIndex={-1}
      >
        <span className="assist-sheet__handle" aria-hidden="true" />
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
  const picker = useImagePicker();
  const check = sendable(box.text);
  const { focusBar, pending, conversation } = assistant;
  // The bar holds a print only while no conversation is open over it (capture 32).
  const holding = conversation === null && pending !== null && pending !== 'unreadable';
  const attached = holding && typeof pending === 'object' ? pending : null;
  const ready = holding ? attached !== null && (box.text.trim() === '' || check.ok) : check.ok;

  /** The first image among `files`: a paste carries no name of its own (SHOT-26). */
  function attachFrom(files: FileList, named: boolean): boolean {
    const image = Array.from(files).find((file) => file.type.startsWith('image/'));
    if (image === undefined) {
      return false;
    }
    assistant.attach(image, named ? image.name : undefined);
    return true;
  }

  // Only a "Fazer outro pedido" after this bar is drawn moves the focus to it.
  const seen = useRef(focusBar);
  useEffect(() => {
    if (focusBar !== seen.current) {
      seen.current = focusBar;
      field.current?.focus();
    }
  }, [focusBar]);

  function submit() {
    if (!ready) {
      return;
    }
    if (attached !== null) {
      assistant.start(box.text, false, attached);
    } else {
      assistant.start(box.text, box.pasted);
    }
    box.clear();
  }

  return (
    <div className="desk-assist">
      <form
        className="desk-assist__bar"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        onDragOver={(event) => {
          if (Array.from(event.dataTransfer.items).some((item) => item.kind === 'file')) {
            event.preventDefault();
          }
        }}
        onDrop={(event) => {
          if (event.dataTransfer.files.length > 0) {
            event.preventDefault();
            attachFrom(event.dataTransfer.files, true);
          }
        }}
      >
        <AssistantMark size={40} />
        {holding ? (
          <span className="desk-assist__chip">
            {attached === null ? (
              <span className="desk-assist__thumb" aria-hidden="true" />
            ) : (
              <img className="desk-assist__thumb" src={attached.previewUrl} alt="Print anexado" />
            )}
            <span className="desk-assist__name">{attached?.name ?? 'Abrindo o print…'}</span>
            <button
              type="button"
              className="desk-assist__remove"
              aria-label="Remover print"
              onClick={() => {
                assistant.clearPending();
                field.current?.focus();
              }}
            >
              <CloseMark />
            </button>
          </span>
        ) : null}
        <label htmlFor="pedido-mesa" className="visually-hidden">
          Pedido ao assistente
        </label>
        <textarea
          id="pedido-mesa"
          ref={field}
          className={holding ? 'desk-assist__input desk-assist__input--note' : 'desk-assist__input'}
          rows={1}
          placeholder={
            holding
              ? 'O nome no topo da conversa vira o nome do paciente.'
              : `Peça ao assistente. ${EXAMPLE}`
          }
          aria-describedby={focused && box.text === '' && !holding ? 'pedido-mesa-dica' : undefined}
          value={box.text}
          onFocus={() => {
            setFocused(true);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          onPaste={(event) => {
            // Ctrl+V with an image attaches it; text pastes as before (SHOT-26).
            if (
              event.clipboardData.files.length > 0 &&
              attachFrom(event.clipboardData.files, false)
            ) {
              event.preventDefault();
              return;
            }
            box.onPaste(event);
          }}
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
          type="button"
          className="desk-assist__image"
          aria-label="Anexar print"
          onClick={picker.open}
        >
          <ImageMark />
        </button>
        {picker.element}
        <button type="submit" className="desk-assist__send" disabled={!ready}>
          {holding ? 'Ler print' : 'Enviar'}
        </button>
      </form>
      {check.tooLong ? (
        <p className="error desk-assist__line" role="alert">
          {TOO_LONG}
        </p>
      ) : null}
      {pending === 'unreadable' && conversation === null ? (
        <p className="error desk-assist__line" role="alert">
          {UNREADABLE}
        </p>
      ) : null}
      {focused && box.text === '' && !holding ? (
        <p id="pedido-mesa-dica" className="desk-assist__line">
          {HELP_DESKTOP}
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
    <div className="panel" data-testid="assistant-dim">
      <section
        ref={dialog}
        className="panel__dialog assist-panel"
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
