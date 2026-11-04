import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_VAULT_NAME,DEFAULT_ACCENT_COLOR,publicInstanceBrand,accentForeground,readInstanceBrand,validateInstanceBrand} from '../src/lib/instance-brand.ts';

test('nome padrão e migração de instalações anteriores',()=>{
  assert.equal(DEFAULT_VAULT_NAME,'Meu Cofre');
  assert.deepEqual(readInstanceBrand(null),{vaultName:'Meu Cofre',vaultDescription:'Suas credenciais organizadas',accentColor:DEFAULT_ACCENT_COLOR});
  assert.deepEqual(readInstanceBrand({vaultName:'Cofre Família'}),{vaultName:'Cofre Família',vaultDescription:'Suas credenciais organizadas',accentColor:DEFAULT_ACCENT_COLOR});
});
test('permite identidade independente por instalação e valida limites',()=>{
  assert.deepEqual(validateInstanceBrand({vaultName:'  Cofre Casa  ',vaultDescription:'  Minhas chaves  '}),{vaultName:'Cofre Casa',vaultDescription:'Minhas chaves',accentColor:DEFAULT_ACCENT_COLOR});
  for(const vaultName of ['', '<script>', 'a'.repeat(49),'linha\nquebrada']) {
    assert.throws(()=>validateInstanceBrand({vaultName,vaultDescription:'Uso pessoal'}),/Informe/);
  }
  assert.throws(()=>validateInstanceBrand({vaultName:'Meu Cofre',vaultDescription:'x'.repeat(101)}),/Informe/);
});
test('identidade registrada na conta única e atualizada apenas por sessão autenticada',()=>{
  const setup=readFileSync('src/app/api/auth/setup/route.ts','utf8');
  const change=readFileSync('src/app/api/instance/route.ts','utf8');
  const status=readFileSync('src/app/api/status/route.ts','utf8');
  assert.match(setup,/vaultName: brand.vaultName, vaultDescription: brand.vaultDescription, accentColor: brand.accentColor/);
  assert.match(setup,/insertOne\(user\)/);
  assert.match(change,/getSession\(\)/);
  assert.match(change,/if \(!user\) return noSession\(\)/);
  assert.match(change,/\$set:set/);
  assert.match(status,/publicInstanceBrand\(account\)/);
  assert.doesNotMatch(status,/return json\(\{[^}]*passwordHash/);
});
test('identidade não modifica formatos de criptografia, backup ou recuperação',()=>{
  const crypto=readFileSync('src/lib/crypto-client.ts','utf8');
  const page=readFileSync('src/app/page.tsx','utf8');
  assert.match(crypto,/DV1-/);
  assert.match(readFileSync('src/lib/portable-backup.ts','utf8'),/drilemoz-vault-backup/);
  assert.match(page,/Nome do cofre/);
  assert.match(page,/InstanceIdentityPanel/);
});
