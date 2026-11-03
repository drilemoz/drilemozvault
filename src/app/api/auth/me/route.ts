import { getSession, userInfo } from '@/lib/auth';
import { json, noSession, error } from '@/lib/http';
export const runtime = 'nodejs';
export async function GET() {
  try { const user = await getSession(); return user ? json(userInfo(user)) : noSession(); }
  catch (e) { return error(e); }
}
