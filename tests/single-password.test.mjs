import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const page=readFileSync('src/app/page.tsx','utf8');
const route=readFileSync('src/app/api/auth/recover/route.ts','utf8');
const crypto=readFileSync('src/lib/crypto-client.ts','utf8');
test('cadastro usa uma senha e não bloqueia a igualdade de senhas',()=>{
  const setup=page.split("{mode==='setup'")[1].split("{mode==='recovery-display'")[0];
  assert.equal((setup.match(/<AccountSecretField label=/g)||[]).length,1); // somente senha
  assert.match(setup,/label="Senha de acesso"/);
  assert.doesNotMatch(setup,/label="Senha do cofre"/);
  assert.doesNotMatch(setup,/Token de ativação \(VAULT_SETUP_TOKEN\)/);
  assert.doesNotMatch(page,/loginPassword===vaultPassword/);
  assert.match(page,/createVault\(loginPassword,recoveryCode\)/);
});
test('login usa senha digitada para a chave local e mantém contas legadas',()=>{
  assert.match(page,/unlockVault\(data.envelope,loginPassword\)/);
  assert.match(page,/setMode\('locked'\)/);
  assert.match(page,/openWithKey\(vaultKey\)/);
});
test('recuperação é preparada e confirmada com troca conjunta de hash e envelope',()=>{
  assert.match(page,/action:'prepare'/);
  assert.match(page,/action:'commit'/);
  assert.match(page,/rewrapVaultWithRecovery\(/);
  assert.match(route,/passwordHash: await passwordDigest\(data.newLoginPassword, salt\)/);
  assert.match(route,/envelope: data.newEnvelope/);
  assert.match(route,/sessionVersion: user.sessionVersion/);
  assert.match(crypto,/raw.fill\(0\)/);
});
