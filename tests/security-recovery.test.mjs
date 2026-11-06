import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseRecoveryCodes,createSecurityRecord,markRecoveryCode,MAX_RECOVERY_FILE_BYTES,MAX_SECURITY_ACCOUNTS,securityAccountEmails,normalizeSecurityAccounts} from '../src/lib/security-records.ts';
import {validateBackupItems,encryptPortableBackup,readBackupFile} from '../src/lib/portable-backup.ts';
import {defaultOnlineSettings,encryptItem,decryptItem} from '../src/lib/crypto-client.ts';
import {webcrypto} from 'node:crypto';

test('Google: lê TXT com cabeçalho, ignora linhas sem código e preserva zeros',()=>{
  const p=parseRecoveryCodes('Google backup codes\n0000 1234\n12345678\n0000 1234\nCriado em 2026', 'google');
  assert.deepEqual(p.codes.map(c=>c.value),['0000 1234','12345678']);
  assert.equal(p.ignored,3);
});
test('Microsoft: reconhece grupos de 25 caracteres e preserva original',()=>{
  const line='ABCDE-12345-FGHIJ-67890-KLMNO';
  assert.deepEqual(parseRecoveryCodes(line,'microsoft').codes,[{value:line,status:'available'}]);
  assert.throws(()=>parseRecoveryCodes('12345678','microsoft'),/Nenhum código/);
});
test('GitHub e outros serviços admitem códigos variáveis, sem abrir URLs',()=>{
  assert.equal(parseRecoveryCodes('ABCD-1234\nF8G7-H6J5','github').codes.length,2);
  assert.equal(parseRecoveryCodes('abc_123.DEF','other').codes.length,1);
  assert.throws(()=>parseRecoveryCodes('https://exemplo.com\nusuario@exemplo.com','other'),/Nenhum código/);
});
test('parser rejeita tamanho excessivo, NUL e lotes acima de 100 códigos',()=>{
  assert.throws(()=>parseRecoveryCodes('12345678\n'.repeat(4000),'google'),/32 KiB/);
  assert.ok(MAX_RECOVERY_FILE_BYTES>=32000);
  assert.throws(()=>parseRecoveryCodes('1234\0 5678','google'),/inválido/);
  assert.throws(()=>parseRecoveryCodes(Array.from({length:101},(_,i)=>String(i).padStart(8,'0')).join('\n'),'google'),/100 códigos/);
});
test('registro de recuperação nunca cria credencial externa e mantém status',()=>{
  const codes=parseRecoveryCodes('0000 1234\n99998888','google').codes;
  const rec=createSecurityRecord({category:'recovery',title:'Google principal',service:'Google',email:'teste@example.org',codes});
  assert.equal(rec.secret,'');assert.equal(rec.category,'recovery');
  assert.equal(rec.recoveryCodes.length,2);
  const used=markRecoveryCode(rec,0,'used');assert.equal(used.recoveryCodes[0].status,'used');
  assert.equal(rec.recoveryCodes[0].status,'available');
  assert.throws(()=>markRecoveryCode(rec,33,'revoked'),/não encontrado/);
});
test('pergunta de segurança cifra resposta sem substituir autenticação do cofre',()=>{
  const rec=createSecurityRecord({category:'security_question',title:'Pergunta fictícia',service:'Fictício',email:'',question:'Pergunta de teste?',answer:'RESPOSTA-FICTICIA'});
  assert.equal(rec.securityQuestion,'Pergunta de teste?');assert.equal(rec.secret,'RESPOSTA-FICTICIA');
  assert.throws(()=>createSecurityRecord({category:'security_question',title:'X',service:'Y',email:'',question:'P?',answer:''}),/Preencha/);
});
test('backup portátil v2 inclui códigos e perguntas criptografados e é recuperável',async()=>{
  const code=createSecurityRecord({category:'recovery',title:'Google',service:'Google',email:'a@example.org',codes:parseRecoveryCodes('12345678','google').codes});
  const question=createSecurityRecord({category:'security_question',title:'Conta',service:'Outro',email:'',question:'P fictícia?',answer:'R-FICTICIA'});
  const content={version:2,exportedAt:new Date().toISOString(),items:[code,question],settings:defaultOnlineSettings,
    brand:{vaultName:'Cofre teste',vaultDescription:'teste',accentColor:'#123456',logoImage:null,iconImage:null}};
  const sealed=await encryptPortableBackup(content,'Senha exclusiva fictícia de backup 123');
  const raw=JSON.stringify(sealed);
  for(const secret of ['12345678','R-FICTICIA','a@example.org'])assert.equal(raw.includes(secret),false);
  const restored=await readBackupFile(sealed,'Senha exclusiva fictícia de backup 123');
  assert.equal(restored.items[0].recoveryCodes[0].value,'12345678');
  assert.equal(restored.items[1].securityQuestion,'P fictícia?');
  assert.throws(()=>validateBackupItems([{...code,recoveryCodes:[{value:'x',status:'available'}]}]),/inválidos/);
  assert.throws(()=>validateBackupItems([{...question,securityQuestion:''}]),/inválidos/);
});
test('registro criptografado AES-GCM não revela lista de recuperação ao servidor',async()=>{
  const original=createSecurityRecord({category:'recovery',title:'Teste',service:'Outro',email:'',codes:parseRecoveryCodes('1234-5678','other').codes});
  const key=await webcrypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const sealed=await encryptItem(key,original);
  assert.equal(JSON.stringify(sealed).includes('1234-5678'),false);
  assert.deepEqual(await decryptItem(key,sealed),original);
});
test('interface de segurança não envia códigos por endpoint nem armazena no localStorage',()=>{
  const ui=readFileSync('src/components/SecurityPanel.tsx','utf8');
  assert.match(ui,/Importar arquivo TXT/);assert.match(ui,/Pergunta de segurança/);
  assert.match(ui,/Utilizado/);assert.match(ui,/Revogado/);
  assert.doesNotMatch(ui,/localStorage|sessionStorage|fetch\(|console\.log/);
  const offline=readFileSync('tools/recuperar-offline.html','utf8');
  assert.match(offline,/recoveryCodes/);assert.match(offline,/securityQuestion/);
});


test('pergunta de segurança associa várias contas em um registro e mantém legado',()=>{
  const rec=createSecurityRecord({category:'security_question',title:'Contas múltiplas',service:'Teste',email:'',
    accountEmails:['  UM@exemplo.org ','dois@exemplo.org',''],question:'Qual pergunta?',answer:'Resposta de teste'});
  assert.equal(rec.email,'um@exemplo.org');
  assert.deepEqual(rec.securityAccountEmails,['um@exemplo.org','dois@exemplo.org']);
  assert.deepEqual(securityAccountEmails(rec),rec.securityAccountEmails);
  assert.equal(rec.secret,'Resposta de teste');
  assert.deepEqual(securityAccountEmails({email:'antigo@exemplo.org'}),['antigo@exemplo.org']);
  assert.deepEqual(securityAccountEmails({}),[]);
  const noEmail=createSecurityRecord({category:'security_question',title:'Sem conta',service:'Teste',email:'',
    accountEmails:[''],question:'Qual?',answer:'R'});
  assert.equal(noEmail.securityAccountEmails,undefined);
  assert.equal(noEmail.email,undefined);
});

test('múltiplas contas rejeita e-mail inválido, duplicado, limite acima de 20 e valores não-string',()=>{
  assert.equal(MAX_SECURITY_ACCOUNTS,20);
  assert.throws(()=>normalizeSecurityAccounts(['um@exemplo.org','UM@EXEMPLO.org']),/mais de uma vez/);
  assert.throws(()=>normalizeSecurityAccounts(['sem-email']),/inválido/);
  assert.throws(()=>normalizeSecurityAccounts(Array.from({length:21},(_,i)=>`c${i}@exemplo.org`)),/20 contas/);
  assert.equal(normalizeSecurityAccounts(Array.from({length:20},(_,i)=>`c${i}@exemplo.org`)).length,20);
  assert.throws(()=>normalizeSecurityAccounts([null]),/inválido/);
});

test('lista de contas continua cifrada e backup portátil preserva várias contas',async()=>{
  const item=createSecurityRecord({category:'security_question',title:'Multi',service:'Teste',email:'',
    accountEmails:['alpha@exemplo.org','beta@exemplo.org'],question:'Pergunta?',answer:'VALOR-PRIVADO'});
  const key=await webcrypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  const encrypted=await encryptItem(key,item);
  for(const value of ['alpha@exemplo.org','beta@exemplo.org','VALOR-PRIVADO']){
    assert.equal(JSON.stringify(encrypted).includes(value),false);
  }
  assert.deepEqual(await decryptItem(key,encrypted),item);
  const content={version:2,exportedAt:new Date().toISOString(),items:[item],settings:defaultOnlineSettings,
    brand:{vaultName:'Teste',vaultDescription:'Teste',accentColor:'#123456',logoImage:null,iconImage:null}};
  const backup=await encryptPortableBackup(content,'Chave de backup fictícia e separada');
  assert.equal(JSON.stringify(backup).includes('beta@exemplo.org'),false);
  const restored=await readBackupFile(backup,'Chave de backup fictícia e separada');
  assert.deepEqual(restored.items[0].securityAccountEmails,item.securityAccountEmails);
  assert.throws(()=>validateBackupItems([{...item,securityAccountEmails:['alpha@exemplo.org','alpha@exemplo.org']}]),/inválidos/);
  assert.throws(()=>validateBackupItems([{...item,securityAccountEmails:['invalid']}]),/inválidos/);
  assert.throws(()=>validateBackupItems([{...item,securityAccountEmails:{0:'alpha@exemplo.org',length:1}}]),/inválidos/);
  assert.throws(()=>validateBackupItems([{...item,securityAccountEmails:null}]),/inválidos/);
  assert.throws(()=>validateBackupItems([{...item,email:'outra@exemplo.org'}]),/inválidos/);
});

test('interface inicia com Novo e ajuda contextual; edição e Meus e-mails recebem várias contas',()=>{
  const panel=readFileSync('src/components/SecurityPanel.tsx','utf8');
  const accounts=readFileSync('src/components/SecurityAccountFields.tsx','utf8');
  const page=readFileSync('src/app/page.tsx','utf8');
  const emails=readFileSync('src/components/EmailsPanel.tsx','utf8');
  assert.match(panel,/useState\(false\);const \[showHelp/);
  assert.match(panel,/showEditor&&<div className="securityEditor"/);
  assert.match(panel,/aria-expanded=\{showHelp\}/);
  assert.match(panel,/Cancelar':'＋ Novo'/);
  assert.match(panel,/securityAccountEmails\(item\)/);
  assert.match(accounts,/Adicionar outra conta/);
  assert.match(page,/securityAccountEmails:accounts/);
  assert.match(emails,/securityAccountEmails\(it\)/);
});
