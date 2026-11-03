import { NextRequest } from 'next/server';
import { body, json, error } from '@/lib/http';
import { clearSession } from '@/lib/auth';
export const runtime = 'nodejs';
export async function POST(req: NextRequest) {
  try {
    await body(req);
    const res = json({ ok: true });
    clearSession(res);
    return res;
  } catch (e) { return error(e); }
}
