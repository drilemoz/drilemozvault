import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const root=process.cwd();
const dir=root+'/.tmp-crypto-test';
mkdirSync(dir,{recursive:true});
try{
  execFileSync('tsc',['src/lib/crypto-client.ts','--target','ES2022','--module','ESNext','--moduleResolution','bundler','--lib','ES2022,DOM','--skipLibCheck','--rewriteRelativeImportExtensions','--outDir',dir],{stdio:'pipe'});
  const generated=readFileSync(dir+'/crypto-client.js','utf8');
  writeFileSync(dir+'/crypto-client.mjs',generated);
}catch(e){console.error(e.stdout?.toString()||'',e.stderr?.toString()||'');throw e;}
const cryptoModule=await import('file://'+dir+'/crypto-client.mjs');
const {createVault,unlockVault,unlockRecovery,generateRecoveryCode,recoveryVerifier,encryptItem,decryptItem,defaultOnlineSettings,validateOnlineSettings,encryptOnlineSettings,decryptOnlineSettings,rewrapVaultWithRecovery}=cryptoModule;

test('cifra/descriptografa registros com PBKDF2 e AES-GCM',async()=>{
  const code=generateRecoveryCode();
  const password='senha-de-testes-apenas-1234';
  const {key,envelope}=await createVault(password,code);
  assert.equal(envelope.version,1);
  assert.match(code,/^DV1-/);
  assert.match(await recoveryVerifier(code),/^[a-f0-9]{64}$/);
  const item={id:'9f2af42d-9776-4c0f-91cb-a5b304001735',title:'EXEMPLO',category:'api',account:'simulacao',secret:'FICTICIO-NAO-REAL',url:'',notes:'teste',updatedAt:'2026-11-03T00:00:00Z'};
  const sealed=await encryptItem(key,item);
  assert.ok(!JSON.stringify(sealed).includes(item.secret));
  assert.deepEqual(await decryptItem(await unlockVault(envelope,password),sealed),item);
  assert.deepEqual(await decryptItem(await unlockRecovery(envelope,code),sealed),item);
  await assert.rejects(unlockVault(envelope,'senha-errada-com-tamanho')); 
  await assert.rejects(unlockRecovery(envelope,generateRecoveryCode()));
  const bad={...sealed,data:sealed.data.slice(0,-2)+'AB'};
  await assert.rejects(decryptItem(key,bad));
});

test('senha de cofre de 10 caracteres é aceita, com recuperação preservada',async()=>{
  const recovery=generateRecoveryCode();
  await assert.rejects(createVault('123456789', recovery), /10 e 256/);
  const password='Teste10ABC'; // somente fixture, nunca credencial real
  assert.equal(password.length, 10);
  const {envelope}=await createVault(password,recovery);
  assert.ok(await unlockVault(envelope,password));
  assert.ok(await unlockRecovery(envelope,recovery));
  await assert.rejects(createVault('X'.repeat(257),recovery), /10 e 256/);
});

test('recuperação troca a senha única sem alterar registros e mantém backup v1',async()=>{
  const oldPassword='AntigaSenha1234';
  const newPassword='NovaSenha123';
  const recovery=generateRecoveryCode();
  const {key,envelope}=await createVault(oldPassword,recovery);
  const item={id:'1f2af42d-9776-4c0f-91cb-a5b304001735',title:'Exemplo',category:'note',account:'teste',secret:'VALOR-DE-TESTE',url:'',notes:'',updatedAt:'2026-11-04T00:00:00Z'};
  const sealed=await encryptItem(key,item);
  const updated=await rewrapVaultWithRecovery(envelope,recovery,newPassword);
  assert.deepEqual(updated.recovery,envelope.recovery);
  assert.equal(updated.version,1);
  assert.notDeepEqual(updated.password,envelope.password);
  assert.deepEqual(await decryptItem(await unlockVault(updated,newPassword),sealed),item);
  assert.deepEqual(await decryptItem(await unlockRecovery(updated,recovery),sealed),item);
  await assert.rejects(unlockVault(updated,oldPassword));
  await assert.rejects(rewrapVaultWithRecovery(envelope,generateRecoveryCode(),newPassword));
  await assert.rejects(rewrapVaultWithRecovery(envelope,recovery,'123456789'));
});

test('cadastro com senha única de dez caracteres preserva recuperação offline',async()=>{
  const password='Teste10ABC';
  const recovery=generateRecoveryCode();
  const {key,envelope}=await createVault(password,recovery);
  const item={id:'9c2af42d-9776-4c0f-91cb-a5b304001735',title:'Fictício',category:'token',account:'',secret:'DEMO',url:'',notes:'',updatedAt:'2026-11-04T00:00:00Z'};
  assert.deepEqual(await decryptItem(await unlockVault(envelope,password),await encryptItem(key,item)),item);
  assert.ok(await unlockRecovery(envelope,recovery));
});

test('códigos de recuperação diferentes têm verificadores diferentes',async()=>{
  assert.notEqual(await recoveryVerifier(generateRecoveryCode()),await recoveryVerifier(generateRecoveryCode()));
  await assert.rejects(recoveryVerifier('test-only'));
});

