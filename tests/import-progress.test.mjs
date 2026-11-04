import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {confirmedPercent,progressLabel} from '../src/lib/import-progress.ts';

const page=readFileSync(new URL('../src/app/page.tsx',import.meta.url),'utf8');
const dialog=readFileSync(new URL('../src/components/BrowserPasswordImportDialog.tsx',import.meta.url),'utf8');
const passwords=readFileSync(new URL('../src/components/PasswordPanel.tsx',import.meta.url),'utf8');

test('porcentagem conta somente registros confirmados, nunca tempo decorrido',()=>{
  assert.equal(confirmedPercent({completed:0,total:4,phase:'preparing'}),0);
  assert.equal(confirmedPercent({completed:1,total:4,phase:'saving'}),25);
  assert.equal(confirmedPercent({completed:3,total:4,phase:'encrypting'}),75);
  assert.equal(confirmedPercent({completed:4,total:4,phase:'refreshing'}),100);
  assert.equal(confirmedPercent({completed:10,total:4,phase:'saving'}),100);
  assert.equal(confirmedPercent({completed:-2,total:4,phase:'saving'}),0);
  assert.equal(confirmedPercent({completed:0,total:0,phase:'preparing'}),0);
});
test('etapas têm texto legível sem exibir dados de senha',()=>{
  assert.match(progressLabel('encrypting'),/Criptografando/);
  assert.match(progressLabel('saving'),/Salvando/);
  assert.match(progressLabel('refreshing'),/Conferindo/);
});
test('importador só incrementa depois de confirmação do servidor e não repete falhas',()=>{
  const block=page.slice(page.indexOf('async function importBrowserEntries('),page.indexOf('async function registerEmail('));
  assert.match(block,/await encryptItem\(key,operation\.item\)/);
  assert.match(block,/await call\(operation\.type===/);
  assert.match(block,/saved\+\+;/);
  assert.ok(block.indexOf('await call(')<block.indexOf('saved++;'));
  assert.match(block,/onProgress\(\{completed:saved,total,phase:'refreshing'\}\)/);
  assert.match(block,/operação pendente pode ter sido salva sem confirmação/);
});
test('o diálogo mostra tela exclusiva de progresso e volta à lista se ocorrer erro',()=>{
  assert.match(dialog,/importProgressScreen/);
  assert.match(dialog,/<progress className="importProgressBar"/);
  assert.match(dialog,/setProgress\(null\)/);
  assert.match(dialog,/dialogRef\.current\?\.scrollTo/);
  assert.match(dialog,/!saving\)onClose\(\)/);
});
test('senhas: lupa expande busca e permite voltar sem filtro residual',()=>{
  assert.match(passwords,/Pesquisar senhas/);
  assert.match(passwords,/aria-expanded=\{searchOpen\}/);
  assert.match(passwords,/setSearch\(''\);setSearchOpen\(v=>!v\)/);
  assert.match(passwords,/searchRef\.current\?\.focus\(\)/);
});
test('login/desbloqueio: mostrar senha e revalidar sessão sem transferir a chave',()=>{
  assert.match(page,/function RevealField\(/);
  assert.match(page,/Esqueci minha senha/);
  assert.match(page,/Já entrei em outra aba/);
  assert.match(page,/response\.status===401/);
  assert.match(page,/BroadcastChannel\('meu-cofre-auth'\)/);
  assert.doesNotMatch(page,/postMessage\(\{[^}]*secret|postMessage\(\{[^}]*vaultKey/);
  assert.doesNotMatch(page,/sessionStorage\.setItem|localStorage\.setItem/);
});
