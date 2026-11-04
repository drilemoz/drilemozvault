import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateRestoreInput,replaceVaultFromBackup} from '../src/lib/restore-backup.ts';

const sealed={id:'a0000000-0000-4000-8000-000000000001',iv:'AAAAAAAAAAAAAAAA',data:'AAAAAAAAAAAAAAAABBBBBBBB'};
const settings={iv:'AAAAAAAAAAAAAAAA',data:'BBBBBBBBBBBBBBBBBBBBBBBBBB'};
const brand={vaultName:'Backup',vaultDescription:'Backup seguro',accentColor:'#123456',logoImage:null,iconImage:null};
const input={confirmReplace:true,items:[sealed],settings,brand};

test('lote: exige confirmação, dados cifrados e IDs únicos; valida imagens antes de apagar',()=>{
  assert.deepEqual(validateRestoreInput(input),input);
  assert.throws(()=>validateRestoreInput({...input,confirmReplace:false}),/Confirmação/);
  assert.throws(()=>validateRestoreInput({...input,items:[sealed,sealed]}),/duplicados/);
  assert.throws(()=>validateRestoreInput({...input,items:[{...sealed,data:'TOKEN SECRET EM TEXTO' }]}),/cifrado/);
  assert.throws(()=>validateRestoreInput({...input,brand:{...brand,logoImage:'data:image/png;base64,AAAA'}}),/PNG inválido|Imagem/);
  assert.throws(()=>validateRestoreInput({...input,items:Array.from({length:501},(_,i)=>({...sealed,id:`${String(i).padStart(8,'0')}-0000-4000-8000-000000000001`}))}),/quantidade/);
});

test('a operação está sob withTransaction e limitada ao owner; não altera credenciais ou outros bancos',async()=>{
  const calls=[];
  const session={withTransaction:async callback=>{calls.push(['transaction']);await callback();},endSession:async()=>calls.push(['endSession'])};
  const db={client:{startSession:()=>session},collection:(name)=>({
    findOne:async query=>{calls.push([name,'findOne',query]);return {_id:'owner',sessionVersion:2};},
    deleteMany:async query=>calls.push([name,'deleteMany',query]),
    insertMany:async values=>calls.push([name,'insertMany',values]),
    updateOne:async (query,change)=>calls.push([name,'updateOne',query,change]),
  })};
  await replaceVaultFromBackup(db,2,validateRestoreInput(input));
  assert.equal(calls[0][0],'transaction');
  assert.equal(calls.at(-1)[0],'endSession');
  assert.deepEqual(calls.filter(row=>row[1]==='deleteMany').map(row=>row[0]),['entries']);
  assert.deepEqual(calls.filter(row=>row[1]==='deleteMany')[0][2],{ownerId:'owner'});
  assert.deepEqual(calls.filter(row=>row[1]==='insertMany')[0][2][0].ownerId,'owner');
  assert.deepEqual(calls.filter(row=>row[0]==='users'&&row[1]==='updateOne')[0][2],{_id:'owner'});
  assert.equal(calls.some(row=>JSON.stringify(row).includes('passwordHash')),false);
});

test('sessão obsoleta aborta antes de qualquer escrita; route usa same-origin e validação',async()=>{
  const calls=[];
  const session={withTransaction:async callback=>callback(),endSession:async()=>calls.push('closed')};
  const db={client:{startSession:()=>session},collection:()=>({findOne:async()=>({_id:'owner',sessionVersion:3}),deleteMany:async()=>calls.push('deleted')})};
  await assert.rejects(replaceVaultFromBackup(db,2,validateRestoreInput(input)),/Sessão expirada/);
  assert.deepEqual(calls,['closed']);
  const route=readFileSync('src/app/api/backup/restore/route.ts','utf8');
  assert.match(route,/await getSession\(\)/);
  assert.match(route,/await body\(req,12_000_000\)/);
  assert.match(route,/validateRestoreInput\(data\)/);
  assert.match(route,/replaceVaultFromBackup/);
});
