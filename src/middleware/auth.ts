import type { Context, Next } from "hono";

export type AuthMode = "api" | "admin" | "apiOrAdmin" | "none";

function extractBearer(header: string | undefined): string | null {
  if (!header?.startsWith("Bearer ")) {
    return null;
  }
  return header.slice("Bearer ".length).trim();
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

function matchesSecret(token: string, secret: string | undefined): boolean {
  return !!secret && timingSafeEqual(token, secret.trim());
}

export function isAuthDisabled(env: Env): boolean {
  const flag = env.DISABLE_AUTH?.trim().toLowerCase();
  return flag === "true" || flag === "1" || flag === "yes";
}

/** True when the request is served from localhost (wrangler dev). */
export function isLocalDevRequest(c: Context<{ Bindings: Env }>): boolean {
  try {
    const host = new URL(c.req.url).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
  } catch {
    return false;
  }
}

export function isAuthBypassed(
  c: Context<{ Bindings: Env }>
): boolean {
  return isAuthDisabled(c.env) || isLocalDevRequest(c);
}

export function isAuthorized(
  token: string,
  env: Env,
  mode: Exclude<AuthMode, "none">
): boolean {
  if (mode === "api") {
    return matchesSecret(token, env.API_SECRET);
  }
  if (mode === "admin") {
    return matchesSecret(token, env.ADMIN_API_SECRET);
  }
  return (
    matchesSecret(token, env.API_SECRET) ||
    matchesSecret(token, env.ADMIN_API_SECRET)
  );
}

export function requireAuth(mode: AuthMode) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    if (mode === "none" || isAuthBypassed(c)) {
      await next();
      return;
    }

    const token = extractBearer(c.req.header("Authorization"));
    if (!token) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    if (!isAuthorized(token, c.env, mode)) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    await next();
  };
}
