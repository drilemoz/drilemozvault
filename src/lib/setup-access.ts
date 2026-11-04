import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';

// Permissão temporária de primeira instalação, obtida APENAS depois da
// verificação de acesso ao projeto pela API da Vercel. O cookie não contém
// token da Vercel, URI do Atlas, senhas nem token de ativação.
export const SETUP_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-dv_setup' : 'dv_setup';
export const SETUP_TTL_SECONDS = 48 * 60 * 60;

export function createSetupGrant(secret: string, projectId: string, now = Date.now()): string {
  if (secret.length < 32 || !/^prj_[\w-]{8,128}$/.test(projectId)) throw new Error('Instalação não autorizada.');
  const payload = Buffer.from(JSON.stringify({
    scope: 'first-account', projectId,
    exp: Math.floor(now / 1000) + SETUP_TTL_SECONDS,
    nonce: randomBytes(16).toString('hex'),
  })).toString('base64url');
  const mac = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${mac}`;
}

export function validSetupGrant(value: string | undefined, secret: string | undefined,
  projectId: string | undefined, now = Date.now()): boolean {
  if (!value || !secret || secret.length < 32 || !projectId || value.length > 1024) return false;
  const parts = value.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const signature = Buffer.from(parts[1], 'base64url');
  const expected = createHmac('sha256', secret).update(parts[0]).digest();
  if (signature.length !== expected.length || !timingSafeEqual(signature, expected)) return false;
  try {
    const data: unknown = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (!data || typeof data !== 'object') return false;
    const ticket = data as {scope?:unknown;projectId?:unknown;exp?:unknown;nonce?:unknown};
    return ticket.scope === 'first-account' && ticket.projectId === projectId &&
      typeof ticket.exp === 'number' && Number.isSafeInteger(ticket.exp) &&
      ticket.exp > Math.floor(now / 1000) && ticket.exp <= Math.floor(now / 1000) + SETUP_TTL_SECONDS &&
      typeof ticket.nonce === 'string' && /^[a-f0-9]{32}$/.test(ticket.nonce);
  } catch { return false; }
}

export function setSetupAccess(response: NextResponse, secret: string, projectId: string): void {
  response.cookies.set(SETUP_COOKIE, createSetupGrant(secret, projectId), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict',
    path: '/', maxAge: SETUP_TTL_SECONDS,
  });
}

export function hasSetupAccess(request: NextRequest): boolean {
  return validSetupGrant(request.cookies.get(SETUP_COOKIE)?.value,
    process.env.SESSION_SECRET, process.env.VERCEL_PROJECT_ID);
}

export function clearSetupAccess(response: NextResponse): void {
  response.cookies.set(SETUP_COOKIE, '', {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict',
    path: '/', maxAge: 0,
  });
}
