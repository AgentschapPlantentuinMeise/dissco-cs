import type { Context, MiddlewareHandler } from 'hono';

import { appConfig } from '../config.js';
import { getSiteIdBySlug } from '../madoc-client/site.js';
import { getMadocSiteUserRole } from '../madoc-client/users.js';
import { madocPublicKey, verifyMadocToken } from './jwt-verify.js';

declare module 'hono' {
  interface ContextVariableMap {
    // Only set when the request's token has a valid Madoc signature (see verifiedJwt).
    madocJwtPayload: Record<string, unknown>;
  }
}

// The caller's raw Madoc JWT, for forwarding user-initiated calls to Madoc as that same user.
export function requestBearerToken(context: Context): string | undefined {
  const bearerHeader = context.req.header('Bearer') ?? context.req.header('BEARER');
  if (bearerHeader) {
    return bearerHeader.replace(/^Bearer\s+/i, '').trim();
  }

  const authorization = context.req.header('Authorization');
  if (!authorization) {
    return undefined;
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (match) {
    return match[1].trim();
  }

  return authorization.trim();
}

// Checks the token's signature once per request, before any route. The gateway checks it too, but
// not on its public paths (the allowlist in gateway/conf.d/services/dissco-cs-api.conf), and there
// a self-made token with the site.admin scope would otherwise pass requireSiteAdmin. An invalid or
// expired token counts as no token: a visitor then sees the public version, and a guard answers 401.
export const verifiedJwt: MiddlewareHandler = async (c, next) => {
  const token = requestBearerToken(c);
  if (token) {
    const payload = await verifyMadocToken(token, await madocPublicKey(appConfig.madocPublicKeyPath));
    if (payload) {
      c.set('madocJwtPayload', payload);
    }
  }
  await next();
};

// The payload of the request's token, only when verifiedJwt found its signature valid.
export function jwtPayloadFromRequest(context: Context): Record<string, unknown> | null {
  return context.get('madocJwtPayload') ?? null;
}

export type MadocUserIdentity = {
  userId: number;
  siteId: number;
  name: string;
  scope: string[];
};

export function requestMadocUserIdentity(context: Context): MadocUserIdentity | null {
  const payload = jwtPayloadFromRequest(context);
  if (!payload || payload.service === true) {
    return null;
  }

  const sub = payload.sub;
  const iss = payload.iss;
  const name = payload.name;

  if (typeof sub !== 'string' || typeof iss !== 'string' || typeof name !== 'string') {
    return null;
  }

  const userMatch = sub.match(/^urn:madoc:user:(\d+)$/);
  const siteMatch = iss.match(/^urn:madoc:site:(\d+)$/);

  if (!userMatch || !siteMatch) {
    return null;
  }

  const scope = typeof payload.scope === 'string' ? payload.scope.split(' ').filter(Boolean) : [];

  return {
    userId: Number(userMatch[1]),
    siteId: Number(siteMatch[1]),
    name,
    scope,
  };
}

/**
 * Returns the requesting user's identity if they are authenticated and a site admin,
 * or an unauthorized/forbidden Response to return directly from the route handler.
 */
export function requireSiteAdmin(context: Context): MadocUserIdentity | Response {
  const identity = requestMadocUserIdentity(context);
  if (!identity) {
    return context.json({ error: 'Unauthorized' }, 401);
  }

  if (!identity.scope.includes('site.admin')) {
    return context.json({ error: 'Forbidden' }, 403);
  }

  return identity;
}

/**
 * Returns the requesting user's identity if they are authenticated (any role),
 * or an unauthorized Response to return directly from the route handler.
 */
export function requireUser(context: Context): MadocUserIdentity | Response {
  const identity = requestMadocUserIdentity(context);
  if (!identity) {
    return context.json({ error: 'Unauthorized' }, 401);
  }

  return identity;
}

/**
 * Returns the requesting user's identity if they are a site admin or have the site role
 * 'reviewer' (asked from Madoc), or an unauthorized/forbidden Response to return directly from
 * the route handler.
 */
export async function requireReviewerOrAdmin(context: Context): Promise<MadocUserIdentity | Response> {
  const identity = requireUser(context);
  if (identity instanceof Response || identity.scope.includes('site.admin')) {
    return identity;
  }

  const role = await getMadocSiteUserRole(identity.siteId, identity.userId);
  if (role !== 'reviewer') {
    return context.json({ error: 'Forbidden' }, 403);
  }

  return identity;
}

/**
 * Resolves the site id for requests that may come from logged-out visitors (no JWT).
 * Logged-in users resolve instantly from their JWT; anonymous visitors are resolved
 * via the `slug` query param against Madoc's public site-by-slug lookup.
 */
export async function resolveSiteId(context: Context): Promise<number | null> {
  const identity = requestMadocUserIdentity(context);
  if (identity) {
    return identity.siteId;
  }

  const slug = context.req.query('slug');
  if (!slug) {
    return null;
  }

  return getSiteIdBySlug(slug);
}

/**
 * resolveSiteId for a route that cannot work without a site: the site id, or a 400 Response to
 * return directly from the route handler.
 */
export async function requireSiteId(context: Context): Promise<number | Response> {
  const siteId = await resolveSiteId(context);
  if (siteId === null) {
    return context.json({ error: 'Could not resolve site' }, 400);
  }

  return siteId;
}
