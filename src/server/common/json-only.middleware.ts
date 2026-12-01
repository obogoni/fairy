import type { NextFunction, Request, Response } from 'express';
import type { Problem } from '../../shared/problem.js';

const READS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Mutations with a body accept only `application/json` (framework.md). A cross-site form can't
 * send it, and the domain is shared with other sites that browsers treat as the same site, so
 * this is the guard SameSite=Lax can't be (ADR 0013).
 */
export function jsonOnly(req: Request, res: Response, next: NextFunction): void {
  const hasBody =
    req.headers['transfer-encoding'] !== undefined ||
    Number(req.headers['content-length'] ?? 0) > 0;
  if (READS.has(req.method) || !hasBody || req.is('application/json') === 'application/json') {
    next();
    return;
  }
  const problem: Problem = {
    type: 'bad_request',
    title: 'Only application/json is accepted',
    status: 400,
  };
  res
    .status(400)
    .type('application/problem+json')
    .setHeader('Cache-Control', 'no-store')
    .send(JSON.stringify(problem));
}
