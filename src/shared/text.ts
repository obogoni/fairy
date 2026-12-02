/**
 * The form a typed name is stored and compared in: Unicode NFC (an accent typed as one character
 * or as two compares equal), invisible format characters such as zero-width spaces and control
 * characters such as NUL removed (Postgres refuses NUL in text), trimmed, and inner whitespace
 * collapsed to one space. Tabs and line breaks count as whitespace.
 */
export function normaliseTypedName(name: string): string {
  return name
    .normalize('NFC')
    .replace(/\p{Cf}/gu, '')
    .replace(/(?![\t\n\v\f\r])\p{Cc}/gu, '')
    .trim()
    .replace(/\s+/g, ' ');
}
