import * as z from 'zod/mini';

/** The booking-form fields a question can name (door 3). */
export const assistantFields = [
  'patientName',
  'workplaceId',
  'localDate',
  'localStart',
  'durationMinutes',
  'appointmentId',
] as const;

export type AssistantField = (typeof assistantFields)[number];

/** The most entries a transcript holds: about six turns. */
export const TRANSCRIPT_MAX = 12;

/** The longest `text`, in characters after trimming. */
export const TEXT_MAX = 4_000;

/** The most choices a question offers: the screens draw short lists of taps. */
export const CHOICES_MAX = 6;

/** A form value: a workplace id, `YYYY-MM-DD`, `HH:MM` or minutes as text. */
const choiceSchema = z.string().check(z.minLength(1), z.maxLength(64));

/** Sent as typed, kept as typed: the length is counted after trimming. */
const textSchema = z.string().check(
  z.refine(
    (value) => {
      const length = value.trim().length;
      return length >= 1 && length <= TEXT_MAX;
    },
    { error: `1 to ${String(TEXT_MAX)} characters` },
  ),
);

export const assistantQuestionSchema = z.strictObject({
  field: z.enum(assistantFields),
  choices: z.array(choiceSchema).check(z.maxLength(CHOICES_MAX)),
});

export type AssistantQuestion = z.infer<typeof assistantQuestionSchema>;

const dentistTextSchema = z.strictObject({ role: z.literal('dentist'), text: textSchema });
const dentistChoiceSchema = z.strictObject({ role: z.literal('dentist'), choice: choiceSchema });
const assistantEntrySchema = z.strictObject({
  role: z.literal('assistant'),
  question: assistantQuestionSchema,
});

/** One step of the conversation, in Fairy's terms (door 2, AD-027). */
export const transcriptEntrySchema = z.union([
  dentistTextSchema,
  dentistChoiceSchema,
  assistantEntrySchema,
]);

export type TranscriptEntry = z.infer<typeof transcriptEntrySchema>;

/** What the dentist sends in this turn: typed text, or a choice tapped from the last question. */
export const assistantMessageSchema = z.union([
  z.strictObject({ text: textSchema }),
  z.strictObject({ choice: choiceSchema }),
]);

export type AssistantMessage = z.infer<typeof assistantMessageSchema>;

/** True when `choice` is one of the choices of the question in `entry`. */
function answers(entry: TranscriptEntry | undefined, choice: string): boolean {
  return entry !== undefined && 'question' in entry && entry.question.choices.includes(choice);
}

/**
 * `POST /assistant/turns`. A choice, in the transcript or as the message, answers the question
 * right before it and is one of its choices.
 */
export const assistantTurnRequestSchema = z
  .strictObject({
    transcript: z.array(transcriptEntrySchema).check(z.maxLength(TRANSCRIPT_MAX)),
    message: assistantMessageSchema,
  })
  .check(
    z.superRefine((body, context) => {
      body.transcript.forEach((entry, index) => {
        if ('choice' in entry && !answers(body.transcript[index - 1], entry.choice)) {
          context.issues.push({
            code: 'custom',
            message: 'A choice answers the question before it',
            input: entry,
            path: ['transcript', index, 'choice'],
          });
        }
      });
      if ('choice' in body.message && !answers(body.transcript.at(-1), body.message.choice)) {
        context.issues.push({
          code: 'custom',
          message: 'A choice answers the last question',
          input: body.message,
          path: ['message', 'choice'],
        });
      }
    }),
  );

export type AssistantTurnRequest = z.infer<typeof assistantTurnRequestSchema>;

/** A booking in the form's own fields, waiting for the dentist (D1, D5). */
export const bookingProposalSchema = z.object({
  kind: z.literal('book'),
  patientName: z.string(),
  patientPhone: z.nullable(z.string()),
  workplaceId: z.string(),
  localDate: z.string(),
  localStart: z.string(),
  durationMinutes: z.int(),
});

export type BookingProposal = z.infer<typeof bookingProposalSchema>;

/**
 * A move of one scheduled appointment, in the edit form's own fields. `fromDate` is the day it is
 * on now, which the edit screen's address needs.
 */
export const moveProposalSchema = z.object({
  kind: z.literal('move'),
  appointmentId: z.string(),
  fromDate: z.string(),
  patientName: z.string(),
  patientPhone: z.nullable(z.string()),
  workplaceId: z.string(),
  localDate: z.string(),
  localStart: z.string(),
  durationMinutes: z.int(),
});

export type MoveProposal = z.infer<typeof moveProposalSchema>;

/** A cancel of one scheduled appointment: its day opens the appointment's screen. */
export const cancelProposalSchema = z.object({
  kind: z.literal('cancel'),
  appointmentId: z.string(),
  localDate: z.string(),
});

export type CancelProposal = z.infer<typeof cancelProposalSchema>;

export const assistantProposalSchema = z.discriminatedUnion('kind', [
  bookingProposalSchema,
  moveProposalSchema,
  cancelProposalSchema,
]);

export type AssistantProposal = z.infer<typeof assistantProposalSchema>;

/**
 * An appointment offered on an `appointmentId` question, as Fairy read it under the tenant: the
 * cards' data, never the model's words, and never part of the transcript (AD-027).
 */
export const appointmentChoiceSchema = z.object({
  id: z.string(),
  patientName: z.string(),
  localDate: z.string(),
  localStart: z.string(),
  workplaceId: z.string(),
});

export type AppointmentChoice = z.infer<typeof appointmentChoiceSchema>;

export const assistantOutcomeSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('proposal'), proposal: assistantProposalSchema }),
  z.object({
    type: z.literal('question'),
    field: z.enum(assistantFields),
    choices: z.array(z.string()),
    appointments: z.optional(z.array(appointmentChoiceSchema)),
  }),
  z.object({ type: z.literal('nothing') }),
]);

export type AssistantOutcome = z.infer<typeof assistantOutcomeSchema>;

/** The answer: the transcript to send next, and how this turn ended. */
export const assistantTurnResponseSchema = z.object({
  transcript: z.array(transcriptEntrySchema),
  outcome: assistantOutcomeSchema,
});

export type AssistantTurnResponse = z.infer<typeof assistantTurnResponseSchema>;
