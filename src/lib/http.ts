import { NextRequest, NextResponse } from 'next/server';
import { sameOrigin } from './auth';
export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store, private' } });
}
export async function body(req: NextRequest, maxBytes = 32_768) {
  if (!sameOrigin(req)) throw new Error('Origem não autorizada.');
  const size = Number(req.headers.get('content-length') || '0');
  if (size > maxBytes) throw new Error('Payload muito grande.');
  const text = await req.text();
  if (Buffer.byteLength(text,'utf8') > maxBytes) throw new Error('Payload muito grande.');
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('JSON inválido.');
  return value as Record<string, unknown>;
}
export function error(err: unknown) {
  // Evita vazar URI do MongoDB, detalhes do ambiente ou credenciais.
  if (err instanceof SyntaxError) return json({ error: 'JSON inválido.' }, 400);
  if (err instanceof Error && /^(Origem não autorizada|Payload muito grande|JSON inválido)\./.test(err.message)) return json({error:err.message},400);
  return json({ error: 'Operação indisponível. Verifique a configuração ou tente novamente.' }, 503);
}
export function noSession() { return json({ error: 'Sessão expirada ou não autorizada.' }, 401); }
