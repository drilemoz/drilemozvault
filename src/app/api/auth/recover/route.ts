import { NextRequest } from 'next/server';
import { users } from '@/lib/mongo';
import { body, json, error } from '@/lib/http';
import { equal, goodPassword, newSalt, passwordDigest, sha256, validVerifier } from '@/lib/auth';
export const runtime = 'nodejs';
export async function POST(req: NextRequest) {
  try {
    const data = await body(req);
    if (!validVerifier(data.recoveryVerifier) || !goodPassword(data.newLoginPassword)) return json({ error: 'Dados de recuperação inválidos.' }, 400);
    const coll = await users();
    const user = await coll.findOne({ _id: 'owner' });
    if (!user) return json({ error: 'Não foi possível recuperar a conta.' }, 403);
    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) return json({ error: 'Operação temporariamente bloqueada.' }, 429);
    if (!equal(sha256(data.recoveryVerifier), user.recoveryVerifierHash)) {
      const count = user.failedAttempts + 1;
      await coll.updateOne({ _id: 'owner' }, { $inc: { failedAttempts: 1 },
        $set: { lockUntil: count >= 5 ? new Date(Date.now() + 15 * 60_000) : null } });
      return json({ error: 'Não foi possível recuperar a conta.' }, 403);
    }
    const salt = newSalt();
    await coll.updateOne({ _id: 'owner' }, { $set: {
      passwordSalt: salt, passwordHash: await passwordDigest(data.newLoginPassword, salt),
      failedAttempts: 0, lockUntil: null,
    }, $inc: { sessionVersion: 1 } });
    return json({ ok: true });
  } catch (e) { return error(e); }
}
