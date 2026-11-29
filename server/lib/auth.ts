import crypto from 'node:crypto';
import type { Context, MiddlewareHandler } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { config } from '../config.ts';

const COOKIE = 'osshub_admin';
const TTL_SECONDS = 60 * 60 * 12;

function secret(): string {
  if (config.isProd) return config.sessionSecret.length >= 32 ? config.sessionSecret : '';
  return config.sessionSecret || 'dev-only-insecure-session-secret';
}

export function adminConfigured(): boolean {
  return Boolean(config.adminPassword && secret());
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function checkPassword(candidate: string): boolean {
  return adminConfigured() && safeEqual(candidate, config.adminPassword);
}

export function issueSession(c: Context) {
  const exp = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  const payload = `admin.${exp}`;
  setCookie(c, COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'Strict',
    path: '/api/admin',
    maxAge: TTL_SECONDS,
  });
}

export function clearSession(c: Context) {
  deleteCookie(c, COOKIE, { path: '/api/admin' });
}

export function hasValidSession(c: Context): boolean {
  if (!adminConfigured()) return false;
  const raw = getCookie(c, COOKIE);
  if (!raw) return false;
  const i = raw.lastIndexOf('.');
  const payload = raw.slice(0, i);
  const sig = raw.slice(i + 1);
  if (!safeEqual(sig, sign(payload))) return false;
  const exp = Number(payload.split('.')[1]);
  return Number.isFinite(exp) && exp > Date.now() / 1000;
}

/**
 * Require a valid admin session. Mutations also require a custom header,
 * which (with SameSite=Strict cookies) blocks cross-site form posts.
 */
export const requireAdmin: MiddlewareHandler = async (c, next) => {
  if (!hasValidSession(c)) return c.json({ error: 'Sign in to continue' }, 401);
  if (c.req.method !== 'GET' && c.req.header('x-requested-with') !== 'oss-hub')
    return c.json({ error: 'Missing request header' }, 403);
  await next();
};
