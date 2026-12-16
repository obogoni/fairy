import type { AssistantMessage } from '../../../../shared/assistant.js';
import {
  AGENDA,
  allEvalCases,
  ask,
  BELA_VISTA,
  book,
  cancelled,
  CENTRO,
  type EvalCase,
  MARCOS,
  moved,
  TERESA,
  THURSDAY,
} from './cases.js';
import type { ScreenshotName } from './screenshots/chats.js';
import { loadScreenshot } from './screenshots/load.js';

/** A screenshot case's image, with the dentist's note when there is one. */
function shot(name: ScreenshotName, note?: string): AssistantMessage {
  return { image: loadScreenshot(name), ...(note === undefined ? {} : { text: note }) };
}

/**
 * The Screenshots cases (FRY-44, SHOT-23): fake WhatsApp chats drawn as JPEGs at the size the
 * browser sends, read on Thursday 2026-12-10 with two places, each with the outcome Fairy must
 * answer. The case's id is its image's name.
 */
export const screenshotCases: readonly EvalCase[] = [
  {
    id: 'header-name',
    tags: ['header-name'],
    ...THURSDAY,
    turns: [
      {
        message: shot('header-name'),
        expect: book('Larissa Teixeira', CENTRO, '2026-12-11', '15:00', 45),
      },
    ],
  },
  {
    id: 'no-header-name',
    tags: ['no-header-name'],
    ...THURSDAY,
    turns: [
      { message: shot('no-header-name'), expect: ask('patientName') },
      {
        message: { text: 'Renato Prado' },
        expect: book('Renato Prado', CENTRO, '2026-12-11', '09:00', 45),
      },
    ],
  },
  {
    id: 'not-a-chat',
    tags: ['not-a-chat'],
    ...THURSDAY,
    turns: [{ message: shot('not-a-chat'), expect: { type: 'nothing' } }],
  },
  {
    id: 'with-note',
    tags: ['with-note'],
    ...THURSDAY,
    turns: [
      {
        message: shot('with-note', 'no Bela Vista'),
        expect: book('Bruno Almeida', BELA_VISTA, '2026-12-14', '10:00', 45),
      },
    ],
  },
  {
    id: 'note-names-patient',
    tags: ['note-names-patient'],
    ...THURSDAY,
    turns: [
      {
        message: shot('note-names-patient', 'é para a filha dela, Sofia Mendes'),
        expect: book('Sofia Mendes', CENTRO, '2026-12-15', '14:00', 45),
      },
    ],
  },
  {
    id: 'screenshot-move',
    tags: ['screenshot-move'],
    ...AGENDA,
    turns: [
      {
        message: shot('screenshot-move'),
        search: { name: 'Teresa Lima', day: '2026-12-11' },
        expect: moved(TERESA, '2026-12-14', '09:00'),
      },
    ],
  },
  {
    id: 'screenshot-cancel',
    tags: ['screenshot-cancel'],
    ...AGENDA,
    turns: [
      {
        message: shot('screenshot-cancel'),
        search: { name: 'Marcos Pereira', day: '2026-12-15' },
        expect: cancelled(MARCOS),
      },
    ],
  },
  {
    id: 'group-chat',
    tags: ['group-chat'],
    ...THURSDAY,
    turns: [{ message: shot('group-chat'), expect: ask('patientName') }],
  },
];

/** Every case the eval runs: the booking set, Move and cancel's, then the screenshots'. */
export const everyEvalCase: readonly EvalCase[] = [...allEvalCases, ...screenshotCases];
