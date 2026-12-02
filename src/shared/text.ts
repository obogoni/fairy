/**
 * The form a typed name is stored and compared in: Unicode NFC (an accent typed as one character
 * or as two compares equal), invisible format characters such as zero-width spaces removed,
 * trimmed, and inner whitespace collapsed to one space.
 */
export function normaliseTypedName(name: string): string {
  return name
    .normalize('NFC')
    .replace(/\p{Cf}/gu, '')
    .trim()
    .replace(/\s+/g, ' ');
}
