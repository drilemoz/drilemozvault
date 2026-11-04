import { NextRequest } from 'next/server';
import { database, users } from '@/lib/mongo';
import { body, json, error } from '@/lib/http';
import { goodPassword, goodUsername, newSalt, passwordDigest, setSession, sha256, validVerifier } from '@/lib/auth';
import { isEnvelope } from '@/lib/validation';
import type { UserRecord } from '@/lib/types';
import { prepareVaultSchema } from '@/lib/bootstrap-schema';
import { validateInstanceBrand, DEFAULT_VAULT_NAME, DEFAULT_VAULT_DESCRIPTION } from '@/lib/instance-brand';
export const runtime = 'nodejs';
export async function POST(req: NextRequest) {
  try {
    const data = await body(req);
    // A aplicação precisa estar pronta para emitir uma sessão ANTES de persistir o usuário.
    if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
      return json({error:'Configure SESSION_SECRET (mínimo de 32 caracteres) antes de instalar.'},503);
    }
    if (!goodUsername(data.username) || !goodPassword(data.loginPassword) || !isEnvelope(data.envelope) || !validVerifier(data.recoveryVerifier)) {
      return json({ error: 'Confira nome, senha e informações criptográficas.' }, 400);
    }
    const brand = validateInstanceBrand({vaultName:data.vaultName ?? DEFAULT_VAULT_NAME, vaultDescription:data.vaultDescription ?? DEFAULT_VAULT_DESCRIPTION});
    const coll = await users();
    if (await coll.findOne({ _id: 'owner' }, { projection: { _id: 1 } })) return json({ error: 'Cofre já configurado.' }, 409);
    try { await prepareVaultSchema(await database()); } catch {
      return json({error:'Não foi possível preparar as coleções. Use um banco vazio e confirme as permissões readWrite.'},409);
    }
    const salt = newSalt();
    const user: UserRecord = {
      _id: 'owner', username: data.username, vaultName: brand.vaultName, vaultDescription: brand.vaultDescription, accentColor: brand.accentColor,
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
    return response;
  } catch (e) { return error(e); }
}
