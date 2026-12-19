import type { Locator, Page, Route } from '@playwright/test';
import {
  type AppointmentChoice,
  type AssistantField,
  type AssistantProposal,
  type AssistantTurnRequest,
  type MoveProposal,
  assistantTurnRequestSchema,
  type TranscriptEntry,
} from '../../src/shared/assistant.ts';
import { MONDAY, monday, open, type Week } from './agenda-support.js';
import { expect, isDesktop, seed } from './support.js';

/** The proposal the captures draw: Pedro Martins, Thursday 3 December, 15:00, 60 min. */
export const THURSDAY = '2026-12-03';

/** What the turn endpoint answers next. */
export type Answer =
  | { question: AssistantField; choices?: string[]; appointments?: AppointmentChoice[] }
  | { proposal: Partial<Proposal> }
  /** A move or cancel proposal, as the server answers it. */
  | { change: AssistantProposal }
  | 'nothing'
  | { status: number }
  | 'failed'
  /** Never answers: the client's own 35 s decide. */
  | 'hang'
  /** Answers with `then` once `release()` is called. */
  | { held: Exclude<Answer, { held: unknown }> };

export interface Proposal {
  patientName: string;
  patientPhone: string | null;
  workplaceId: string;
  localDate: string;
  localStart: string;
  durationMinutes: number;
}

export interface Turns {
  /** Every request the page sent, parsed by the server's own schema. */
  requests: AssistantTurnRequest[];
  /** Requests the server would refuse with `400`: a test expects none. */
  refused: unknown[];
  /** Replaces the answers to come. */
  answer: (...answers: Answer[]) => void;
  /** Lets a held answer go. */
  release: () => void;
  /** How many requests have had their answer, or their abort, so far. */
  answered: number;
}

function dentistEntry(message: AssistantTurnRequest['message']): TranscriptEntry {
  return 'text' in message
    ? { role: 'dentist', text: message.text }
    : { role: 'dentist', choice: message.choice };
}

/**
 * Stands in for `POST /assistant/turns` as #41's endpoint answers, with the outcome the test
 * names: the turn's own transcript grows as the server's does (the request's, the message, and a
 * question when there is one). Every request is parsed with `assistantTurnRequestSchema`; one it
 * refuses answers `400`, as the server would.
 */
export async function stubTurns(page: Page, ...answers: Answer[]): Promise<Turns> {
  let queue = [...answers];
  let gate: (() => void) | undefined;
  const turns: Turns = {
    requests: [],
    refused: [],
    answer: (...next) => {
      queue = [...next];
    },
    release: () => {
      gate?.();
    },
    answered: 0,
  };

  async function reply(route: Route, request: AssistantTurnRequest, answer: Answer) {
    if (typeof answer === 'object' && 'held' in answer) {
      await new Promise<void>((resolve) => {
        gate = resolve;
      });
      await reply(route, request, answer.held);
      return;
    }
    if (answer === 'hang') {
      return;
    }
    if (answer === 'failed') {
      await route.abort('connectionreset');
      return;
    }
    if (typeof answer === 'object' && 'status' in answer) {
      await route.fulfill({
        status: answer.status,
        contentType: 'application/problem+json',
        body: JSON.stringify({ type: 'stub', title: 'Stub', status: answer.status }),
      });
      return;
    }
    const transcript = [...request.transcript, dentistEntry(request.message)];
    let outcome: unknown;
    if (answer === 'nothing') {
      outcome = { type: 'nothing' };
    } else if ('question' in answer) {
      const choices = answer.choices ?? [];
      transcript.push({ role: 'assistant', question: { field: answer.question, choices } });
      outcome = {
        type: 'question',
        field: answer.question,
        choices,
        ...(answer.appointments === undefined ? {} : { appointments: answer.appointments }),
      };
    } else if ('change' in answer) {
      outcome = { type: 'proposal', proposal: answer.change };
    } else {
      outcome = { type: 'proposal', proposal: { kind: 'book', ...answer.proposal } };
    }
    await route.fulfill({ status: 200, json: { transcript, outcome } });
  }

  await page.route('**/assistant/turns', async (route) => {
    const parsed = assistantTurnRequestSchema.safeParse(route.request().postDataJSON());
    if (!parsed.success) {
      turns.refused.push(route.request().postDataJSON());
      await route.fulfill({ status: 400, json: { type: 'validation_error', status: 400 } });
      return;
    }
    turns.requests.push(parsed.data);
    const next = queue.length > 1 ? queue.shift() : queue[0];
    try {
      await reply(route, parsed.data, next ?? 'nothing');
    } catch {
      // The page abandoned the turn and aborted it before its answer came.
    }
    turns.answered += 1;
  });
  return turns;
}

/** The captures' Monday at 10:20, and the proposal's place, Odonto Centro (the second). */
export async function assistantMonday(
  page: Page,
  time: string | null = '10:20',
): Promise<Week & { pedro: Proposal }> {
  const week = await monday(page, time);
  return {
    ...week,
    pedro: {
      patientName: 'Pedro Martins',
      patientPhone: null,
      workplaceId: week.who.workplaces[1]?.id ?? '',
      localDate: THURSDAY,
      localStart: '15:00',
      durationMinutes: 60,
    },
  };
}

