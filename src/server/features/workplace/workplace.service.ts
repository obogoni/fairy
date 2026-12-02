import { Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import type { Workplace } from '../../../shared/workplace.js';
import { serializeError } from '../../common/errors.js';
import { ProblemException } from '../../common/problem.exception.js';
import type { Tx } from '../../db/drizzle.js';
import { workplaces } from '../../db/generated/schema.js';
import { TenantDb } from '../../db/tenant-db.js';

/** The unique index on (tenant_id, lower(name)) (door 3, AD-008). */
const NAME_INDEX = 'workplaces_tenant_name';

/** Every workplace of the tenant with its creation position; RLS limits it to the tenant. */
async function listIn(tx: Tx): Promise<Workplace[]> {
  const result = await tx.execute<{ id: string; name: string; position: string }>(
    sql`select id, name, row_number() over (order by created_at, id) as position
        from workplaces order by created_at, id`,
  );
  return result.rows.map((row) => ({ id: row.id, name: row.name, position: Number(row.position) }));
}

@Injectable()
export class WorkplaceService {
  constructor(private readonly tenantDb: TenantDb) {}

  list(tenantId: string): Promise<Workplace[]> {
    return this.tenantDb.withTenant(tenantId, listIn);
  }

  /** Adds a workplace; `name` is already normalised by the shared schema. */
  async create(tenantId: string, name: string): Promise<Workplace> {
    const id = uuidv7();
    try {
      return await this.tenantDb.withTenant(tenantId, async (tx) => {
        // Adds of one tenant take turns, so creation order is commit order and positions hold.
        await tx.execute(sql`select 1 from tenants where id = app_tenant_id() for update`);
        await tx.insert(workplaces).values({ id, tenantId, name });
        const created = (await listIn(tx)).find((workplace) => workplace.id === id);
        if (created === undefined) {
          throw new Error('Inserted workplace not found');
        }
        return created;
      });
    } catch (error) {
      const { code, constraint } = serializeError(error);
      if (code === '23505' && constraint === NAME_INDEX) {
        throw new ProblemException(409, 'workplace_name_taken', 'Workplace name already in use');
      }
      throw error;
    }
  }
}
