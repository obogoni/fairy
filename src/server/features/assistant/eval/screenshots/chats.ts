/**
 * The fake WhatsApp chats the screenshot cases read (FRY-44, SHOT-23), one per case. `render.mts`
 * draws each as `<name>.jpg`; the offline test's perfect model transcribes them from here. Every
 * name and number is invented; phones are in the fake range 119000000NN.
 */
export interface Chat {
  /** The contact or group name at the top of the chat. */
  header: string;
  /** The line under the header: "online", or a group's members. */
  subtitle: string;
  /** In order; `me` is the dentist's side. */
  bubbles: readonly { me: boolean; text: string; time: string }[];
  /** A page that is not a chat at all: drawn as a document instead. */
  document?: readonly string[];
}

export const chats = {
  'header-name': {
    header: 'Larissa Teixeira',
    subtitle: 'online',
    bubbles: [
      { me: false, text: 'Oi doutora, tudo bem?', time: '08:41' },
      { me: false, text: 'Consegue me encaixar amanhã às 15h no Centro?', time: '08:42' },
      { me: true, text: 'Oi Larissa! Vou ver aqui', time: '08:50' },
    ],
  },
  'no-header-name': {
    header: '+55 11 90000-0051',
    subtitle: 'online',
    bubbles: [
      { me: false, text: 'Boa tarde! Queria marcar uma limpeza', time: '14:02' },
      { me: false, text: 'Pode ser sexta às 9h no Centro?', time: '14:02' },
    ],
  },
  'not-a-chat': {
    header: '',
    subtitle: '',
    bubbles: [],
    document: [
      'RECIBO',
      'Recebi de Paciente Exemplo a quantia de R$ 250,00',
      'referente a limpeza e avaliação.',
      'São Paulo, 3 de dezembro de 2026',
    ],
  },
  'with-note': {
    header: 'Bruno Almeida',
    subtitle: 'visto por último hoje às 07:58',
    bubbles: [
      { me: false, text: 'Doutora, pode ser segunda às 10h?', time: '07:55' },
      { me: false, text: 'É pra trocar a resina', time: '07:56' },
    ],
  },
  'note-names-patient': {
    header: 'Carla Mendes',
    subtitle: 'online',
    bubbles: [
      { me: false, text: 'Oi doutora!', time: '19:10' },
      {
        me: false,
        text: 'Consegue atender minha filha terça às 14h no Centro? Ela está com dor no dente',
        time: '19:11',
      },
    ],
  },
  'screenshot-move': {
    header: 'Teresa Lima',
    subtitle: 'online',
    bubbles: [
      {
        me: false,
        text: 'Oi doutora, preciso remarcar a de amanhã para segunda, mesmo horário. Pode ser?',
        time: '10:05',
      },
    ],
  },
  'screenshot-cancel': {
    header: 'Marcos Pereira',
    subtitle: 'online',
    bubbles: [
      { me: false, text: 'Boa noite doutora', time: '21:30' },
      {
        me: false,
        text: 'Não vou conseguir ir na terça, surgiu uma viagem. Pode desmarcar?',
        time: '21:31',
      },
    ],
  },
  'group-chat': {
    header: 'Família Souza',
    subtitle: 'Ana, Pedro, Você',
    bubbles: [
      {
        me: false,
        text: 'Doutora, dá pra marcar quarta às 11h no Centro?',
        time: '12:20',
      },
    ],
  },
} as const satisfies Record<string, Chat>;

export type ScreenshotName = keyof typeof chats;

/** The chat as a perfect model transcribes it: its messages, in order (AD-043). */
export function transcription(name: ScreenshotName): string {
  const chat: Chat = chats[name];
  return [...(chat.document ?? []), ...chat.bubbles.map((bubble) => bubble.text)].join('\n');
}
