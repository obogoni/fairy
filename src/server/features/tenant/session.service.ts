import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import type { Db } from '../../db/drizzle.js';
import { sessions } from '../../db/generated/schema.js';
import { TenantDb } from '../../db/tenant-db.js';
import { DRIZZLE } from '../../db/tokens.js';
import { SESSION_DAYS } from './cookies.js';

/** 32 random bytes, base64url: exactly 43 characters. */
const TOKEN_FORMAT = /^[A-Za-z0-9_-]{43}$/;

function hashOf(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const expiresInThirtyDays = sql`now() + make_interval(days => ${SESSION_DAYS})`;

/** Sessions (door 2): the cookie holds a random token, the database only its SHA-256. */
@Injectable()
export class SessionService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly tenantDb: TenantDb,
  ) {}

  /** A new session for the tenant; returns the token for the cookie. */
  async create(tenantId: string): Promise<string> {
    const token = randomBytes(32).toString('base64url');
    await this.tenantDb.withTenant(tenantId, async (tx) => {
      await tx.insert(sessions).values({
        id: uuidv7(),
        tenantId,
        tokenHash: hashOf(token),
        expiresAt: expiresInThirtyDays,
      });
    });
    return token;
  }

  /**
   * The tenant of a live session, renewed for another 30 days; undefined for a missing, malformed,
   * unknown or expired token. Finding the session is one of the three operations allowed before a
   * tenant is known (D2); the renewal runs as that tenant.
   */
  async resolve(token: unknown): Promise<string | undefined> {
    if (typeof token !== 'string' || !TOKEN_FORMAT.test(token)) {
      return undefined;
    }
    const tokenHash = hashOf(token);
    const found = await this.db.execute<{ tenant_id: string | null }>(
      sql`select session_tenant(${tokenHash}) as tenant_id`,
    );
    const tenantId = found.rows[0]?.tenant_id ?? undefined;
    if (tenantId === undefined) {
      return undefined;
    }
    await this.tenantDb.withTenant(tenantId, async (tx) => {
      await tx
        .update(sessions)
        .set({ expiresAt: expiresInThirtyDays })
        .where(eq(sessions.tokenHash, tokenHash));
    });
    return tenantId;
  }

  /** Ends every session of the tenant. Row-level security limits the delete to its rows. */
  async endAll(tenantId: string): Promise<void> {
    await this.tenantDb.withTenant(tenantId, async (tx) => {
      await tx.delete(sessions);
    });
  }
}
