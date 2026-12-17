import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import {
  TRANSCRIPT_MAX,
  type AppointmentChoice,
  type AssistantField,
  type AssistantProposal,
  type AssistantTurnRequest,
  type TranscriptEntry,
} from '../../shared/assistant.js';
import { appointmentPath, editPath } from './paths.js';
import { signedOut } from './session.js';
import { questionText, tappedLabel } from './assistant-rules.js';
import { sendTurn } from './assistant-turn.js';
import { type Attachment, reduceImage } from './screenshot.js';

/** One line of the conversation as the dentist sees it. */
export type Shown =
  /** `preview`: the thumbnail of a screenshot sent with it (SHOT-07). */
  | { kind: 'request'; text: string; pasted: boolean; preview?: string }
  | { kind: 'reply'; text: string; preview?: string }
  | {
      kind: 'choice';
      field: AssistantField;
      value: string;
      /** A tapped appointment, named as the card was (MC-24). */
      label?: string;
    }
  | {
      kind: 'question';
      field: AssistantField;
      choices: string[];
      /** On `appointmentId` with choices: the cards, in the choices' order. */
      appointments?: AppointmentChoice[];
    };

/** The plan's state diagram, past "Empty": where the conversation stands. */
export type Phase = 'reading' | 'asking' | 'proposed' | 'nothing' | 'unavailable' | 'capped';

export interface Conversation {
  shown: Shown[];
  /** The transcript the last turn returned, sent with the next message. */
  transcript: TranscriptEntry[];
  phase: Phase;
  /** The last turn sent: "Tentar de novo" sends it again. */
  turn: AssistantTurnRequest;
  /** The proposal it ended with, once handed to its screen. */
  proposal: AssistantProposal | null;
}

export interface Assistant {
  /** Held in this tab's memory only (D2): a reload or a sign-out ends it. */
  conversation: Conversation | null;
  /** The phone's sheet or the desktop's side panel is on screen. */
  open: boolean;
  /** A proposal on its way to its screen, taken once the screen shows it. */
  handoff: AssistantProposal | null;
  /** Grows when the desktop bar should take focus ("Fazer outro pedido"). */
  focusBar: number;
  /**
   * The image an image control picked, not sent yet: being reduced, ready, or one the browser
   * could not read (SHOT-29). Every control attaches through `attach`, and the box on screen
   * shows it.
   */
  pending: Attachment | 'reading' | 'unreadable' | null;
  show: () => void;
  /** Reduces an image the dentist picked, pasted or dropped, and holds it as `pending`. */
  attach: (file: Blob, name?: string) => void;
  /** "Remover" or "×": the pending image goes. */
  clearPending: () => void;
  /** With `attachment`, the message is the screenshot and `text`, when not blank, its note. */
  start: (text: string, pasted: boolean, attachment?: Attachment) => void;
  /** With `attachment`, the answer is the screenshot and `text`, when not blank, its note. */
  reply: (text: string, attachment?: Attachment) => void;
  choose: (value: string) => void;
  retry: () => void;
  /** "×" or Escape: the conversation ends and a turn still reading is abandoned. */
  end: () => void;
  /** "Fazer outro pedido". */
  again: () => void;
  /** "Agendar pelo formulário": Nova consulta as from "+", the conversation kept. */
  toForm: () => void;
  /** "Preencher sem o assistente": the turn is abandoned and the conversation ends. */
  fillWithout: () => void;
  /** "Abrir consulta": the proposal again, with no turn. */
  openProposal: () => void;
  takeHandoff: () => void;
  /** "Nenhuma destas": the cards give way to the question for the name, with no turn (MC-26). */
  noneOfThese: () => void;
  /** "Procurar na agenda": the conversation is kept and the week shows (MC-27). */
  searchAgenda: () => void;
  /**
   * "Não é esta": back to `origin` with the conversation open on the question for the name; the
   * next reply goes with the proposal turn's transcript and that question (MC-36).
   */
  notThis: (origin: string) => void;
  /** Back from a form to `origin`, with the conversation open when it was reached from it. */
  back: (origin: string, showConversation: boolean) => void;
}

const AssistantContext = createContext<Assistant | null>(null);

export function useAssistant(): Assistant {
  const assistant = useContext(AssistantContext);
  if (assistant === null) {
    throw new Error('useAssistant outside AssistantScope');
  }
  return assistant;
}

/** What a form opened from the conversation carries in its history state. */
export interface FromAssistant {
  from: string;
  assistant: true;
}

export function fromAssistant(state: unknown): boolean {
  return (state as Partial<FromAssistant> | null)?.assistant === true;
}

/**
 * The assistant's conversation for the screens behind sign-in: above the routes, so it outlives
 * a trip to Nova consulta, and in memory, so nothing of it reaches storage or the address (D2).
 * Announcements go to one polite live region that every screen shares.
 */