/** The captures' Thursday, 3 December 2026, and Friday. */
export const FRIDAY = '2026-12-04';

/**
 * The two Julianas of captures 10 to 13 on Thursday: Rocha at 11:30 in Odonto Centro, Moraes at
 * 16:00 in Clínica Bela Vista, both with the captures' phone.
 */
export async function julianas(
  page: Page,
  week: Week,
): Promise<{ rocha: AppointmentChoice; moraes: AppointmentChoice }> {
  const odonto = week.who.workplaces[1]?.id ?? '';
  const bela = week.who.workplaces[0]?.id ?? '';
  const rocha = await seed(page, week.who, {
    patientName: 'Juliana Rocha',
    localStart: '11:30',
    workplace: 1,
    localDate: THURSDAY,
    patientPhone: '11900000002',
  });
  const moraes = await seed(page, week.who, {
    patientName: 'Juliana Moraes',
    localStart: '16:00',
    workplace: 0,
    localDate: THURSDAY,
    patientPhone: '11900000004',
  });
  return {
    rocha: {
      id: rocha,
      patientName: 'Juliana Rocha',
      localDate: THURSDAY,
      localStart: '11:30',
      workplaceId: odonto,
    },
    moraes: {
      id: moraes,
      patientName: 'Juliana Moraes',
      localDate: THURSDAY,
      localStart: '16:00',
      workplaceId: bela,
    },
  };
}

/** Juliana Rocha's move to Friday at the same time, as the server proposes it (capture 12). */
export function rochaToFriday(rocha: AppointmentChoice): MoveProposal {
  return {
    kind: 'move',
    appointmentId: rocha.id,
    fromDate: rocha.localDate,
    patientName: rocha.patientName,
    patientPhone: '11900000002',
    workplaceId: rocha.workplaceId,
    localDate: FRIDAY,
    localStart: rocha.localStart,
    durationMinutes: 60,
  };
}

/** The rest of the captures' week, so the desktop draws seven columns as the captures do. */
export async function restOfWeek(page: Page, week: Week): Promise<void> {
  const rows = [
    { patientName: 'Paulo Mendes', localStart: '09:00', workplace: 1, day: '2026-12-01' },
    { patientName: 'Renata Costa', localStart: '16:00', workplace: 1, day: '2026-12-01' },
    { patientName: 'Tiago Nunes', localStart: '08:00', workplace: 0, day: '2026-12-03' },
    { patientName: 'Lúcia Freitas', localStart: '10:30', workplace: 2, day: '2026-12-03' },
    { patientName: 'Rafael Gomes', localStart: '09:00', workplace: 0, day: '2026-12-04' },
    { patientName: 'Sônia Prado', localStart: '11:00', workplace: 0, day: '2026-12-04' },
    { patientName: 'Igor Matos', localStart: '14:30', workplace: 1, day: '2026-12-04' },
    { patientName: 'Clara Ribeiro', localStart: '09:00', workplace: 2, day: '2026-12-05' },
    { patientName: 'Helena Duarte', localStart: '10:00', workplace: 2, day: '2026-12-06' },
  ];
  for (const row of rows) {
    await seed(page, week.who, { ...row, localDate: row.day });
  }
}

/** The phone's sheet or the desktop's side panel. */
/** The line over a form the assistant filled in, with its mark and "Ver conversa", found by its text's end. */
export function assistedLine(page: Page): Locator {
  return page
    .getByRole('dialog')
    .getByText(/\. Confira e salve\.$/)
    .locator('..');
}

export function conversation(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Assistente' });
}

/** The phone's bar that opens the box. */
export function bar(page: Page): Locator {
  return page.getByRole('button', { name: /Peça ao assistente/ });
}

/** The box a request is written in: the phone's open box, or the desktop's bar. */
export function requestBox(page: Page): Locator {
  return isDesktop()
    ? page.getByLabel('Pedido ao assistente')
    : page.getByLabel('O que você quer agendar, mudar ou cancelar?');
}

/** Opens Hoje and sends `text` as written, from the phone's box or the desktop's bar. */
export async function sendRequest(page: Page, text: string): Promise<void> {
  await open(page);
  if (!isDesktop()) {
    await bar(page).click();
  }
  await requestBox(page).fill(text);
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(conversation(page)).toBeVisible();
}

/** The reply box under a question. */
export function replyBox(page: Page): Locator {
  return conversation(page).getByLabel('Sua resposta');
}

/** What the conversation offers under it: the reply box, or its buttons. */
export function actions(page: Page): Locator {
  return conversation(page).getByTestId('assistant-actions');
}

export function replySend(page: Page): Locator {
  return conversation(page).getByRole('button', { name: 'Enviar resposta' });
}

/** The booking draft in the tab, as Nova consulta keeps it. */
export async function storedDraft(page: Page): Promise<Record<string, unknown> | null> {
  const raw = await page.evaluate(() => sessionStorage.getItem('fairy.booking-draft'));
  return raw === null ? null : (JSON.parse(raw) as Record<string, unknown>);
}

/** Every `POST /appointments` body the page sends from now on. */
export function bookings(page: Page): Record<string, unknown>[] {
  const sent: Record<string, unknown>[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/appointments') {
      sent.push(request.postDataJSON() as Record<string, unknown>);
    }
  });
  return sent;
}

export { MONDAY };
