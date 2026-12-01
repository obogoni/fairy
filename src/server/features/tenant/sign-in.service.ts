import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { PinoLogger } from 'nestjs-pino';
import { v7 as uuidv7 } from 'uuid';
import type { RefusalReason } from '../../../shared/session.js';
import type { Db } from '../../db/drizzle.js';
import { tenants } from '../../db/generated/schema.js';
import { TenantDb } from '../../db/tenant-db.js';
import { DRIZZLE } from '../../db/tokens.js';
import { type GoogleIdentity, isAuthoritative } from './authority.js';

export type SignInResult =
  { outcome: 'signed_in'; tenantId: string } | { outcome: RefusalReason; tenantId?: undefined };

/**
 * Decides who a Google identity is (the Tenant plan's flow): a known subject is its tenant;
 * otherwise an authoritative address with a pending invitation becomes a new tenant; anything
 * else is refused and nothing is created.
 */
@Injectable()
export class SignInService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly tenantDb: TenantDb,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(SignInService.name);
  }

  async signIn(identity: GoogleIdentity): Promise<SignInResult> {
    const result = await this.decide(identity);
    if (result.outcome === 'signed_in') {
      // The current Google address, for contact only (AD-001). Never logged.
      await this.tenantDb.withTenant(result.tenantId, async (tx) => {
        await tx.update(tenants).set({ email: identity.email });
      });
      this.logger.info({ outcome: result.outcome, tenantId: result.tenantId }, 'auth.signin');
    } else {
      this.logger.info({ outcome: result.outcome }, 'auth.signin');
    }
    return result;
  }

  private async decide(identity: GoogleIdentity): Promise<SignInResult> {
    const known = await this.db.execute<{ tenant_id: string | null }>(
      sql`select tenant_for_subject(${identity.sub}) as tenant_id`,
    );
    const knownTenant = known.rows[0]?.tenant_id;
    if (knownTenant) {
      return { outcome: 'signed_in', tenantId: knownTenant };
    }
    if (!isAuthoritative(identity)) {
      return { outcome: 'unverified_address' };
    }
    const accepted = await this.db.execute<{ tenant_id: string | null; refusal: string | null }>(
      sql`select tenant_id, refusal from accept_invitation(${identity.email}, ${identity.sub}, ${uuidv7()})`,
    );
    const row = accepted.rows[0];
    if (row?.tenant_id) {
      return { outcome: 'signed_in', tenantId: row.tenant_id };
    }
    return { outcome: row?.refusal === 'invitation_taken' ? 'invitation_taken' : 'not_invited' };
  }
}
