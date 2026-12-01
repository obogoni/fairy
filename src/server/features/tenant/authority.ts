/** The claims of Google's ID token that sign-in reads. Nothing else from Google is kept. */
export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean;
  /** The Workspace domain, present only for Workspace accounts. */
  hd?: string | undefined;
}

/**
 * Google is authoritative for an address only when it verified it and owns the domain: a Gmail
 * address, or a Workspace address whose `hd` is its own domain. Any other address can be claimed
 * by whoever registered it with Google, so an invitation is never matched against it.
 */
export function isAuthoritative(identity: Pick<GoogleIdentity, 'email' | 'emailVerified' | 'hd'>) {
  if (!identity.emailVerified) {
    return false;
  }
  const at = identity.email.lastIndexOf('@');
  if (at < 1) {
    return false;
  }
  const domain = identity.email.slice(at + 1).toLowerCase();
  if (domain === 'gmail.com') {
    return true;
  }
  return identity.hd !== undefined && identity.hd.toLowerCase() === domain;
}

/**
 * Where sign-in may return: a path inside Fairy, or `/`. Rejects anything a browser could read
 * as another origin: `//host`, `/\host`, absolute URLs and relative paths.
 */
export function safeReturnTo(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) {
    return '/';
  }
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/';
  }
  // Control characters (tabs, newlines) are dropped by browsers inside URLs, so `/\t/evil.com`
  // would become `//evil.com`.
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return '/';
    }
  }
  return value;
}
