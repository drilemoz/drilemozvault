import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseBrowserPasswords,planBrowserImport,findBrowserDuplicate,readCsv,MAX_CSV_BYTES} from '../src/lib/browser-passwords.ts';
import {isValidEmail,emailOptions,normalizeCatalog} from '../src/lib/email-catalog.ts';
import {planEnvImport,decodeEnvBundle} from '../src/lib/env-bundles.ts';

const chrome='name,url,username,password,note\nGitHub,https://github.com/login,teste@exemplo.com,SENHA-FICTICIA,"observação, com vírgula"\n';
test('importa Chrome e Edge, inclusive observações com vírgulas, sem expor senha na prévia',()=>{
  const data=parseBrowserPasswords(chrome);
  assert.equal(data.rows.length,1);
  assert.equal(data.rows[0].email,'teste@exemplo.com');
  assert.equal(data.rows[0].service,'github.com');
  assert.equal(data.rows[0].notes,'observação, com vírgula');
  const plan=planBrowserImport(data.rows,[],false);
  assert.equal(plan.created,1);
  assert.equal(plan.operations[0].item.category,'login');
  assert.equal(plan.operations[0].item.loginUsername,'teste@exemplo.com');
});
test('importa exportação Firefox com cabeçalhos adicionais',()=>{
  const f='url,username,password,httpRealm,formActionOrigin,guid,timeCreated\nhttps://exemplo.com/a,apelido,abc123,,,,\n';
  const data=parseBrowserPasswords(f);
  assert.equal(data.rows[0].title,'exemplo.com');
  assert.equal(data.rows[0].email,'');
  assert.equal(data.rows[0].loginUsername,'apelido');
});
test('importa Safari/Senhas Apple com títulos, colunas em maiúsculas e BOM',()=>{
  const f='\uFEFFTitle,URL,Username,Password,Notes\nSite Teste,https://exemplo.com/login,teste@exemplo.com,FICTICIO,\n';
  assert.equal(parseBrowserPasswords(f).rows[0].title,'Site Teste');
});
test('preserva espaços iniciais e finais das senhas CSV',()=>{
  const csv='name,url,username,password\nTeste,https://exemplo.com,a@exemplo.com,"  senha fictícia  "\n';
  const rows=parseBrowserPasswords(csv).rows;
  assert.equal(rows[0].password,'  senha fictícia  ');
});
test('suporta aspas duplicadas, campos multilinha e delimitador ponto e vírgula',()=>{
  const csv='name;url;username;password;note\r\n"Meu ""site""";https://exemplo.com;a@exemplo.com;demo;"linha 1\nlinha 2"\r\n';
  const row=parseBrowserPasswords(csv).rows[0];
  assert.equal(row.title,'Meu "site"');
  assert.equal(row.notes,'linha 1\nlinha 2');
  assert.deepEqual(readCsv('a,b\r\nc,d'),[['a','b'],['c','d']]);
});
test('rejeita CSV inválido, formato arbitrário, NUL, arquivo acima do limite e URL perigosa',()=>{
  assert.throws(()=>parseBrowserPasswords('a,b,c\n1,2,3'),/Formato/);
  assert.throws(()=>parseBrowserPasswords('url,username,password\n"https://exemplo.com,a,b'),/aspas/);
  assert.throws(()=>parseBrowserPasswords('url,username,password\nhttps://a.com,b,c\0'),/inválido/);
  assert.throws(()=>parseBrowserPasswords('x'.repeat(MAX_CSV_BYTES+1)),/2 MiB/);
  assert.throws(()=>parseBrowserPasswords('url,username,password\njavascript:alert(1),b,c'),/Nenhuma senha/);
});
test('não assume que apelido é e-mail e preserva registros existentes ao importar',()=>{
  const incoming=parseBrowserPasswords('name,url,username,password\nConta,https://exemplo.com/login,apelido,DEMO\n').rows;
  assert.equal(incoming[0].email,'');
  const first=planBrowserImport(incoming,[],false).operations[0].item;
  assert.equal(findBrowserDuplicate(incoming[0],[first]).id,first.id);
  assert.equal(planBrowserImport(incoming,[first],false).skipped,1);
  const updated=planBrowserImport([{...incoming[0],password:'NOVA-FICTICIA'}],[first],true);
  assert.equal(updated.replaced,1);
  assert.equal(updated.operations[0].item.id,first.id);
  assert.equal(updated.operations[0].item.secret,'NOVA-FICTICIA');
});
test('não sobrescreve silenciosamente a mesma conta repetida dentro do CSV',()=>{
  const csv='name,url,username,password\nA,https://exemplo.com/login,a@exemplo.com,DEMO\nB,https://exemplo.com/login,a@exemplo.com,DEMO2\n';
  const plan=planBrowserImport(parseBrowserPasswords(csv).rows,[],false);
  assert.equal(plan.created,1);
  assert.equal(plan.skipped,1);
});
test('enforça limite de 500 registros antes de executar operações',()=>{
  const old=Array.from({length:500},(_,i)=>({id:`row-${i}`,category:'note',title:`Nota${i}`,account:'',secret:'a',url:'',notes:'',updatedAt:''}));
  assert.throws(()=>planBrowserImport(parseBrowserPasswords(chrome).rows,old,false),/Capacidade/);
});
test('valida, normaliza e agrupa e-mails sem duplicatas',()=>{
  assert.equal(isValidEmail('Pessoa@Exemplo.com'),true);
  assert.equal(isValidEmail('abc@@exemplo.com'),false);
  assert.equal(isValidEmail(' pessoa @exemplo.com '),false);
  assert.deepEqual(normalizeCatalog([{email:'Pessoa@Exemplo.COM',label:' Pessoal '}]),[{email:'pessoa@exemplo.com',label:'Pessoal'}]);
  assert.throws(()=>normalizeCatalog([{email:'a@e.com',label:''},{email:'A@e.com',label:''}]),/duplicados/);
  assert.deepEqual(emailOptions([{email:'a@e.com',label:''}],['B@E.COM','a@e.com']),['a@e.com','b@e.com']);
});
test('ENV suporta vínculo de e-mail por variável, inclusive dentro do grupo',()=>{
  const values=[{name:'GITHUB_TOKEN',value:'FICTICIO',service:'GitHub',category:'token',email:'projetos@exemplo.com'},
    {name:'GITHUB_REPO',value:'TESTE',service:'GitHub',category:'config',email:'pessoal@exemplo.com'}];
  const plan=planEnvImport(values,'Projeto',[],'grouped',false);
  assert.deepEqual(decodeEnvBundle(plan.operations[0].item.secret).entries.map(e=>e.email),['projetos@exemplo.com','pessoal@exemplo.com']);
  assert.equal(planEnvImport(values,'Projeto',[],'individual',false).operations[0].item.email,'projetos@exemplo.com');
  const original=plan.operations[0].item;
  const changed=planEnvImport([{...values[0],value:'NOVO',email:'novo@exemplo.com'}],'Projeto',[original],'grouped',true);
  const group=decodeEnvBundle(changed.operations[0].item.secret);
  assert.equal(group.entries[0].email,'novo@exemplo.com');
  assert.equal(group.entries[1].email,'pessoal@exemplo.com');
  assert.throws(()=>planEnvImport([{...values[0],email:'não-email'}],'Projeto',[],'grouped',false),/E-mail/);
});
test('busca encontra e-mail dentro do pacote ENV sem pesquisar segredo',async()=>{
  const values=[{name:'API_TOKEN',value:'SEGREDO-SOMENTE-TESTE',service:'API',category:'token',email:'projetos@exemplo.com'}];
  const item=planEnvImport(values,'Projeto',[],'grouped',false).operations[0].item;
  const {filterRecords}=await import('../src/lib/record-view.ts');
  const base={category:'all',service:'all',project:'all',favoritesOnly:false,search:'projetos@exemplo.com'};
  assert.equal(filterRecords([item],base).length,1);
  assert.equal(filterRecords([item],{...base,search:'SEGREDO-SOMENTE-TESTE'}).length,0);
});
test('interfaces oferecem cadastro em CSV, ENV, API, manual e catálogo sem armazenar senhas brutas',()=>{
  const page=readFileSync('src/app/page.tsx','utf8');
  const csv=readFileSync('src/components/BrowserPasswordImportDialog.tsx','utf8');
  const api=readFileSync('src/components/ApiKeyWizard.tsx','utf8');
  const env=readFileSync('src/components/EnvImportDialog.tsx','utf8');
  assert.match(page,/Meus e-mails/);
  assert.match(readFileSync('src/components/PasswordPanel.tsx','utf8'),/Importar CSV/);
  assert.match(page,/importBrowserEntries/);
  assert.match(page,/EmailField/);
  assert.match(csv,/onRegisterEmail/);
  assert.match(api,/EmailField/);
  assert.match(env,/E-mail de/);
  assert.doesNotMatch(csv,/localStorage|sessionStorage|console\.log/);
});
