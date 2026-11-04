import { createHmac, createHash, randomBytes, scrypt as rawScrypt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { users } from './mongo';
import type { UserRecord } from './types';
import type { NextRequest, NextResponse } from 'next/server';
const COOKIE = process.env.NODE_ENV === 'production' ? '__Host-dv_session' : 'dv_session';
const TTL = 60 * 60 * 8;
function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw new Error('SESSION_SECRET ausente ou muito curta.');
  return value;
}
export async function passwordDigest(value: string, salt: string): Promise<string> {
  // A tipagem de promisify(scrypt) não mantém de forma confiável a sobrecarga
  // de opções em @types/node. O callback preserva N/r/p/maxmem explicitamente.
  const buffer = await new Promise<Buffer>((resolve, reject) => {
    rawScrypt(value, Buffer.from(salt, 'hex'), 32,
      { N: 1 << 15, r: 8, p: 3, maxmem: 256 * 1024 * 1024 },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      });
  });
  return buffer.toString('hex');
}
export function newSalt() { return randomBytes(16).toString('hex'); }
export function sha256(value: string) { return createHash('sha256').update(value, 'utf8').digest('hex'); }
export function equal(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function token(payload: string) {
  const signature = createHmac('sha256', secret()).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}
export function setSession(response: NextResponse, user: UserRecord) {
  const payload = Buffer.from(JSON.stringify({ sub: user._id, ver: user.sessionVersion,
    exp: Math.floor(Date.now() / 1000) + TTL, rand: randomBytes(12).toString('hex') })).toString('base64url');
  response.cookies.set(COOKIE, token(payload), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict', path: '/', maxAge: TTL,
  });
}
export function clearSession(response: NextResponse) {
  response.cookies.set(COOKIE, '', {
    httpOnly: true, secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict', path: '/', maxAge: 0,
  });
}
export async function getSession() {
  const cookie = (await cookies()).get(COOKIE)?.value;
  if (!cookie) return null;
  const [payload, sig, extra] = cookie.split('.');
  if (!payload || !sig || extra || !equal(createHmac('sha256', secret()).update(payload).digest('base64url'), sig)) return null;
  try {
    const body = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { sub: string; ver: number; exp: number };
    if (body.sub !== 'owner' || typeof body.exp !== 'number' || Date.now() / 1000 > body.exp) return null;
    const user = await (await users()).findOne({ _id: 'owner' });
    return user && user.sessionVersion === body.ver ? user : null;
  } catch { return null; }
}
export function goodPassword(s: unknown): s is string { return typeof s === 'string' && s.length >= 10 && s.length <= 256; }
export function goodUsername(s: unknown): s is string { return typeof s === 'string' && /^[a-z][a-z0-9_-]{2,31}$/.test(s); }
export function validVerifier(s: unknown): s is string { return typeof s === 'string' && /^[a-f0-9]{64}$/.test(s); }
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  const site = req.nextUrl.origin;
  return !!origin && origin === site && req.headers.get('content-type')?.startsWith('application/json') === true;
}
export function userInfo(user: UserRecord) { return { username: user.username, envelope: user.envelope }; }
