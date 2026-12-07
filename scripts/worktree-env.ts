// The settings a worktree gets so it runs beside the main checkout and the other worktrees
// (docs/conventions/worktrees.md). Pure: `scripts/worktree.mts` does the I/O.
import { parseEnv } from 'node:util';

export const MAX_SLOT = 9;
const MAX_SLUG = 40;

export interface WorktreeNames {
  slug: string;
  /** The sibling folder of the main checkout. */
  directory: string;
  database: string;
  e2eDatabase: string;
}

/** Lowercase letters, digits and single hyphens, so it is safe in a path and, with `_`, in SQL. */
export function worktreeNames(branch: string): WorktreeNames {
  const slug = branch
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug === '') {
    throw new Error(`"${branch}" has no letter or digit to name the worktree after`);
  }
  if (slug.length > MAX_SLUG) {
    throw new Error(`"${slug}" is over ${String(MAX_SLUG)} characters; use a shorter branch name`);
  }
  const underscored = slug.replaceAll('-', '_');
  return {
    slug,
    directory: `fairy-${slug}`,
    database: `fairy_wt_${underscored}`,
    e2eDatabase: `fairy_e2e_wt_${underscored}`,
  };
}

/** The lowest slot from 1 to 9 that no other worktree holds. Slot 0 is the main checkout. */
export function pickSlot(used: readonly number[]): number {
  for (let slot = 1; slot <= MAX_SLOT; slot += 1) {
    if (!used.includes(slot)) {
      return slot;
    }
  }
  throw new Error(`no free slot: all ${String(MAX_SLOT)} are in use; remove a worktree first`);
}

export function slotPorts(slot: number): { port: number; vitePort: number; e2ePort: number } {
  return { port: 3000 + slot, vitePort: 5173 + slot, e2ePort: 3100 + slot };
}

const DATABASE_KEYS = ['DATABASE_URL', 'DATABASE_OWNER_URL', 'DATABASE_ADMIN_URL'];

/** The same URL, naming another database. */
export function withDatabase(url: string, database: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}

/**
 * The main checkout's `.env`, rewritten for a worktree: its own ports, databases and end-to-end
 * settings, and the shared compose project. Every other line is kept as it is.
 */
export function worktreeEnv(source: string, options: { slot: number; slug: string }): string {
  const names = worktreeNames(options.slug);
  const { port, vitePort, e2ePort } = slotPorts(options.slot);
  const set: Record<string, string> = {
    PORT: String(port),
    VITE_PORT: String(vitePort),
    PUBLIC_URL: `http://localhost:${String(vitePort)}`,
    E2E_PORT: String(e2ePort),
    E2E_DATABASE: names.e2eDatabase,
    // One Postgres and one mock issuer for every checkout, whichever folder runs compose.
    COMPOSE_PROJECT_NAME: 'fairy',
    WORKTREE_SLOT: String(options.slot),
  };
  const parsed = parseEnv(source);
  for (const key of DATABASE_KEYS) {
    const url = parsed[key];
    if (url !== undefined) {
      set[key] = withDatabase(url, names.database);
    }
  }

  const written = new Set<string>();
  const lines = source.split('\n').flatMap((line) => {
    const key = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line)?.[1];
    if (key === undefined || !(key in set)) {
      return [line];
    }
    if (written.has(key)) {
      return [];
    }
    written.add(key);
    return [`${key}=${set[key] ?? ''}`];
  });
  while (lines.length > 0 && lines.at(-1) === '') {
    lines.pop();
  }
  const added = Object.keys(set).filter((key) => !written.has(key));
  const tail =
    added.length > 0
      ? [
          '',
          '# This worktree (pnpm worktree add).',
          ...added.map((key) => `${key}=${set[key] ?? ''}`),
        ]
      : [];
  return `${[...lines, ...tail].join('\n')}\n`;
}

/** The first value that is set and not empty: an empty `E2E_PORT=` counts as unset. */
function firstSet(...values: (string | undefined)[]): string | undefined {
  return values.find((value) => value !== undefined && value !== '');
}

/** Where the end-to-end run listens and which database it recreates: shell, then `.env`, then the defaults. */
export function e2eSettings(
  env: Record<string, string | undefined>,
  dotenv: string | undefined,
): { port: number; database: string } {
  const file = dotenv === undefined ? {} : parseEnv(dotenv);
  return {
    port: Number(firstSet(env.E2E_PORT, file.E2E_PORT) ?? '3100'),
    database: firstSet(env.E2E_DATABASE, file.E2E_DATABASE) ?? 'fairy_e2e',
  };
}

/** The ports `pnpm dev` uses, read the same way: shell, then `.env`, then 3000 and 5173. */
export function devPorts(
  env: Record<string, string | undefined>,
  dotenv: Record<string, string | undefined>,
): { port: number; vitePort: number } {
  return {
    port: Number(firstSet(env.PORT, dotenv.PORT) ?? '3000'),
    vitePort: Number(firstSet(env.VITE_PORT, dotenv.VITE_PORT) ?? '5173'),
  };
}
