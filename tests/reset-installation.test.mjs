import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resetVaultInstallation } from '../src/lib/reset-installation.ts';

// Simula transação sem rede, sem Atlas e sem dados reais do usuário.
function fakeDatabase({ failCollection = null, sessionVersion = 7, hasOwner = true } = {}) {
  let stored = {
    users: hasOwner ? [{ _id:'owner', sessionVersion, username:'exemplo' }] : [],
    entries: [{ _id:'registro-ficticio', data:'CIFRADO' }],
    vault_settings: [{ _id:'owner', data:'CIFRADO' }],
    outra_colecao: [{ _id:'dado-de-outra-aplicacao' }],
  };
  let sessionsStarted=0, sessionsEnded=0;
  const db={
    client: {startSession(){sessionsStarted++;
      const session={pending:null,
        async withTransaction(callback) {
          this.pending=structuredClone(stored);
          await callback();
          stored=this.pending;
        },
        async endSession(){sessionsEnded++;this.pending=null;},
      };
      return session;
    }},
    collection(name){
      return {
        async findOne(query, {session}={}) {
          const data=session?.pending??stored;
          return data[name].find(v=>v._id===query._id)??null;
        },
        async deleteMany(query, {session}={}) {
          assert.deepEqual(query, {});
          assert.ok(session, 'exclusão não pode ocorrer fora da transação');
          if(name===failCollection)throw new Error('falha simulada do Atlas');
          const count=session.pending[name].length;
          session.pending[name]=[];
          return {deletedCount:count};
        },
      };
    },
    snapshot(){return structuredClone(stored);},
    sessionCounts(){return {sessionsStarted,sessionsEnded};},
  };
  return db;
}

test('reinício apaga as três coleções do Cofre e preserva dados externos',async()=>{
  const db=fakeDatabase();
  await resetVaultInstallation(db,7);
  const data=db.snapshot();
  assert.deepEqual(data.users,[]);
  assert.deepEqual(data.entries,[]);
  assert.deepEqual(data.vault_settings,[]);
  assert.equal(data.outra_colecao.length,1);
  assert.deepEqual(db.sessionCounts(),{sessionsStarted:1,sessionsEnded:1});
});

test('falha durante a transação não deixa a instalação parcialmente apagada',async()=>{
  const db=fakeDatabase({failCollection:'vault_settings'});
  const before=db.snapshot();
  await assert.rejects(resetVaultInstallation(db,7),/falha simulada/);
  assert.deepEqual(db.snapshot(),before);
  assert.equal(db.sessionCounts().sessionsEnded,1);
});

test('sessão inválida, expirou/trocou versão ou usuário ausente não apagam dados',async()=>{
  for (const [db,version] of [[fakeDatabase(),6],[fakeDatabase({hasOwner:false}),7],[fakeDatabase(),0]]){
    const before=db.snapshot();
    await assert.rejects(resetVaultInstallation(db,version));
    assert.deepEqual(db.snapshot(),before);
  }
});

test('rota exige sessão, origem validada, confirmação booleana e limpa cookie',()=>{
  const route=readFileSync('src/app/api/installation/reset/route.ts','utf8');
  assert.match(route,/export async function POST\(req: NextRequest\)/);
  assert.match(route,/await getSession\(\)/);
  assert.match(route,/if \(!user\) return noSession\(\)/);
  assert.match(route,/await body\(req\)/);
  assert.match(route,/data.confirmReset !== true/);
  assert.match(route,/Object.keys\(data\).length !== 1/);
  assert.match(route,/resetVaultInstallation\(await database\(\), user.sessionVersion\)/);
  assert.match(route,/clearSession\(response\)/);
  assert.doesNotMatch(route,/export async function GET|deleteMany\(\{\}\)/);
});

test('alerta usa somente botões Sim e Cancelar sem pedir digitação',()=>{
  const page=readFileSync('src/app/page.tsx','utf8');
  const section=page.split("{resetDialogOpen&&mode==='open'")[1].split("{selectedRecord&&mode==='open'")[0];
  assert.match(section,/role="alertdialog"/);
  assert.match(section,/aria-modal="true"/);
  assert.match(section,/Perda|PERDA DEFINITIVA/i);
  assert.match(section,/Cancelar/);
  assert.match(section,/Sim, apagar e reiniciar/);
  assert.doesNotMatch(section,/<input|<textarea|<form/);
  assert.match(page,/window.location.replace\('\/'\)/);
  assert.match(page,/await call\('\/api\/installation\/reset','POST',\{confirmReset:true\}\)/);
});


test('consulta do owner mantém tipagem explícita de _id string no MongoDB 7',()=>{
  const source=readFileSync('src/lib/reset-installation.ts','utf8');
  assert.match(source,/import type \{ UserRecord \} from '\.\/types';/);
  assert.match(source,/db\.collection<UserRecord>\('users'\)\.findOne\(\{ _id: 'owner' \}/);
});
