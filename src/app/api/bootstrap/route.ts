import { randomBytes } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { NextRequest } from 'next/server';
import { json, body } from '@/lib/http';
import { bootstrapMetadata, makeProductionEnv, validateAtlasInput } from '@/lib/bootstrap-config';
import { authorizedDatabases, inspectVaultSchema, prepareVaultSchema, VAULT_COLLECTIONS } from '@/lib/bootstrap-schema';
import { users } from '@/lib/mongo';
import { setSetupAccess } from '@/lib/setup-access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return json({ ...bootstrapMetadata(), needsRedeploy: true });
}

type BootstrapAction = 'test' | 'inspect' | 'prepare' | 'save' | 'redeploy' | 'authorize';
type VercelProject = { id?: unknown; name?: unknown };

function vercelScope(): {projectId: string; teamId?: string; scope: string} {
  const projectId = process.env.VERCEL_PROJECT_ID!;
  const teamId = process.env.VERCEL_ORG_ID?.startsWith('team_') ? process.env.VERCEL_ORG_ID : undefined;
  return {projectId, teamId, scope: teamId ? `?teamId=${encodeURIComponent(teamId)}` : ''};
}

async function verifyProjectAccess(token: string, projectId: string, scope: string): Promise<VercelProject | null> {
  const response = await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}${scope}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return null;
  const project = await response.json() as VercelProject;
  return project.id === projectId ? project : null;
}

async function alreadyHasOwner(): Promise<boolean> {
  try {
    const owner = await (await users()).findOne({ _id: 'owner' }, { projection: { _id: 1 } });
    return !!owner;
  } catch {
    // Current deployment may not have MongoDB credentials yet. The TARGET DB is
    // checked separately and an occupied vault DB is always rejected.
    return false;
  }
}