export function AssistantScope({ children }: { children?: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [open, setOpen] = useState(false);
  const [handoff, setHandoff] = useState<AssistantProposal | null>(null);
  const [focusBar, setFocusBar] = useState(0);
  const [pending, setPendingState] = useState<Assistant['pending']>(null);
  const pendingRef = useRef<Assistant['pending']>(null);
  const attachId = useRef(0);
  const [announcement, setAnnouncement] = useState('');
  const here = useRef('/');
  const current = useRef<Conversation | null>(null);
  const turnId = useRef(0);
  const inFlight = useRef<AbortController | null>(null);

  // Where the conversation is: the agenda page a screen opened from it returns to. The forms and
  // the appointment screen it opens are never that page.
  useLayoutEffect(() => {
    if (location.pathname !== '/agendar' && !location.pathname.startsWith('/consulta/')) {
      here.current = `${location.pathname}${location.search}`;
    }
  }, [location.pathname, location.search]);

  /** Sets the pending image; one replaced or dropped before it was sent frees its preview. */
  const setPending = useCallback((next: Assistant['pending'], sent = false) => {
    const before = pendingRef.current;
    if (!sent && typeof before === 'object' && before !== null && before !== next) {
      URL.revokeObjectURL(before.previewUrl);
    }
    pendingRef.current = next;
    setPendingState(next);
  }, []);

  const update = useCallback((next: Conversation | null) => {
    current.current = next;
    setConversation(next);
  }, []);

  /** Abandons the turn in flight: its answer, when it comes, changes nothing. */
  const abandon = useCallback(() => {
    turnId.current += 1;
    inFlight.current?.abort();
    inFlight.current = null;
  }, []);

  const toBooking = useCallback(
    (state: { from: string; assistant?: true }) => {
      void navigate('/agendar', { state });
    },
    [navigate],
  );

  /** The screen a proposal opens: Nova consulta, Editar consulta or the appointment. */
  const toProposal = useCallback(
    (proposal: AssistantProposal) => {
      setHandoff(proposal);
      setOpen(false);
      const state = { from: here.current, assistant: true as const };
      switch (proposal.kind) {
        case 'book':
          toBooking(state);
          return;
        case 'move':
          void navigate(editPath({ id: proposal.appointmentId, localDate: proposal.fromDate }), {
            state,
          });
          return;
        case 'cancel':
          void navigate(
            appointmentPath({ id: proposal.appointmentId, localDate: proposal.localDate }),
            { state: { ...state, cancel: proposal.appointmentId } },
          );
      }
    },
    [navigate, toBooking],
  );

  const run = useCallback(
    async (turn: AssistantTurnRequest) => {
      abandon();
      const id = turnId.current;
      const controller = new AbortController();
      inFlight.current = controller;
      // Cleared at each turn, so an answer worded as the last one is announced again (AC 41).
      setAnnouncement('');
      const result = await sendTurn(turn, controller.signal);
      const base = current.current;
      if (id !== turnId.current || base === null) {
        return;
      }
      inFlight.current = null;
      switch (result.kind) {
        case 'signed-out':
          update(null);
          setOpen(false);
          signedOut(queryClient);
          return;
        case 'capped':
          update({ ...base, phase: 'capped' });
          setAnnouncement('O assistente já leu muitos pedidos hoje.');
          return;
        case 'unavailable':
          update({ ...base, phase: 'unavailable' });
          setAnnouncement('O assistente não está disponível agora.');
          return;
        default:
      }
      const { transcript, outcome } = result.response;
      if (outcome.type === 'question') {
        update({
          ...base,
          transcript,
          phase: 'asking',
          shown: [
            ...base.shown,
            {
              kind: 'question',
              field: outcome.field,
              choices: outcome.choices,
              ...(outcome.appointments === undefined ? {} : { appointments: outcome.appointments }),
            },
          ],
        });
        setAnnouncement(questionText(outcome.field));
      } else if (outcome.type === 'nothing') {
        update({ ...base, transcript, phase: 'nothing' });
        setAnnouncement('Não encontrei um pedido de consulta nesta mensagem.');
      } else {
        update({ ...base, transcript, phase: 'proposed', proposal: outcome.proposal });
        setAnnouncement(
          outcome.proposal.kind === 'cancel'
            ? 'Pedido para cancelar esta consulta.'
            : 'Preenchido pelo assistente. Confira e salve.',
        );
        toProposal(outcome.proposal);
      }
    },
    [abandon, queryClient, toProposal, update],
  );

  const send = useCallback(
    (shown: Shown, message: AssistantTurnRequest['message']) => {
      const base = current.current;
      if (base?.phase !== 'asking') {
        return;
      }
      const turn = { transcript: base.transcript, message };
      update({ ...base, shown: [...base.shown, shown], phase: 'reading', turn });
      void run(turn);
    },
    [run, update],
  );

  const end = useCallback(() => {
    abandon();
    // The thumbnails go with the conversation: nothing of a screenshot outlives it (D2).
    for (const line of current.current?.shown ?? []) {
      if ((line.kind === 'request' || line.kind === 'reply') && line.preview !== undefined) {
        URL.revokeObjectURL(line.preview);
      }
    }
    attachId.current += 1;
    setPending(null);
    update(null);
    setOpen(false);
  }, [abandon, setPending, update]);

  // The actions read the conversation through a ref, so they are made once and every screen
  // that only calls them is not drawn again when the conversation changes.
  const actions = useMemo<
    Omit<Assistant, 'conversation' | 'open' | 'handoff' | 'focusBar' | 'pending'>
  >(
    () => ({
      show: () => {
        setOpen(true);
      },
      attach: (file, name) => {
        attachId.current += 1;
        const id = attachId.current;
        setPending('reading');
        void reduceImage(file, name).then((result) => {
          if (id === attachId.current) {
            setPending(result);
          } else if (result !== 'unreadable') {
            URL.revokeObjectURL(result.previewUrl);
          }
        });
      },
      clearPending: () => {
        attachId.current += 1;
        setPending(null);
      },
      start: (text, pasted, attachment) => {
        const note = text.trim() === '' ? {} : { text };
        const turn: AssistantTurnRequest = {
          transcript: [],
          message: attachment === undefined ? { text } : { image: attachment.screenshot, ...note },
        };
        // Sending clears what the box held: the print sent, or a refusal to read one.
        setPending(null, attachment !== undefined);
        update({
          shown: [
            {
              kind: 'request',
              text,
              pasted,
              ...(attachment === undefined ? {} : { preview: attachment.previewUrl }),
            },
          ],
          transcript: [],
          phase: 'reading',
          turn,
          proposal: null,
        });
        setOpen(true);
        void run(turn);
      },
      reply: (text, attachment) => {
        if (attachment === undefined) {
          if (pendingRef.current === 'unreadable') {
            setPending(null);
          }
          send({ kind: 'reply', text }, { text });
          return;
        }
        setPending(null, true);
        send(
          { kind: 'reply', text, preview: attachment.previewUrl },
          { image: attachment.screenshot, ...(text.trim() === '' ? {} : { text }) },
        );
      },
      choose: (value) => {
        const question = current.current?.shown.at(-1);
        if (question?.kind === 'question') {
          const card = question.appointments?.find((each) => each.id === value);
          send(
            {
              kind: 'choice',
              field: question.field,
              value,
              ...(card === undefined ? {} : { label: tappedLabel(card) }),
            },
            { choice: value },
          );
        }
      },
      retry: () => {
        const base = current.current;
        if (base?.phase === 'unavailable') {
          update({ ...base, phase: 'reading' });
          void run(base.turn);
        }
      },
      end,
      again: () => {
        end();
        setOpen(true);
        setFocusBar((count) => count + 1);
      },
      toForm: () => {
        setOpen(false);
        toBooking({ from: here.current, assistant: true });
      },
      fillWithout: () => {
        end();
        toBooking({ from: here.current });
      },
      openProposal: () => {
        const proposal = current.current?.proposal ?? null;
        if (proposal !== null) {
          toProposal(proposal);
        }
      },
      takeHandoff: () => {
        setHandoff(null);
      },
      noneOfThese: () => {
        const base = current.current;
        const last = base?.shown.at(-1);
        if (base?.phase === 'asking' && last?.kind === 'question') {
          // The transcript keeps the cards' question: the typed name answers it.
          update({
            ...base,
            shown: [
              ...base.shown.slice(0, -1),
              { kind: 'question', field: 'appointmentId', choices: [] },
            ],
          });
        }
      },
      searchAgenda: () => {
        setOpen(false);
        void navigate('/semana');
      },
      notThis: (origin) => {
        const base = current.current;
        if (base?.phase !== 'proposed') {
          return;
        }
        const asked: TranscriptEntry = {
          role: 'assistant',
          question: { field: 'appointmentId', choices: [] },
        };
        // Past the limit only the request stays, so the next turn is never refused (AD-030).
        const first = base.transcript[0];
        const transcript =
          base.transcript.length < TRANSCRIPT_MAX || first === undefined
            ? [...base.transcript, asked]
            : [first, asked];
        update({
          ...base,
          phase: 'asking',
          proposal: null,
          transcript,
          shown: [...base.shown, { kind: 'question', field: 'appointmentId', choices: [] }],
        });
        setOpen(true);
        void navigate(origin);
      },
      back: (origin, showConversation) => {
        setOpen(showConversation && current.current !== null);
        void navigate(origin);
      },
    }),
    [end, navigate, run, send, setPending, toBooking, toProposal, update],
  );

  const assistant = useMemo<Assistant>(
    () => ({ conversation, open, handoff, focusBar, pending, ...actions }),
    [actions, conversation, focusBar, handoff, open, pending],
  );

  return (
    <AssistantContext.Provider value={assistant}>
      {children ?? <Outlet />}
      <p className="visually-hidden" aria-live="polite" aria-atomic="true" data-testid="announcer">
        {announcement}
      </p>
    </AssistantContext.Provider>
  );
}
