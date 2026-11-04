import { NextRequest } from 'next/server';
import { users } from '@/lib/mongo';
import { body, json, error } from '@/lib/http';
import { equal, goodPassword, newSalt, passwordDigest, sha256, validVerifier } from '@/lib/auth';
import { isEnvelope } from '@/lib/validation';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const data = await body(req);
    if (!validVerifier(data.recoveryVerifier) || !['prepare','commit'].includes(String(data.action))) {
      return json({ error: 'Dados de recuperação inválidos.' }, 400);
    }
    const coll = await users();
    const user = await coll.findOne({ _id: 'owner' });
    if (!user) return json({ error: 'Não foi possível recuperar a conta.' }, 403);
    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
      return json({ error: 'Operação temporariamente bloqueada.' }, 429);
    }
    if (!equal(sha256(data.recoveryVerifier), user.recoveryVerifierHash)) {
      const count = user.failedAttempts + 1;
      await coll.updateOne({ _id: 'owner' }, { $inc: { failedAttempts: 1 },
        $set: { lockUntil: count >= 5 ? new Date(Date.now() + 15 * 60_000) : null } });
      return json({ error: 'Não foi possível recuperar a conta.' }, 403);
    }
    // A consulta somente retorna o envelope após comprovar o código de recuperação.
    if (data.action === 'prepare') return json({ envelope: user.envelope });
    if (!goodPassword(data.newLoginPassword) || !isEnvelope(data.newEnvelope) ||
        JSON.stringify(data.newEnvelope.recovery) !== JSON.stringify(user.envelope.recovery) ||
        JSON.stringify(data.newEnvelope.password) === JSON.stringify(user.envelope.password)) {
      return json({ error: 'Dados de redefinição inválidos.' }, 400);
    }
    const salt = newSalt();
    // Hash de autenticação e envelope da mesma senha são gravados na mesma atualização.
    const update = await coll.updateOne({ _id: 'owner', sessionVersion: user.sessionVersion }, {
      $set: {
        passwordSalt: salt,
        passwordHash: await passwordDigest(data.newLoginPassword, salt),
        envelope: data.newEnvelope,
        failedAttempts: 0,
        lockUntil: null,
      },
      $inc: { sessionVersion: 1 },
    });
    if (update.modifiedCount !== 1) return json({ error: 'A conta mudou durante a operação. Tente novamente.' }, 409);
    return json({ ok: true });
  } catch (e) { return error(e); }
}