/** Site-authorized setup for exactly the deployed project. Never accepts an arbitrary project ID. */
export async function POST(req: NextRequest) {
  try {
    if (!bootstrapMetadata().available) {
      return json({ error: 'Instalação online indisponível. Ative VERCEL_PROJECT_ID nas variáveis de sistema da Vercel e publique novamente.' }, 503);
    }
    const data = await body(req); // Same-Origin and JSON only.
    const action = data.action as BootstrapAction;
    const token = data.vercelToken;
    if (!['test', 'inspect', 'prepare', 'save', 'redeploy', 'authorize'].includes(action) ||
        typeof token !== 'string' || !/^[\w.-]{20,512}$/.test(token)) {
      return json({ error: 'Confira o token da Vercel e a operação solicitada.' }, 400);
    }
    const {projectId, teamId, scope} = vercelScope();
    const project = await verifyProjectAccess(token, projectId, scope);
    if (!project) return json({ error: 'Token sem acesso ao projeto Vercel implantado.' }, 403);
    if (await alreadyHasOwner()) return json({ error: 'Instalação encerrada: o cofre já possui administrador.' }, 409);

    // Para quem já concluiu a ligação com o Atlas (inclusive versões anteriores),
    // basta confirmar o MESMO token temporário da Vercel. Não existe um segundo
    // token de ativação digitado pelo usuário.
    if (action === 'authorize') {
      let signingSecret = process.env.SESSION_SECRET;
      let needsRedeploy = false;
      if (!signingSecret || signingSecret.length < 32) {
        signingSecret = randomBytes(32).toString('hex');
        const envResponse = await fetch(`https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/env?upsert=true${teamId ? `&teamId=${encodeURIComponent(teamId)}` : ''}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify([{key:'SESSION_SECRET',value:signingSecret,type:'sensitive',target:['production']}]),
          cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
        });
        if (!envResponse.ok) return json({error:'Não foi possível configurar a sessão na Vercel.'}, 502);
        needsRedeploy = true;
      }
      const result = json({ authorized: !needsRedeploy, needsRedeploy });
      setSetupAccess(result, signingSecret, projectId);
      return result;
    }

    // Optional attempt to trigger a NEW Production build. A response means
    // "requested", never "READY"; manual redeploy is always available.
    if (action === 'redeploy') {
      const projectName = project.name;
      if (typeof projectName !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,99}$/.test(projectName)) {
        return json({ error: 'Nome do projeto não disponível para publicação automática. Use Deployments na Vercel.' }, 422);
      }
      const params = new URLSearchParams({projectId, target: 'production', limit: '15'});
      if (teamId) params.set('teamId', teamId);
      const deploymentsResponse = await fetch(`https://api.vercel.com/v6/deployments?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
      });
      if (!deploymentsResponse.ok) return json({ error: 'Não foi possível consultar os deploys. Abra Deployments na Vercel.' }, 502);
      const listing = await deploymentsResponse.json() as {deployments?: Array<{uid?: string; id?: string; projectId?: string; target?: string; state?: string; readyState?: string}>};
      const previous = listing.deployments?.find(d => d.projectId === projectId && d.target === 'production' &&
        (d.state === 'READY' || d.readyState === 'READY') && /^dpl_[\w-]{8,}$/.test(d.uid ?? d.id ?? ''));
      const deploymentId = previous?.uid ?? previous?.id;
      if (!deploymentId) return json({ error: 'Nenhum deploy de Produção pronto para republicar. Use Deployments na Vercel.' }, 422);
      const request = await fetch(`https://api.vercel.com/v13/deployments?forceNew=1${teamId ? `&teamId=${encodeURIComponent(teamId)}` : ''}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ deploymentId, name: projectName, target: 'production', withLatestCommit: true }),
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
      });
      if (!request.ok) return json({ error: 'A Vercel não aceitou a nova implantação. Faça um Redeploy de Produção no painel.' }, 502);
      const result = await request.json() as {id?: unknown; readyState?: unknown};
      return json({ requested: true, deploymentId: typeof result.id === 'string' ? result.id : null,
        state: typeof result.readyState === 'string' ? result.readyState : 'QUEUED',
        message: 'Deploy solicitado, ainda não confirmado como READY.' });
    }

    if (!validateAtlasInput(data.mongoUri, data.database)) {
      return json({ error: 'Confira a URI SRV do Atlas e o nome do banco. Não use bancos reservados.' }, 400);
    }
    const client = new MongoClient(data.mongoUri as string, {
      maxPoolSize: 1, minPoolSize: 0, serverSelectionTimeoutMS: 6500,
      connectTimeoutMS: 6500, waitQueueTimeoutMS: 6500,
    });
    let step: 'connect'|'inspect'|'prepare'|'save' = 'connect';
    try {
      await client.connect();
      const db = client.db(data.database as string);
      await db.command({ ping: 1 });
      step = 'inspect';
      const inspection = await inspectVaultSchema(db);
      if (!inspection.safe) return json({ error: 'Este banco já contém dados nas coleções do cofre. Selecione um banco vazio para não sobrescrever registros.' }, 409);
      if (action === 'test' || action === 'inspect') {
        const catalog = await authorizedDatabases(client);
        return json({ connected: true, database: data.database, ...catalog,
          existingCollections: inspection.existing, missingCollections: VAULT_COLLECTIONS.filter(x => !inspection.existing.includes(x)) });
      }
      if (action === 'prepare') {
        step = 'prepare';
        const result = await prepareVaultSchema(db);
        return json({ prepared: true, ...result, database: data.database });
      }
      if (action !== 'save') return json({ error: 'Operação inválida.' }, 400);
      if (!VAULT_COLLECTIONS.every(n => inspection.existing.includes(n))) {
        return json({ error: 'Prepare as três coleções no passo anterior antes de salvar as ENV.' }, 409);
      }
      step = 'save';
      const sessionSecret = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32
        ? undefined : randomBytes(32).toString('hex');
      const env = makeProductionEnv({ uri: data.mongoUri as string, database: data.database as string,
        sessionSecret });
      const response = await fetch(`https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/env?upsert=true${teamId ? `&teamId=${encodeURIComponent(teamId)}` : ''}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(env),
        cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) return json({ error: 'A Vercel não confirmou as ENV. Verifique os nomes no projeto antes de tentar novamente.' }, 502);
      const result = json({ saved: true, needsRedeploy: true, savedNames: env.map(v => v.key) });
      setSetupAccess(result, sessionSecret ?? process.env.SESSION_SECRET!, projectId);
      return result;
    } catch {
      const message = step === 'connect' ? 'Conexão com o Atlas indisponível. Confira usuário, senha, rede e cluster.' :
        step === 'inspect' ? 'Não foi possível consultar as coleções do banco com este usuário.' :
        step === 'prepare' ? 'Não foi possível preparar as coleções. Confira o privilégio readWrite no banco escolhido.' :
        'Não foi possível concluir a instalação. Confira no painel se as ENV foram gravadas.';
      return json({ error: message }, 422);
    } finally {
      await client.close().catch(() => undefined);
    }
  } catch {
    // Never log the request, token, connection URI, database password or stack.
    return json({ error: 'Operação indisponível. Confira a autorização, a conexão e a hospedagem.' }, 503);
  }
}