test('configurações são cifradas e válidas entre aparelhos com a chave do cofre',async()=>{
  const code=generateRecoveryCode();
  const password='senha-de-verificacao-123456';
  const {key,envelope}=await createVault(password,code);
  const settings={...defaultOnlineSettings,theme:'light',view:'table',autoLockMinutes:5,projects:['Vigia IA','Drilemoz Vault']};
  const sealed=await encryptOnlineSettings(key,settings);
  assert.ok(!JSON.stringify(sealed).includes('Vigia IA'));
  assert.deepEqual(await decryptOnlineSettings(key,sealed),settings);
  assert.deepEqual(await decryptOnlineSettings(await unlockRecovery(envelope,code),sealed),settings);
  const tampered={...sealed,data:sealed.data.slice(0,-2)+'AB'};
  await assert.rejects(decryptOnlineSettings(key,tampered));
});

test('configurações inválidas não são aceitas nem duplicadas',()=>{
  assert.throws(()=>validateOnlineSettings({...defaultOnlineSettings,autoLockMinutes:0}));
  assert.throws(()=>validateOnlineSettings({...defaultOnlineSettings,projects:['abc','abc']}));
  assert.throws(()=>validateOnlineSettings({...defaultOnlineSettings,projects:['']}));
  assert.throws(()=>validateOnlineSettings({...defaultOnlineSettings,theme:'script'}));
});

process.on('exit',()=>{try{rmSync(dir,{recursive:true,force:true});}catch{}});

test('registros v1 continuam legíveis; serviço/projeto são opcionais dentro da cifra',async()=>{
  const code=generateRecoveryCode();
  const {key}=await createVault('SenhaDeTeste10',code);
  const old={id:'4f2af42d-9776-4c0f-91cb-a5b304001735',title:'Registro legado',category:'api',account:'Projeto antigo',secret:'VALOR-FICTICIO',url:'https://example.invalid',notes:'',updatedAt:'2026-11-04T00:00:00Z'};
  const modern={...old,id:'5f2af42d-9776-4c0f-91cb-a5b304001735',title:'GITHUB_TOKEN',service:'GitHub',project:'Projeto novo',account:'Projeto novo',url:''};
  assert.deepEqual(await decryptItem(key,await encryptItem(key,old)),old);
  assert.deepEqual(await decryptItem(key,await encryptItem(key,modern)),modern);
  assert.equal((await decryptItem(key,await encryptItem(key,old))).url,'https://example.invalid');
});

test('0.14.0: conta nomeada e projeto legado permanecem separados dentro do registro cifrado',async()=>{
  const code=generateRecoveryCode();
  const {key}=await createVault('SenhaFicticia1234',code);
  const item={id:'0c7e42d3-d7a0-4b2c-b99a-fd2e8e317abc',title:'Exemplo de API',
    category:'api',service:'GitHub',accountName:'Conta fictícia privada',
    account:'Projeto de teste',project:'Projeto de teste',favorite:false,
    secret:'CHAVE-FICTICIA-APENAS-TESTE',url:'',notes:'',updatedAt:'2026-11-04T00:00:00Z'};
  const sealed=await encryptItem(key,item);
  assert.ok(!JSON.stringify(sealed).includes(item.accountName));
  assert.ok(!JSON.stringify(sealed).includes(item.project));
  assert.ok(!JSON.stringify(sealed).includes(item.secret));
  assert.deepEqual(await decryptItem(key,sealed),item);
});


test('0.16.0: e-mail, usuário e catálogo ficam cifrados e backup v1 permanece legível',async()=>{
  const code=generateRecoveryCode();
  const {key}=await createVault('SenhaDeTeste123',code);
  const item={id:'a0cfb15e-22fd-4b94-856a-445ea2746faf',title:'Conta fictícia',category:'login',account:'',
    email:'teste@exemplo.com',loginUsername:'apelido99',secret:'SENHA-SOMENTE-TESTE',url:'https://exemplo.com',notes:'',updatedAt:'2026-11-04T00:00:00Z'};
  const encrypted=await encryptItem(key,item);
  assert.equal(JSON.stringify(encrypted).includes(item.email),false);
  assert.equal(JSON.stringify(encrypted).includes(item.loginUsername),false);
  assert.deepEqual(await decryptItem(key,encrypted),item);
  const next={...defaultOnlineSettings,emails:[{email:'teste@exemplo.com',label:'Pessoal'}]};
  const settings=await encryptOnlineSettings(key,next);
  assert.equal(JSON.stringify(settings).includes('teste@exemplo.com'),false);
  assert.deepEqual(await decryptOnlineSettings(key,settings),next);
  const backupV1={format:'drilemoz-vault-backup',version:1,items:[encrypted],settings};
  assert.equal(backupV1.version,1);
  assert.deepEqual(await decryptItem(key,backupV1.items[0]),item);
  assert.throws(()=>validateOnlineSettings({...next,emails:[{email:'não-email',label:'Inválido'}]}),/inválido/);
  assert.deepEqual(validateOnlineSettings({...defaultOnlineSettings,emails:undefined}).emails,[]);
});
