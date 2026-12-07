import { SignJWT, jwtVerify } from 'jose';
import type { UserRole } from '../src/db/schema';

export const SESSION_COOKIE_NAME = 'topolens_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  userId: number;
  email: string;
  name: string;
  role: UserRole;
}

declare global {
  var _topolensFallbackKey: Uint8Array | undefined;
}

async function getSigningKey(): Promise<Uint8Array> {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return new TextEncoder().encode(process.env.AUTH_SECRET);
  }

  // Deterministic runtime-derived key from server-only platform env vars so Edge middleware and Node API routes verify identically
  const seedMaterial = [
    process.env.SQL_PASSWORD || '',
    process.env.SQL_DB_NAME || '',
    process.env.SQL_HOST || '',
    process.env.GEMINI_API_KEY || '',
  ]
    .filter(Boolean)
    .join('|');

  if (seedMaterial) {
    const hashBuffer = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`topolens-session-v1:${seedMaterial}`)
    );
    return new Uint8Array(hashBuffer);
  }

  if (!globalThis._topolensFallbackKey) {
    globalThis._topolensFallbackKey = crypto.getRandomValues(new Uint8Array(32));
  }
  return globalThis._topolensFallbackKey;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const key = await getSigningKey();
  return new SignJWT({
    userId: payload.userId,
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(key);
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const key = await getSigningKey();
    const { payload } = await jwtVerify(token, key, {
      algorithms: ['HS256'],
    });
    if (
      typeof payload.userId !== 'number' ||
      typeof payload.email !== 'string' ||
      typeof payload.name !== 'string' ||
      (payload.role !== 'admin' && payload.role !== 'engineer' && payload.role !== 'viewer')
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export function buildSessionCookieHeader(token: string, isHttps: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${token}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

export function buildClearSessionCookieHeader(isHttps: boolean): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

export function isRequestHttps(headers: Headers, url: string): boolean {
  const forwardedProto = headers.get('x-forwarded-proto');
  if (forwardedProto) {
    return forwardedProto.split(',')[0].trim() === 'https';
  }
  return url.startsWith('https://');
}
