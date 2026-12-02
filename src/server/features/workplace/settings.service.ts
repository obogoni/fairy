import { Injectable } from '@nestjs/common';
import {
  settingsSchema,
  type Settings,
  type UpdateSettingsRequest,
} from '../../../shared/settings.js';
import type { Tx } from '../../db/drizzle.js';
import { tenants } from '../../db/generated/schema.js';
import { TenantDb } from '../../db/tenant-db.js';

/** The tenant's own row; RLS limits `tenants` to it. */
async function readIn(tx: Tx): Promise<Settings> {
  const [row] = await tx
    .select({
      defaultDurationMinutes: tenants.defaultDurationMinutes,
      timeZone: tenants.timeZone,
    })
    .from(tenants);
  return settingsSchema.parse(row);
}

/** The dentist's default appointment length and time zone, kept on `tenants` (door 2). */
@Injectable()
export class SettingsService {
  constructor(private readonly tenantDb: TenantDb) {}

  get(tenantId: string): Promise<Settings> {
    return this.tenantDb.withTenant(tenantId, readIn);
  }

  update(tenantId: string, change: UpdateSettingsRequest): Promise<Settings> {
    return this.tenantDb.withTenant(tenantId, async (tx) => {
      await tx.update(tenants).set(change);
      return readIn(tx);
    });
  }
}
