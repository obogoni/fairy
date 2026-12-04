import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Db, Tx } from './drizzle.js';
import { DRIZZLE } from './tokens.js';

/**
 * Writes of one tenant that must see each other take turns on its row: a booking, a change and an
 * archive all hold it, so an overlap check or an archive's count sees every write before it.
 * `no key update` conflicts with itself but not with inserts that reference the tenant, such as a
 * sign-in's session.
 */
export async function lockTenant(tx: Tx): Promise<void> {
  await tx.execute(sql`select 1 from tenants where id = app_tenant_id() for no key update`);
}

/**
 * The only way to query tenant data (ADR 0004). The tenant is set with `set_config(..., true)`,
 * local to the transaction, so it ends with it and never leaks through the pool (D2).
 */
@Injectable()
export class TenantDb {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  withTenant<T>(tenantId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.tenant_id', ${tenantId}, true)`);
      return fn(tx);
    });
  }
}
