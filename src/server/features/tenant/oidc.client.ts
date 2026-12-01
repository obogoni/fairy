import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as oidc from 'openid-client';
import { z } from 'zod';
import type { AppConfig } from '../../config/config.js';
import type { GoogleIdentity } from './authority.js';

/** What the callback needs back from the start of sign-in. Lives only in the sign-in cookie. */
export interface SignInChecks {
  state: string;
  nonce: string;
  verifier: string;
  returnTo: string;
}

const idTokenClaims = z.object({
  sub: z.string().min(1),
  email: z.string().min(3),
  email_verified: z.boolean().optional(),
  hd: z.string().optional(),
});

/**
 * Google sign-in through `openid-client` (door 4): discovery, PKCE, state and nonce, and the ID
 * token's signature, issuer, audience and expiry. Discovery runs on first use, not at startup, so
 * the app boots without reaching Google; a failed discovery is retried on the next sign-in.
 */
@Injectable()
export class OidcClient {
  private configuration: Promise<oidc.Configuration> | undefined;
  private readonly redirectUri: string;

  constructor(private readonly config: ConfigService<AppConfig, true>) {
    this.redirectUri = new URL('/auth/google/callback', config.get('PUBLIC_URL')).toString();
  }

  private discover(): Promise<oidc.Configuration> {
    this.configuration ??= this.load().catch((error: unknown) => {
      this.configuration = undefined;
      throw error;
    });
    return this.configuration;
  }

  private async load(): Promise<oidc.Configuration> {
    const issuer = new URL(this.config.get('GOOGLE_ISSUER', { infer: true }));
    const insecure = issuer.protocol === 'http:';
    if (insecure && this.config.get('APP_ENV', { infer: true }) === 'production') {
      throw new Error('GOOGLE_ISSUER must use https in production');
    }
    return oidc.discovery(
      issuer,
      this.config.get('GOOGLE_CLIENT_ID', { infer: true }),
      undefined,
      oidc.ClientSecretPost(this.config.get('GOOGLE_CLIENT_SECRET', { infer: true })),
      // Only the mock issuer of local and test runs over http; production refuses it above.
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- deprecated only as a warning sign
      insecure ? { execute: [oidc.allowInsecureRequests] } : undefined,
    );
  }

  /** The issuer URL to send the browser to, and the checks the callback must hold it to. */
  async start(returnTo: string): Promise<{ url: string; checks: SignInChecks }> {
    const configuration = await this.discover();
    const verifier = oidc.randomPKCECodeVerifier();
    const checks: SignInChecks = {
      state: oidc.randomState(),
      nonce: oidc.randomNonce(),
      verifier,
      returnTo,
    };
    const url = oidc.buildAuthorizationUrl(configuration, {
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid email',
      // Always ask which account: clinic computers are shared.
      prompt: 'select_account',
      state: checks.state,
      nonce: checks.nonce,
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      code_challenge_method: 'S256',
    });
    return { url: url.toString(), checks };
  }

  /** Exchanges the code and returns the identity. Throws on any failed check. */
  async finish(callbackQuery: string, checks: SignInChecks): Promise<GoogleIdentity> {
    const configuration = await this.discover();
    const currentUrl = new URL(this.redirectUri);
    currentUrl.search = callbackQuery;
    const tokens = await oidc.authorizationCodeGrant(configuration, currentUrl, {
      expectedState: checks.state,
      expectedNonce: checks.nonce,
      pkceCodeVerifier: checks.verifier,
      idTokenExpected: true,
    });
    const claims = idTokenClaims.parse(tokens.claims());
    return {
      sub: claims.sub,
      email: claims.email,
      emailVerified: claims.email_verified === true,
      hd: claims.hd,
    };
  }
}
