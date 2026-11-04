import { NextRequest } from 'next/server';
import { users } from '@/lib/mongo';
import { body, json, error } from '@/lib/http';
import { goodPassword, goodUsername, newSalt, passwordDigest, setSession, sha256, validVerifier } from '@/lib/auth';
import { isEnvelope } from '@/lib/validation';
import { clearSetupAccess, hasSetupAccess } from '@/lib/setup-access';
import type { UserRecord } from '@/lib/types';
export const runtime = 'nodejs';
export async function GET(req: NextRequest) {
  return json({ authorized: hasSetupAccess(req) });
}
export async function POST(req: NextRequest) {
  try {
    const data = await body(req);
    if (!hasSetupAccess(req)) return json({ error: 'Autorize a criação da conta com o token temporário da Vercel.' }, 403);
    if (!goodUsername(data.username) || !goodPassword(data.loginPassword) || !isEnvelope(data.envelope) || !validVerifier(data.recoveryVerifier)) {
      return json({ error: 'Confira nome, senha e informações criptográficas.' }, 400);
    }
    const coll = await users();
    if (await coll.findOne({ _id: 'owner' }, { projection: { _id: 1 } })) return json({ error: 'Cofre já configurado.' }, 409);
    const salt = newSalt();
    const user: UserRecord = {
      _id: 'owner', username: data.username,
      passwordSalt: salt, passwordHash: await passwordDigest(data.loginPassword, salt),
      recoveryVerifierHash: sha256(data.recoveryVerifier), envelope: data.envelope,
      failedAttempts: 0, lockUntil: null, sessionVersion: 1, createdAt: new Date(),
    };
    try { await coll.insertOne(user); } catch (e) {
      if (typeof e === 'object' && e !== null && 'code' in e && e.code === 11000) return json({ error: 'Cofre já configurado.' }, 409);
      throw e;
    }
    const response = json({ username: user.username, envelope: user.envelope }, 201);
    setSession(response, user);
    clearSetupAccess(response);
    return response;
  } catch (e) { return error(e); }
}
