import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {siteOrigin,siteDomain,passwordSite,groupPasswords} from '../src/lib/password-sites.ts';
const read=(name)=>readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
const item=(id,url,title='Login')=>({id,url,title,service:'',category:'login',account:'',secret:'abc',notes:'',updatedAt:'2026-11-05T00:00:00Z'});
test('sites diferentes se agrupam sem perder isolamento de domínio composto',()=>{
  const groups=groupPasswords([item('1','https://login.yahoo.com/'),item('2','https://mail.yahoo.com'),item('3','https://www.amazon.com.br'),item('4','https://teste.com.br'),item('5','https://login.teste.com.br'),{...item('6','https://login.yahoo.com'),category:'api'}]);
  assert.equal(groups.length,3);
  assert.equal(groups.find(g=>g.name==='Yahoo')?.entries.length,2);
  assert.equal(groups.find(g=>g.domain==='teste.com.br')?.entries.length,2);
  assert.equal(groups.find(g=>g.domain==='amazon.com.br')?.entries.length,1);
});
test('abre somente origem do site, nunca parâmetros, credenciais ou protocolo perigoso',()=>{
  assert.equal(siteOrigin('https://login.yahoo.com/login?secret=abc#fragment'),'https://login.yahoo.com');
  assert.equal(siteOrigin('javascript:alert(1)'),null);
  assert.equal(siteOrigin('https://username:pw@example.com/login'),null);
  assert.equal(siteOrigin('file:///etc/passwd'),null);
  assert.equal(siteDomain('https://login.yahoo.com/x'),'yahoo.com');
  assert.equal(siteDomain('https://a.b.exemplo.co.uk/x'),'exemplo.co.uk');
  assert.equal(passwordSite(item('1','bad-url','Conta')).name,'Conta');
});
test('modal e vínculos só apresentam segredos quando usuário solicita',()=>{
  const page=read('app/page.tsx');const mail=read('components/EmailsPanel.tsx');
  assert.match(page,/siteOrigin\(selectedRecord\.url\)/);
  assert.match(page,/onOpen=\{openDetails\}/);
  assert.match(page,/copySecret\(selectedRecord\.loginUsername/);
  assert.match(mail,/onClick=\{\(\)=>onOpen\(record\)\}/);
  assert.match(mail,/emailKindFilters/);
});
test('exclusão em lote protege categorias e exige confirmação adicional para todas',()=>{
  const page=read('app/page.tsx');const panel=read('components/PasswordPanel.tsx');
  const body=page.slice(page.indexOf('async function deletePasswordsInBulk'),page.indexOf('async function bulkMove'));
  assert.match(body,/item\.category==='login'/);
  assert.match(body,/window\.confirm/);
  assert.match(body,/allPasswords&&window\.prompt/);
  assert.match(body,/await call\(`/);
  assert.match(panel,/Selecionar todas as senhas/);
});
test('CSV: itens idênticos e repetições internas não são selecionados automaticamente; projeto antecipado',()=>{
  const dialog=read('components/BrowserPasswordImportDialog.tsx');const api=read('components/ApiKeyWizard.tsx');
  assert.match(dialog,/const seen=new Set<string>\(\);/);
  assert.match(dialog,/selected:first&&browserDuplicateStatus\(row,existing\)==='new'/);
  assert.match(dialog,/fields\.selected&&identity/);
  assert.match(dialog,/Desmarcar repetidas no CSV/);
  assert.match(api,/Serviço\/projeto/);
  assert.ok(api.indexOf('Nome do projeto (opcional)')<api.indexOf('{step===3&&'));
});
