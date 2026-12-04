import { type DynamicModule, Global, Module } from '@nestjs/common';
import { sql, type SQL } from 'drizzle-orm';

/** Where the server reads "now": the system clock in the app, a set instant in tests. */
export interface Clock {
  now(): Date;
}

export const CLOCK = Symbol('CLOCK');

export const systemClock: Clock = { now: () => new Date() };

/** Provides the clock to every slice. */
@Global()
@Module({})
export class ClockModule {
  static register(clock: Clock = systemClock): DynamicModule {
    return {
      module: ClockModule,
      providers: [{ provide: CLOCK, useValue: clock }],
      exports: [CLOCK],
    };
  }
}

/**
 * The clock's instant as a date and time in the tenant's zone, comparable with an appointment's
 * `local_date + local_start` (D5). Reads the zone from the tenant's own row, so it runs inside
 * `TenantDb.withTenant`.
 */
export function tenantNow(clock: Clock): SQL {
  return sql`(select ${clock.now().toISOString()}::timestamptz at time zone time_zone
              from tenants where id = app_tenant_id())`;
}
