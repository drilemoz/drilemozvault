import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { validateAtlasInput, makeProductionEnv, bootstrapMetadata } from '../src/lib/bootstrap-config.ts';
const host = 'cluster.exemplo.mongodb.net';
const uri = `mongodb+srv://usuario:EXEMPLO_INVENTADO@${host}/?retryWrites=true&w=majority`;

test('aceita URI fictícia Atlas SRV e nome lógico de banco', () => {
  assert.equal(validateAtlasInput(uri, 'drilemoz_vault'), true);
  assert.equal(validateAtlasInput(uri, 'a'), true);
  assert.equal(validateAtlasInput(uri, 'com ponto'), false);
});

test('impede destinos arbitrários, URL sem autenticação e downgrade de TLS', () => {
  const invalid = [
    'mongodb://usuario:senha@127.0.0.1:27017',
    'mongodb+srv://usuario:senha@localhost',
    'mongodb+srv://usuario:senha@cluster.mongodb.net.evil.invalid',
    'mongodb+srv://usuario:senha@cluster.mongodb.net/?tls=false',
    'mongodb+srv://usuario:senha@cluster.mongodb.net/?tlsInsecure=true',
    'mongodb+srv://usuario@cluster.mongodb.net',
    'https://cluster.mongodb.net',
    'mongodb+srv://usuario:senha@cluster.mongodb.net/other_database',
  ];
  for (const input of invalid) assert.equal(validateAtlasInput(input, 'drilemoz_vault'), false, input);
});

test('grava URI somente como Secret na Produção, sem revelar outro segredo', () => {
  const items = makeProductionEnv({
    uri, database: 'drilemoz_vault', sessionSecret: 'SOMENTE_TESTE_' + 'A'.repeat(64),
    setupToken: 'SOMENTE_TESTE_' + 'B'.repeat(64),
  });
  assert.deepEqual(items.map(x => x.key), ['MONGODB_URI','MONGODB_DB','SESSION_SECRET','VAULT_SETUP_TOKEN']);
  for (const x of items) assert.deepEqual(x.target, ['production']);
  for (const x of items.filter(x => x.key !== 'MONGODB_DB')) assert.equal(x.type, 'sensitive');
  assert.equal(items.find(x => x.key === 'MONGODB_DB')?.type, 'encrypted');
});

test('preserva SESSION_SECRET se já estiver configurado no deployment', () => {
  const items = makeProductionEnv({ uri, database:'drilemoz_vault',setupToken:'FICTICIO'.repeat(12) });
  assert.ok(!items.some(x => x.key === 'SESSION_SECRET'));
});

test('bootstrap usa apenas projeto da implantação e não registra credenciais', () => {
  const route = readFileSync(new URL('../src/app/api/bootstrap/route.ts',import.meta.url),'utf8');
  assert.match(route, /process\.env\.VERCEL_PROJECT_ID/);
  assert.match(route, /project\.id !== projectId/);
  assert.match(route, /existing\) return json/);
  assert.doesNotMatch(route, /console\.(log|warn|error)/);
  assert.doesNotMatch(route, /localStorage|sessionStorage|NEXT_PUBLIC_MONGODB_URI/);
});


test('somente implantação Vercel identificada habilita alteração online', () => {
  const previous = Object.fromEntries(['VERCEL','VERCEL_PROJECT_ID','VERCEL_ENV'].map(k => [k,process.env[k]]));
  try {
    delete process.env.VERCEL;
    delete process.env.VERCEL_PROJECT_ID;
    assert.equal(bootstrapMetadata().available,false);
    process.env.VERCEL='1';
    process.env.VERCEL_PROJECT_ID='prj_12345678abcdefgh';
    process.env.VERCEL_ENV='preview';
    assert.equal(bootstrapMetadata().available,false);
    process.env.VERCEL_ENV='production';
    assert.equal(bootstrapMetadata().available,true);
  } finally {
    for(const [k,v] of Object.entries(previous)) {
      if (v===undefined) delete process.env[k]; else process.env[k]=v;
    }
  }
});
