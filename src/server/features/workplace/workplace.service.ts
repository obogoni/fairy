import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { PinoLogger } from 'nestjs-pino';
import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';
import type { ArchiveUnconfirmedProblem, Workplace } from '../../../shared/workplace.js';
import { type Clock, CLOCK, tenantNow } from '../../common/clock.js';
import { serializeError } from '../../common/errors.js';
import { ProblemException } from '../../common/problem.exception.js';
import type { Tx } from '../../db/drizzle.js';
import { workplaces } from '../../db/generated/schema.js';
import { TenantDb } from '../../db/tenant-db.js';

/** The unique index on (tenant_id, lower(name)) among active places (door 3, AD-008). */
const NAME_INDEX = 'workplaces_tenant_name';

/**
 * The tenant's workplaces with their creation position, counted over every workplace so an
 * archived one keeps its colour and no colour moves; RLS limits it to the tenant. Active ones only,
 * unless `all`.
 */
async function listIn(tx: Tx, all = false): Promise<Workplace[]> {
  const result = await tx.execute<{
    id: string;
    name: string;
    position: string;
    archived_at: string | null;
  }>(
    sql`select id, name, position, archived_at from (
          select id, name, created_at,
            to_char(archived_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as archived_at,
            row_number() over (order by created_at, id) as position
          from workplaces
        ) every_place
        where ${all} or archived_at is null
        order by position`,
  );
  return result.rows.map((row) => ({
    id: row.id,
    name: row.name,
    position: Number(row.position),
    archivedAt: row.archived_at,
  }));
}

/** `409 archive_unconfirmed`: nothing was archived; the count of future appointments there. */
export class ArchiveUnconfirmedException extends ProblemException {
  constructor(readonly futureAppointments: number) {
    super(409, 'archive_unconfirmed', 'Archiving not confirmed');
  }

  override toProblem(): ArchiveUnconfirmedProblem {
    return {
      type: 'archive_unconfirmed',
      title: this.title,
      status: this.status,
      futureAppointments: this.futureAppointments,
    };
  }
}

@Injectable()
export class WorkplaceService {
  constructor(
    private readonly tenantDb: TenantDb,
    private readonly logger: PinoLogger,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {
    this.logger.setContext(WorkplaceService.name);
  }

  /** The active workplaces; every one, archived included, with `all`. */
  list(tenantId: string, all = false): Promise<Workplace[]> {
    return this.tenantDb.withTenant(tenantId, (tx) => listIn(tx, all));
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

  /**
   * Archives a workplace once confirmed; unconfirmed, it answers how many future appointments
   * (scheduled, starting after now in the tenant's zone) the place has. An archived place answers
   * as it is: `archived_at` is set once and never cleared (door 2).
   */
  archive(tenantId: string, id: string, confirmed: boolean): Promise<Workplace> {
    return this.tenantDb.withTenant(tenantId, async (tx) => {
      // Bookings take the same lock, so the count is the one the dentist confirms over.
      await tx.execute(sql`select 1 from tenants where id = app_tenant_id() for no key update`);
      const stored = z.uuid().safeParse(id).success
        ? (await listIn(tx, true)).find((workplace) => workplace.id === id)
        : undefined;
      if (stored === undefined) {
        throw new ProblemException(404, 'not_found', 'Workplace not found');
      }
      if (stored.archivedAt !== null) {
        return stored;
      }
      if (!confirmed) {
        const future = await tx.execute<{ count: string }>(
          sql`select count(*) as count from appointments
              where workplace_id = ${id} and status = 'scheduled'
                and local_date + local_start > ${tenantNow(this.clock)}`,
        );
        throw new ArchiveUnconfirmedException(Number(future.rows[0]?.count ?? 0));
      }
      await tx.execute(
        sql`update workplaces set archived_at = clock_timestamp()
            where id = ${id} and archived_at is null`,
      );
      const archived = (await listIn(tx, true)).find((workplace) => workplace.id === id);
      if (archived === undefined) {
        throw new Error('Archived workplace not found');
      }
      this.logger.info({ workplaceId: id }, 'workplace.archived');
      return archived;
    });
  }
}
