import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupByService,isServiceGroupExpanded} from '../src/lib/record-view.ts';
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
