import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupByService,isServiceGroupExpanded,filterRecords,listRecordProjects,recordWithProject,getRecordProject} from '../src/lib/record-view.ts';
import {defaultOnlineSettings,validateOnlineSettings,createVault,generateRecoveryCode,encryptOnlineSettings,decryptOnlineSettings} from '../src/lib/crypto-client.ts';

test('agrupa por serviço, preserva nomes completos e registra sem serviço',()=>{
  const long='API_FOOTBALL_SHOW_INTERNATIONAL_TOO_LONG_TO_FIT';
  const items=[{title:long,service:'API Football'},{title:'GITHUB_TOKEN',service:'GitHub'},
    {title:'API_FOOTBALL_KEY',service:'API Football'}, {title:'Legado',service:' '}];
  const groups=groupByService(items);
  assert.equal(groups.length,3);
  assert.deepEqual(groups.map(([service,rows])=>[service,rows.length]),[
    ['API Football',2],['GitHub',1],['Sem serviço',1],
  ]);
  assert.equal(groups[0][1][0].title,long);
  assert.equal(items.length,4);
});

test('por padrão primeiro grupo aberto; busca expande os demais; override pode recolher',()=>{
  assert.equal(isServiceGroupExpanded('GitHub',0,{},false),true);
  assert.equal(isServiceGroupExpanded('MongoDB',1,{},false),false);
  assert.equal(isServiceGroupExpanded('MongoDB',1,{},true),true);
  assert.equal(isServiceGroupExpanded('MongoDB',1,{'MongoDB':false},true),false);
  assert.equal(isServiceGroupExpanded('GitHub',0,{'GitHub':false},false),false);
});

test('modo compacto é padrão para novas preferências e admite cartões/tabela legados',()=>{
  assert.equal(defaultOnlineSettings.view,'compact');
  assert.deepEqual(validateOnlineSettings({...defaultOnlineSettings,view:'cards'}),{...defaultOnlineSettings,view:'cards'});
  assert.deepEqual(validateOnlineSettings({...defaultOnlineSettings,view:'table'}),{...defaultOnlineSettings,view:'table'});
  const selected=validateOnlineSettings({...defaultOnlineSettings,view:'cards',viewSelection:'explicit'});
  assert.equal(selected.viewSelection,'explicit');
  assert.throws(()=>validateOnlineSettings({...defaultOnlineSettings,view:'invalid'}),/inválidas/);
  assert.throws(()=>validateOnlineSettings({...defaultOnlineSettings,viewSelection:'other'}),/inválidas/);
});

test('a seleção compacta é cifrada sem mudar versão nem formato das configurações',async()=>{
  const {key}=await createVault('senha-ficticia-123456',generateRecoveryCode());
  const chosen={...defaultOnlineSettings,view:'compact',viewSelection:'explicit',projects:['Projeto Exemplo']};
  const sealed=await encryptOnlineSettings(key,chosen);
  assert.equal(sealed.data.includes('Projeto Exemplo'),false);
  assert.deepEqual(await decryptOnlineSettings(key,sealed),chosen);
});

test('favoritos e filtro por projeto funcionam com registros antigos e novos',()=>{
  const items=[
    {title:'GITHUB_TOKEN',category:'token',account:'Antigo',service:'GitHub',secret:'FICTICIO',favorite:true,updatedAt:'2026-01-01'},
    {title:'CFG_ENABLED',category:'config',account:'',project:'Novo',service:'App',secret:'FICTICIO',updatedAt:'2026-01-02'},
    {title:'Sem projeto',category:'note',account:'',service:'Outros',secret:'FICTICIO',updatedAt:'2026-01-03'},
  ];
  const base={category:'all',service:'all',project:'all',favoritesOnly:false,search:''};
  assert.deepEqual(filterRecords(items,base).map(it=>it.title),['GITHUB_TOKEN','Sem projeto','CFG_ENABLED']);
  assert.deepEqual(filterRecords(items,{...base,favoritesOnly:true}).map(it=>it.title),['GITHUB_TOKEN']);
  assert.deepEqual(filterRecords(items,{...base,project:'Novo'}).map(it=>it.title),['CFG_ENABLED']);
  assert.deepEqual(filterRecords(items,{...base,project:'Antigo'}).map(it=>it.title),['GITHUB_TOKEN']);
  assert.deepEqual(filterRecords(items,{...base,project:'__none__'}).map(it=>it.title),['Sem projeto']);
  assert.deepEqual(filterRecords(items,{...base,category:'config'}).map(it=>it.title),['CFG_ENABLED']);
  assert.deepEqual(filterRecords(items,{...base,search:'enabled'}).map(it=>it.title),['CFG_ENABLED']);
  assert.deepEqual(listRecordProjects(items,['Novo','novo','Projeto extra']),['Antigo','Novo','Projeto extra']);
  assert.equal(getRecordProject(items[0]),'Antigo');
});

test('movimentação em lote mantém demais campos, não altera original e suporta remover projeto',()=>{
  const original={id:'x',title:'TOKEN',category:'token',account:'Legado',secret:'FICTICIO',favorite:true,updatedAt:'2026-01-01'};
  const moved=recordWithProject(original,'Projeto Novo');
  assert.equal(moved.project,'Projeto Novo');
  assert.equal(moved.account,'Projeto Novo');
  assert.equal(moved.secret,original.secret);
  assert.equal(moved.favorite,true);
  assert.equal(original.project,undefined);
  assert.equal(getRecordProject(recordWithProject(moved,' ')),'');
  assert.throws(()=>recordWithProject(original,'a'.repeat(61)),/60/);
});

test('lista organiza favoritos sem criar metadados de segredos no servidor',async()=>{
  const {key}=await createVault('SenhaDeTeste123',generateRecoveryCode());
  const entry={id:'b4f2af42-9776-4c0f-91cb-a5b304001735',title:'CHAVE_TESTE',category:'config',favorite:true,
    account:'Projeto',project:'Projeto',service:'Serviço',secret:'NAO_REAL',url:'',notes:'',updatedAt:'2026-11-04T00:00:00Z'};
  const {encryptItem,decryptItem}=await import('../src/lib/crypto-client.ts');
  const sealed=await encryptItem(key,entry);
  assert.ok(!JSON.stringify(sealed).includes('CHAVE_TESTE'));
  assert.ok(!JSON.stringify(sealed).includes('favorite'));
  assert.deepEqual(await decryptItem(key,sealed),entry);
});

test('interface 0.8.0 apresenta favoritos, filtro por projeto e lote com confirmação',()=>{
  const page=readFileSync('src/app/page.tsx','utf8');
  assert.match(page,/Favoritos/);
  assert.match(page,/Filtrar por projeto/);
  assert.match(page,/Selecionar filtrados/);
  assert.match(page,/bulkDelete\(/);
  assert.match(page,/bulkMove\(/);
  assert.match(page,/confirm\(`Excluir/);
  assert.match(page,/itemFavorite\(item\)/);
  assert.match(page,/getRecordProject/);
});
