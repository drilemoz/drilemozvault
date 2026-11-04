import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspectVaultSchema, prepareVaultSchema, authorizedDatabases, permittedDatabase, VAULT_COLLECTIONS } from '../src/lib/bootstrap-schema.ts';

function fakeDB(seed = {}) {
  const collections = new Map(Object.entries(seed).map(([k,v]) => [k,[...v]]));
  const indexes = [];
  const db = {
    listCollections() { return {toArray: async () => [...collections.keys()].map(name => ({name}))}; },
    collection(name) { return {
      findOne: async () => collections.get(name)?.[0] ?? null,
      createIndex: async (fields,options) => { indexes.push({name,fields,options}); return options.name; },
    }; },
    createCollection: async (name) => {if (collections.has(name)) throw Object.assign(new Error('NamespaceExists'),{code:48}); collections.set(name,[]);},
  };
  return {db,collections,indexes};
}

test('recusa bancos reservados e nomes inválidos', () => {
  for (const name of ['admin','config','local','test','nome com espaço','-notvalid','../url']) assert.equal(permittedDatabase(name),false);
  assert.equal(permittedDatabase('drilemoz_vault'),true);
});

test('prepara três coleções e índices sem inserir usuários nem secrets', async () => {
  const mock=fakeDB();
  const result=await prepareVaultSchema(mock.db);
  assert.deepEqual(result.collections,[...VAULT_COLLECTIONS]);
  assert.deepEqual([...mock.collections.keys()],[...VAULT_COLLECTIONS]);
  assert.equal(mock.indexes.length,2);
  for (const records of mock.collections.values()) assert.equal(records.length,0);
  assert.deepEqual(await inspectVaultSchema(mock.db),{safe:true,existing:[...VAULT_COLLECTIONS]});
});

test('reexecução é não destrutiva e só atualiza índices', async () => {
  const mock=fakeDB();
  await prepareVaultSchema(mock.db);
  await prepareVaultSchema(mock.db);
  assert.equal(mock.collections.size,3);
  assert.equal(mock.indexes.length,4);
});

test('não modifica banco que já tem documentos nas coleções do cofre', async () => {
  const mock=fakeDB({users:[{_id:'not_owner'}], 'app_data':[{}]});
  assert.deepEqual((await inspectVaultSchema(mock.db)).safe,false);
  await assert.rejects(prepareVaultSchema(mock.db),/dados existentes/);
  assert.deepEqual([...mock.collections.keys()],['users','app_data']);
});

test('lista apenas bancos autorizados e permite entrada manual em erro de permissão', async () => {
  const client = {db: () => ({command: async () => ({databases: [{name:'admin'},{name:'vault_one'},{name:'another-db'}]})})};
  assert.deepEqual(await authorizedDatabases(client),{databases:['vault_one','another-db'],listingAvailable:true});
  const denied = {db: () => ({command: async () => {throw new Error('not authorized');}})};
  assert.deepEqual(await authorizedDatabases(denied),{databases:[],listingAvailable:false});
});

test('endpoint exige token Vercel e projeto atual antes de operações perigosas', async () => {
  const {readFileSync}=await import('node:fs');
  const route=readFileSync(new URL('../src/app/api/bootstrap/route.ts',import.meta.url),'utf8');
  assert.match(route, /verifyProjectAccess\(token, projectId, scope\)/);
  assert.match(route, /await alreadyHasOwner\(\)/);
  assert.match(route, /await prepareVaultSchema\(db\)/);
  assert.match(route, /!VAULT_COLLECTIONS\.every/);
  assert.match(route, /state: typeof result\.readyState/);
  assert.doesNotMatch(route,/console\.(log|warn|error)/);
});
