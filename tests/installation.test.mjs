import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
const page=readFileSync('src/app/page.tsx','utf8');
const route=readFileSync('src/app/api/auth/setup/route.ts','utf8');
const status=readFileSync('src/app/api/status/route.ts','utf8');
test('tela única exige usuário e senha, sem tokens nem cinco passos',()=>{
  const setup=page.split("{mode==='setup'")[1].split("{mode==='recovery-display'")[0];
  assert.ok(setup);
  assert.match(setup,/Instalar e criar conta/);
  assert.match(setup,/label="Usuário"/);
  assert.equal((setup.match(/<AccountSecretField/g)||[]).length,1);
  assert.doesNotMatch(setup,/VAULT_SETUP_TOKEN|Vercel.*token|bootstrapStep/);
  assert.ok(!page.includes("mode==='bootstrap'"));
  assert.ok(!existsSync('src/app/api/bootstrap/route.ts'));
});
test('prepara banco antes de inserir owner, com unicidade e sessão pronta',()=>{
  assert.match(route,/SESSION_SECRET\.length < 32/);
  const schema=route.indexOf('prepareVaultSchema(await database())');
  const insert=route.indexOf('coll.insertOne(user)');
  assert.ok(schema>=0 && insert>schema);
  assert.match(route,/findOne\(\{ _id: 'owner' \}/);
  assert.match(route,/e\.code === 11000/);
  assert.doesNotMatch(route,/hasSetupAccess|vercelToken|VAULT_SETUP_TOKEN/);
});
test('recuperação exibida só após criação e status retorna nome não secreto do banco',()=>{
  const flow=page.split('async function installVault()')[1].split('async function login()')[0];
  assert.ok(flow.indexOf("'/api/auth/setup','POST'") < flow.indexOf("setRecoveryCode(code)"));
  assert.match(status,/databaseName: process.env.MONGODB_DB/);
  assert.doesNotMatch(status,/return json\(\{[^}]*MONGODB_URI/);
});
