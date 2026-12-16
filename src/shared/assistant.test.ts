import * as z from 'zod/mini';
import { describe, expect, it } from 'vitest';
import { assistantTurnRequestSchema, SCREENSHOT_BYTES_MAX } from './assistant.js';

const accepts = (body: unknown) => z.safeParse(assistantTurnRequestSchema, body).success;

const question = (field: string, choices: string[]) => ({
  role: 'assistant',
  question: { field, choices },
});

describe('assistant turn request', () => {
  it('the turn request refuses bodies outside the contract and takes the limits', () => {
    const text = (n: number) => ({ role: 'dentist', text: 'a'.repeat(n) });
    const twelve = Array.from({ length: 12 }, () => text(10));

    expect(accepts({ transcript: twelve, message: { text: 'oi' } })).toBe(true);
    expect(accepts({ transcript: [], message: { text: 'b'.repeat(4_000) } })).toBe(true);
    expect(accepts({ transcript: [], message: { text: `  ${'b'.repeat(4_000)}  ` } })).toBe(true);
    expect(accepts({ transcript: [text(4_000)], message: { text: 'oi' } })).toBe(true);

    const refused: [string, unknown][] = [
      ['13 entries', { transcript: [...twelve, text(10)], message: { text: 'oi' } }],
      ['4,001 characters', { transcript: [], message: { text: 'b'.repeat(4_001) } }],
      ['4,001 in the transcript', { transcript: [text(4_001)], message: { text: 'oi' } }],
      ['only spaces', { transcript: [], message: { text: '   \n\t ' } }],
      ['empty text', { transcript: [], message: { text: '' } }],
      [
        'field outside the five',
        { transcript: [question('patientPhone', [])], message: { text: 'oi' } },
      ],
      [
        '7 choices',
        {
          transcript: [
            question('localStart', ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00']),
          ],
          message: { text: 'oi' },
        },
      ],
      ['unknown key', { transcript: [], message: { text: 'oi' }, tenantId: 'x' }],
      [
        'unknown key in an entry',
        { transcript: [{ ...text(3), extra: 1 }], message: { text: 'oi' } },
      ],
      ['no message', { transcript: [] }],
      ['no transcript', { message: { text: 'oi' } }],
      ['text and choice', { transcript: [], message: { text: 'oi', choice: '30' } }],
      [
        'an unknown role',
        { transcript: [{ role: 'system', text: 'oi' }], message: { text: 'oi' } },
      ],
      ['a number as text', { transcript: [], message: { text: 7 } }],
    ];
    for (const [name, body] of refused) {
      expect(accepts(body), name).toBe(false);
    }
  });

  it('a choice is accepted only as an answer to the question before it', () => {
    const asked = question('durationMinutes', ['30', '45']);

    expect(accepts({ transcript: [asked], message: { choice: '45' } })).toBe(true);
    expect(accepts({ transcript: [asked], message: { choice: '60' } })).toBe(false);
    expect(accepts({ transcript: [], message: { choice: '45' } })).toBe(false);
    expect(
      accepts({ transcript: [{ role: 'dentist', text: 'oi' }], message: { choice: '45' } }),
    ).toBe(false);
    // The question must be the last entry, not an earlier one.
    expect(
      accepts({
        transcript: [asked, { role: 'dentist', choice: '30' }],
        message: { choice: '45' },
      }),
    ).toBe(false);

    // In the transcript, each choice answers the question right before it.
    expect(
      accepts({
        transcript: [asked, { role: 'dentist', choice: '30' }],
        message: { text: 'às 15h' },
      }),
    ).toBe(true);
    expect(
      accepts({
        transcript: [asked, { role: 'dentist', choice: '90' }],
        message: { text: 'às 15h' },
      }),
    ).toBe(false);
    expect(
      accepts({ transcript: [{ role: 'dentist', choice: '30' }], message: { text: 'oi' } }),
    ).toBe(false);
  });

  /** A JPEG's first bytes, FF D8 FF E0 00 10, as base64; the rest stands for the image. */
  const jpeg = (bytes = 6) => {
    const groups = Math.ceil(bytes / 3);
    return `/9j/4AAQ${'AAAA'.repeat(Math.max(0, groups - 2))}`;
  };
  const image = (data = jpeg()) => ({ mediaType: 'image/jpeg', data });

  it('SHOT-17 takes a JPEG screenshot, with or without a note, as the message or in the transcript', () => {
    expect(accepts({ transcript: [], message: { image: image() } })).toBe(true);
    expect(
      accepts({ transcript: [], message: { image: image(), text: 'é para a filha dela' } }),
    ).toBe(true);
    expect(
      accepts({
        transcript: [{ role: 'dentist', image: image(), text: 'oi' }, question('patientName', [])],
        message: { text: 'Pedro Martins' },
      }),
    ).toBe(true);
    // Just under the bound: 1,999,998 bytes.
    expect(
      accepts({ transcript: [], message: { image: image(jpeg(SCREENSHOT_BYTES_MAX - 2)) } }),
    ).toBe(true);
  });

  it('SHOT-17 refuses an image that is not a JPEG, not base64, or 2 MB or more', () => {
    const png = 'iVBORw0KGgo=';
    const refused: [string, unknown][] = [
      ['a PNG media type', { mediaType: 'image/png', data: jpeg() }],
      ['PNG bytes', { mediaType: 'image/jpeg', data: png }],
      ['not base64', { mediaType: 'image/jpeg', data: '/9j/4AAQ!!!!' }],
      ['broken padding', { mediaType: 'image/jpeg', data: '/9j/4AA' }],
      ['2,000,000 bytes', { mediaType: 'image/jpeg', data: jpeg(SCREENSHOT_BYTES_MAX) }],
      ['a URL', { mediaType: 'image/jpeg', data: jpeg(), url: 'https://example.com/a.jpg' }],
      ['no data', { mediaType: 'image/jpeg' }],
    ];
    for (const [name, screenshot] of refused) {
      expect(accepts({ transcript: [], message: { image: screenshot } }), name).toBe(false);
    }
    expect(accepts({ transcript: [], message: { image: image(), text: '   ' } })).toBe(false);
    expect(accepts({ transcript: [], message: { image: image(), choice: '30' } })).toBe(false);
  });

  it('SHOT-16 refuses more than 2 screenshots in the transcript and message together', () => {
    const shot = { role: 'dentist', image: image() };
    const asked = question('patientName', []);

    expect(accepts({ transcript: [shot, asked], message: { image: image() } })).toBe(true);
    expect(accepts({ transcript: [shot, asked, shot, asked], message: { image: image() } })).toBe(
      false,
    );
    // Whatever the message is: three in the transcript and a typed answer.
    expect(
      accepts({ transcript: [shot, asked, shot, asked, shot, asked], message: { text: 'oi' } }),
    ).toBe(false);
  });
});
