import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Request } from 'express';

/** A request after SessionGuard: the tenant of its live session, when it has one. */
export interface SessionRequest extends Request {
  tenantId?: string;
}

export const SESSION_OPTIONAL = 'sessionOptional';

/** The route reads the session when there is one and still answers without it. */
export const SessionOptional = (): MethodDecorator & ClassDecorator =>
  SetMetadata(SESSION_OPTIONAL, true);

/** The signed-in tenant's id, set by SessionGuard. Only on routes that require a session. */
export const TenantId = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const tenantId = context.switchToHttp().getRequest<SessionRequest>().tenantId;
  if (tenantId === undefined) {
    throw new Error('@TenantId() used on a route without a session');
  }
  return tenantId;
});
