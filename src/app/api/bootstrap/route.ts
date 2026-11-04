import { randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { NextRequest } from 'next/server';
import { json, body } from '@/lib/http';
import { bootstrapMetadata, makeProductionEnv, validateAtlasInput } from '@/lib/bootstrap-config';
import { users } from '@/lib/mongo';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** This GET returns no credential, only feature availability. */
export async function GET() {
  return json({ ...bootstrapMetadata(), needsRedeploy: true });
}

/** Only the holder of a valid Vercel project token can install connection secrets.
 * A Vercel access token is used once and NEVER written to storage or logs.
 */
export async function POST(req: NextRequest) {
  try {
    if (!bootstrapMetadata().available) {
      return json({ error: 'Instalação online indisponível: habilite as variáveis de sistema da Vercel (VERCEL_PROJECT_ID) em Produção.' }, 503);
    }
    const data = await body(req);
    const action = data.action;
    const token = data.vercelToken;
    if ((action !== 'test' && action !== 'save') || typeof token !== 'string' ||
        !/^[\w.-]{20,512}$/.test(token) ||
        !validateAtlasInput(data.mongoUri, data.database)) {
      return json({ error: 'Confira os campos de conexão e autorização.' }, 400);
    }
    // Prove access to THIS deployed Vercel project. Never accept a project ID from the user.
    const projectId = process.env.VERCEL_PROJECT_ID!;
    const teamId = process.env.VERCEL_ORG_ID?.startsWith('team_') ? process.env.VERCEL_ORG_ID : undefined;
    const scope = teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json' };
    const ownerResponse = await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}${scope}`, {
      headers, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    if (!ownerResponse.ok) return json({ error: 'Token Vercel sem acesso ao projeto implantado.' }, 403);
    const project = await ownerResponse.json() as { id?: unknown };
    if (project.id !== projectId) return json({ error: 'O token não autoriza este projeto.' }, 403);
    // Once an owner exists, setup is permanently locked. Configuration recovery
    // belongs to the Vercel owner panel, not an anonymous public endpoint.
    try {
      const account = await (await users()).findOne({ _id: 'owner' }, { projection: { _id: 1 } });
      if (account) return json({ error: 'Instalação encerrada: o cofre já possui administrador.' }, 409);
    } catch {
      // Missing/invalid old connection: authorized Vercel owner can repair it.
      // Target Atlas is separately tested below; never assume old DB is empty.
    }
    // Avoid leaking URI, server names or driver stack traces to callers/logs.
    const client = new MongoClient(data.mongoUri as string, {
      maxPoolSize: 1, minPoolSize: 0, serverSelectionTimeoutMS: 6500,
      connectTimeoutMS: 6500, waitQueueTimeoutMS: 6500,
    });
    let connected = false;
    try {
      await client.connect();
      await client.db(data.database as string).command({ ping: 1 });
      const existing = await client.db(data.database as string).collection<{ _id: string }>('users').findOne({ _id: 'owner' }, { projection: { _id: 1 } });
      if (existing) return json({ error: 'O banco escolhido já contém um administrador. Não é permitido sobrescrevê-lo por este assistente.' }, 409);
      connected = true;
    } catch {
      connected = false;
    } finally { await client.close().catch(() => undefined); }
    if (action === 'test') {
      return connected
        ? json({ connected: true })
        : json({ connected: false, error: 'Não foi possível testar o Atlas. Confira usuário, senha, rede e cluster.' }, 422);
    }
    if (!connected) {
      return json({ error: 'Teste de conexão não aprovado. Corrija a conexão no Atlas antes de salvar.' }, 422);
    }
    const setupToken = randomBytes(32).toString('hex');
    const sessionSecret = process.env.SESSION_SECRET?.length && process.env.SESSION_SECRET.length >= 32
      ? undefined : randomBytes(32).toString('hex');
    const env = makeProductionEnv({
      uri: data.mongoUri as string,
      database: data.database as string,
      setupToken,
      sessionSecret,
    });
    const writeResponse = await fetch(`https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/env?upsert=true${teamId ? `&teamId=${encodeURIComponent(teamId)}` : ''}`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(env),
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(14000),
    });
    if (!writeResponse.ok) {
      return json({ error: 'A Vercel não confirmou todas as variáveis. Confira ENV no projeto antes de tentar novamente.' }, 502);
    }
    // One-time display, not persisted by us. The user must keep it until account creation.
    return json({ saved: true, setupToken, needsRedeploy: true, savedNames: env.map(v => v.key) });
  } catch {
    // Never print exceptions containing credentials, PAT, hostname or URI.
    return json({ error: 'Operação indisponível. Confira a autorização e a conexão.' }, 503);
  }
}
