import { NextRequest } from 'next/server';
import { users } from '@/lib/mongo';
import { body, json, error } from '@/lib/http';
import { equal, goodPassword, passwordDigest, setSession, userInfo } from '@/lib/auth';
export const runtime = 'nodejs';
export async function POST(req: NextRequest) {
  try {
    const data = await body(req);
    if (typeof data.username !== 'string' || !goodPassword(data.loginPassword)) return json({ error: 'Credenciais inválidas.' }, 401);
    const coll = await users();
    const user = await coll.findOne({ _id: 'owner' });
    if (!user || user.username !== data.username) return json({ error: 'Credenciais inválidas.' }, 401);
    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) return json({ error: 'Login temporariamente bloqueado. Tente mais tarde.' }, 429);
    const hashed = await passwordDigest(data.loginPassword, user.passwordSalt);
    if (!equal(hashed, user.passwordHash)) {
      const total = user.failedAttempts + 1;
      await coll.updateOne({ _id: 'owner' }, { $inc: { failedAttempts: 1 },
        $set: { lockUntil: total >= 5 ? new Date(Date.now() + 15 * 60_000) : null } });
      return json({ error: 'Credenciais inválidas.' }, 401);
    }
    await coll.updateOne({ _id: 'owner' }, { $set: { failedAttempts: 0, lockUntil: null } });
    const response = json(userInfo(user));
    setSession(response, user);
    return response;
  } catch (e) { return error(e); }
}
