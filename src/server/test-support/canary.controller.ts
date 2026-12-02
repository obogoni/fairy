import { Body, Controller, Headers, Inject, Post } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { Public } from '../common/public.decorator.js';
import { greetings } from '../db/generated/schema.js';
import { TenantDb } from '../db/tenant-db.js';

/**
 * Test-only routes that carry patient-like data through success, validation and database-error
 * paths. Registered only by tests (never by AppModule), so it never ships.
 */
export const patientSchema = z.object({
  name: z.string().min(1).max(100),
  phone: z.string().min(1),
  email: z.email(),
});

@Public()
@Controller('test')
export class CanaryController {
  constructor(@Inject(TenantDb) private readonly tenantDb: TenantDb) {}

  @Post('patients')
  accept(@Body(new ZodValidationPipe(patientSchema)) body: z.infer<typeof patientSchema>) {
    return { accepted: body.name.length > 0 };
  }

  /** Unique violation: the same primary key twice, with patient data in the row. */
  @Post('duplicate')
  async duplicate(@Body() body: { name: string }, @Headers('x-test-tenant') tenant: string) {
    const id = uuidv7();
    await this.tenantDb.withTenant(tenant, async (tx) => {
      await tx.insert(greetings).values({ id, tenantId: tenant, message: body.name });
      await tx.insert(greetings).values({ id, tenantId: tenant, message: body.name });
    });
  }

  /** Check violation: a message over 200 characters, carrying patient data. */
  @Post('too-long')
  async tooLong(@Body() body: { name: string }, @Headers('x-test-tenant') tenant: string) {
    await this.tenantDb.withTenant(tenant, async (tx) => {
      await tx
        .insert(greetings)
        .values({ id: uuidv7(), tenantId: tenant, message: body.name.repeat(50) });
    });
  }

  /**
   * Check violation on `appointments`: a phone the column refuses, beside a patient name. The API's
   * schema refuses it first, so only this route reaches the database's check with it.
   */
  @Post('appointment-check')
  async appointmentCheck(
    @Body() body: { name: string; phone: string },
    @Headers('x-test-tenant') tenant: string,
  ) {
    await this.tenantDb.withTenant(tenant, async (tx) => {
      const workplace = uuidv7();
      await tx.execute(
        sql`insert into workplaces (id, tenant_id, name) values (${workplace}, ${tenant}, ${uuidv7()})`,
      );
      await tx.execute(
        sql`insert into appointments (id, tenant_id, submission_id, workplace_id, patient_name,
              patient_phone, local_date, local_start, duration_minutes)
            values (${uuidv7()}, ${tenant}, ${uuidv7()}, ${workplace}, ${body.name}, ${body.phone},
              '2026-12-02', '14:00', 60)`,
      );
    });
  }

  /** An unexpected error whose message carries patient data. */
  @Post('boom')
  boom(@Body() body: { name: string }): never {
    throw new Error(`unexpected failure for ${body.name}`);
  }
}
