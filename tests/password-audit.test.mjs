import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditPasswords,loginIdentity,summarizeReusedPasswords} from '../src/lib/password-audit.ts';
import {browserDuplicateStatus,browserPasswordReused,findBrowserDuplicate,planBrowserImport} from '../src/lib/browser-passwords.ts';
const login=(id,url,user,secret)=>({id,title:'Site de teste',category:'login',service:'Teste',url,loginUsername:user,secret,account:'',notes:'',updatedAt:'2026-01-01'});
const row=(url,username,password)=>({sourceRow:2,title:'Site de teste',url,loginUsername:username,password,email:'',notes:'',service:'Teste'});
test('considera site e usuário, ignorando variação de caminho/login e esquema HTTPS',()=>{
  const a=login('1','https://www.example.org/login','usuario','FICTICIO');
  const b=login('2','http://www.example.org/signin','usuario','FICTICIO');
  assert.equal(loginIdentity(a),loginIdentity(b));
  assert.equal(findBrowserDuplicate(row('https://www.example.org/','usuario','FICTICIO'),[a]).id,'1');
});
test('não deduplica identidades sem usuário, nem domínios diferentes',()=>{
  const a=login('1','https://example.org/login','','ABC');
  const b=login('2','https://example.org/','','ABC');
  assert.equal(loginIdentity(a),'');assert.equal(auditPasswords([a,b]).duplicateGroups.length,0);
  assert.equal(browserDuplicateStatus(row('https://outro.org/','usuario','ABC'),[login('3','https://example.org','usuario','ABC')]),'new');
});
test('senha igual no mesmo login é duplicata idêntica; senha distinta é conflito',()=>{
  const first=login('1','https://example.org/login','usuario','ABC');
  assert.equal(browserDuplicateStatus(row('https://example.org/signin','usuario','ABC'),[first]),'identical');
  assert.equal(browserDuplicateStatus(row('https://example.org/signin','usuario','XYZ'),[first]),'conflict');
  assert.equal(auditPasswords([first,login('2','https://example.org','usuario','ABC')]).identicalGroups,1);
  assert.equal(auditPasswords([first,login('2','https://example.org','usuario','XYZ')]).conflictGroups,1);
});
test('mesma senha em contas diferentes é reutilização, não exclusão automática',()=>{
  const first=login('1','https://example.org','usuario','ABC');
  const incoming=row('https://outro.org','outra','ABC');
  assert.equal(browserPasswordReused(incoming,[first]),true);
  assert.equal(auditPasswords([first,login('2','https://outro.org','outra','ABC')]).reusedGroups.length,1);
});
test('planejamento ignora duplicata idêntica mesmo com substituição permitida',()=>{
  const first=login('a','https://example.org','usuario','ABC');
  assert.equal(planBrowserImport([row('https://example.org/login','usuario','ABC')],[first],true).skipped,1);
  const conflict=planBrowserImport([row('https://example.org/login','usuario','NEW')],[first],true);
  assert.equal(conflict.replaced,1);assert.equal(conflict.operations[0].item.id,'a');
});
test('não exclui cópias existentes sem confirmação explícita',()=>{
  const ui=readFileSync('src/components/PasswordPanel.tsx','utf8');
  assert.match(ui,/Excluir esta cópia/);
  const page=readFileSync('src/app/page.tsx','utf8');
  assert.match(page,/Excluir “\$\{item.title\}”\?/);
  assert.match(page,/section==='passwords'/);
  assert.match(page,/section==='security'/);
});
test('corrige Turbopack: diretiva use client é primeira expressão em crypto-client',()=>{
  const code=readFileSync('src/lib/crypto-client.ts','utf8');
  assert.match(code,/^'use client';\s*import/);
  assert.doesNotMatch(code,/^import [^\n]+\n'use client'/);
});

test('resumo de reutilizações não contém o segredo e agrega contas/sites',()=>{
  const entries=[login('1','https://www.example.org/login','a','SENHA_TESTE'),login('2','https://example.org/conta','b','SENHA_TESTE'),login('3','https://outro.org/','c','SENHA_TESTE')];
  const summary=summarizeReusedPasswords(entries);
  assert.deepEqual(summary,{records:3,accounts:3,sites:2,preview:['example.org','outro.org'],hiddenSites:0});
  assert.doesNotMatch(JSON.stringify(summary),/SENHA_TESTE/);
});
test('reutilizações agrupadas por tamanho e interface não exibe lista gigante por padrão',()=>{
  const rows=[login('1','https://a.com','a','X'),login('2','https://b.com','b','X'),login('3','https://a.com','c','Y'),login('4','https://b.com','d','Y'),login('5','https://c.com','e','Y')];
  assert.deepEqual(auditPasswords(rows).reusedGroups.map(g=>g.length),[3,2]);
  const ui=readFileSync('src/components/PasswordPanel.tsx','utf8');
  assert.match(ui,/className="reuseGroup"/);
  assert.match(ui,/group\.slice\(0,visible\)/);
  assert.match(ui,/onOpen\(entry\)/);
  assert.doesNotMatch(ui,/group\.map\(it=>it\.title\)\.join/);
});
