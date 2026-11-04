import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSetupGrant, validSetupGrant, setSetupAccess, clearSetupAccess, SETUP_COOKIE, SETUP_TTL_SECONDS } from '../src/lib/setup-access.ts';

const secret = 'SOMENTE_TESTE_' + 'K'.repeat(64);
const project = 'prj_valid123456789';
const now = Date.UTC(2026,10,4,12);

test('permissão temporária autenticada permite a primeira conta no projeto correto', () => {
  const grant = createSetupGrant(secret,project,now);
  assert.equal(validSetupGrant(grant,secret,project,now+1000),true);
  assert.equal(validSetupGrant(grant,secret,project,now+SETUP_TTL_SECONDS*1000+1000),false);
  assert.equal(validSetupGrant(grant,secret,'prj_outro1234567',now),false);
  assert.equal(validSetupGrant(grant,'SOMENTE_TESTE_'+'Z'.repeat(64),project,now),false);
});

test('cookie adulterado ou malformado não autoriza cadastro', () => {
  const grant = createSetupGrant(secret,project,now);
  const [payload,signature] = grant.split('.');
  assert.equal(validSetupGrant(`${payload}.${signature.slice(1)}0`,secret,project,now),false);
  assert.equal(validSetupGrant(`${payload}x.${signature}`,secret,project,now),false);
  assert.equal(validSetupGrant('',secret,project,now),false);
  assert.equal(validSetupGrant('lixo',secret,project,now),false);
  assert.equal(validSetupGrant(grant,undefined,project,now),false);
});

test('permissão aleatória não contém chave de infraestrutura nem credenciais da Vercel',()=>{
  const grant=createSetupGrant(secret,project,now);
  assert.ok(!grant.includes(secret));
  const data=JSON.parse(Buffer.from(grant.split('.')[0],'base64url').toString());
  assert.deepEqual(Object.keys(data).sort(),['exp','nonce','projectId','scope']);
  assert.equal(data.scope,'first-account');
  assert.match(data.nonce,/^[a-f0-9]{32}$/);
});

test('API de cadastro exige permissão e apaga o cookie após criar a conta',()=>{
  const setup=readFileSync('src/app/api/auth/setup/route.ts','utf8');
  const bootstrap=readFileSync('src/app/api/bootstrap/route.ts','utf8');
  const page=readFileSync('src/app/page.tsx','utf8');
  assert.match(setup,/if \(!hasSetupAccess\(req\)\) return json\(/);
  assert.match(setup,/clearSetupAccess\(response\)/);
  assert.doesNotMatch(setup,/process\.env\.VAULT_SETUP_TOKEN/);
  assert.match(bootstrap,/verifyProjectAccess\(token, projectId, scope\)/);
  assert.match(bootstrap,/action === 'authorize'/);
  assert.match(bootstrap,/setSetupAccess\(result, sessionSecret \?\?/);
  assert.match(page,/const access=await call<\{authorized:boolean\}>\('\/api\/auth\/setup'\);/);
  assert.match(page,/if\(!access\.authorized\) throw new Error/);
  assert.doesNotMatch(page,/username,setupToken,loginPassword/);
});

test('cookie de instalação é HttpOnly, restrito à origem e apagável após cadastrar',()=>{
  const calls=[];
  const response={cookies:{set:(...args)=>calls.push(args)}};
  setSetupAccess(response,secret,project);
  assert.equal(calls[0][0],SETUP_COOKIE);
  assert.equal(calls[0][2].httpOnly,true);
  assert.equal(calls[0][2].sameSite,'strict');
  assert.equal(calls[0][2].path,'/');
  assert.equal(calls[0][2].maxAge,SETUP_TTL_SECONDS);
  clearSetupAccess(response);
  assert.equal(calls[1][2].maxAge,0);
});
