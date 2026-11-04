import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseEnvText,detectService} from '../src/lib/env-import.ts';
import {planEnvImport,decodeEnvBundle,encodeEnvBundle,findEnvDuplicate,envGroupTitle} from '../src/lib/env-bundles.ts';
import {createVault,generateRecoveryCode,encryptItem,decryptItem} from '../src/lib/crypto-client.ts';

const env=`# Projeto: Exemplo
CF_API_TOKEN=CHAVE-FICTICIA-123
CF_R2_BUCKET=ficticio
GITHUB_TOKEN=TOKEN-FICTICIO-123
GITHUB_REPOSITORY=conta/exemplo`;
const entries=parseEnvText(env).entries;

test('reconhece fornecedores novos e variáveis de frontend sem confundir Cloudinary',()=>{
  assert.equal(detectService('VITE_SUPABASE_URL'),'Supabase');
  assert.equal(detectService('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME'),'Cloudinary');
  assert.equal(detectService('GITLAB_TOKEN'),'GitLab');
  assert.equal(detectService('HF_TOKEN'),'Hugging Face');
  assert.equal(detectService('STRIPE_SECRET_KEY'),'Stripe');
  assert.equal(detectService('RENDER_API_KEY'),'Render');
});

test('modo individual preserva um registro por variável e mantém projeto',()=>{
  const result=planEnvImport(entries,'Exemplo',[],'individual',false);
  assert.equal(result.created,4);
  assert.equal(result.updated,0);
  assert.equal(result.included,4);
  assert.equal(result.operations[0].item.title,'CF_API_TOKEN');
  assert.equal(result.operations[0].item.project,'Exemplo');
  assert.equal(result.operations[0].item.secret,'CHAVE-FICTICIA-123');
});

test('modo agrupado cria um registro por serviço, com valores individuais',()=>{
  const plan=planEnvImport(entries,'Exemplo',[],'grouped',false);
  assert.equal(plan.created,2);
  assert.equal(plan.included,4);
  assert.equal(plan.operations.every(o=>o.type==='create'),true);
  const cf=plan.operations.find(o=>o.item.service==='Cloudflare / R2').item;
  assert.equal(cf.title,envGroupTitle('Cloudflare / R2'));
  assert.deepEqual(decodeEnvBundle(cf.secret).entries.map(x=>x.name),['CF_API_TOKEN','CF_R2_BUCKET']);
  assert.equal(decodeEnvBundle(cf.secret).entries[0].value,'CHAVE-FICTICIA-123');
});

test('reconhece duplicatas dentro de grupos, evita sobrescrita por padrão e mescla novas entradas',()=>{
  const original=planEnvImport(entries.slice(0,1),'Exemplo',[],'grouped',false).operations[0].item;
  assert.equal(findEnvDuplicate('cf_api_token','exemplo',[original]).id,original.id);
  const plan=planEnvImport(entries,'Exemplo',[original],'grouped',false);
  assert.equal(plan.skipped,1);
  assert.equal(plan.included,3);
  assert.equal(plan.created,1);
  assert.equal(plan.updated,1);
  const updated=plan.operations.find(o=>o.type==='update').item;
  assert.equal(updated.id,original.id);
  assert.deepEqual(decodeEnvBundle(updated.secret).entries.map(e=>e.name),['CF_API_TOKEN','CF_R2_BUCKET']);
  assert.equal(decodeEnvBundle(updated.secret).entries[0].value,'CHAVE-FICTICIA-123');
});

test('substituição explícita atualiza somente a variável selecionada, mantém ID e demais valores',()=>{
  const original=planEnvImport(entries.slice(0,2),'Exemplo',[],'grouped',false).operations[0].item;
  const changed=[{...entries[0],value:'OUTRO-VALOR-DE-TESTE'}];
  const plan=planEnvImport(changed,'Exemplo',[original],'grouped',true);
  assert.equal(plan.replaced,1);
  assert.equal(plan.updated,1);
  assert.equal(plan.created,0);
  const changedBundle=decodeEnvBundle(plan.operations[0].item.secret);
  assert.equal(changedBundle.entries[0].value,'OUTRO-VALOR-DE-TESTE');
  assert.equal(changedBundle.entries[1].value,'ficticio');
  assert.equal(plan.operations[0].item.id,original.id);
  const unchanged=planEnvImport(changed,'Exemplo',[original],'grouped',false);
  assert.equal(unchanged.operations.length,0);
  assert.equal(unchanged.skipped,1);
});

test('variável existente individual não é duplicada em grupos e permanece com o mesmo ID se substituída',()=>{
  const individual=planEnvImport(entries.slice(0,1),'Exemplo',[],'individual',false).operations[0].item;
  const grouped=planEnvImport(entries,'Exemplo',[individual],'grouped',false);
  assert.equal(grouped.skipped,1);
  assert.equal(grouped.created,2);
  const replaced=planEnvImport([{...entries[0],value:'NOVO-FICTICIO'}],'Exemplo',[individual],'grouped',true);
  assert.equal(replaced.operations[0].type,'update');
  assert.equal(replaced.operations[0].item.id,individual.id);
});

test('grupos rejeitam conteúdo inválido e tamanho excessivo antes de salvar',()=>{
  assert.equal(decodeEnvBundle('um-segredo-comum'),null);
  assert.equal(decodeEnvBundle('{"kind":"outro","entries":[]}'),null);
  assert.throws(()=>encodeEnvBundle([{name:'INVALID NAME',value:'x',category:'api'}]),/inválido/);
  const huge=Array.from({length:5},(_,i)=>({name:`EXEMPLO_${i}`,value:'X'.repeat(3100),service:'Serviço',category:'config'}));
  assert.throws(()=>planEnvImport(huge,'Projeto',[],'grouped',false),/12 KiB/);
  assert.equal(planEnvImport(huge,'Projeto',[],'individual',false).created,5);
});

test('grupo é criptografado com AES-GCM e lido pelos métodos e backups atuais',async()=>{
  const group=planEnvImport(entries,'Exemplo',[],'grouped',false).operations[0].item;
  const {key}=await createVault('SenhaFicticia10',generateRecoveryCode());
  const sealed=await encryptItem(key,group);
  assert.equal(JSON.stringify(sealed).includes('CHAVE-FICTICIA-123'),false);
  assert.deepEqual(await decryptItem(key,sealed),group);
  assert.deepEqual(decodeEnvBundle((await decryptItem(key,sealed)).secret)?.entries.map(e=>e.name),['CF_API_TOKEN','CF_R2_BUCKET']);
});

test('interface oferece modo agrupado, revisão de duplicatas e controle individual do segredo',()=>{
  const page=readFileSync('src/app/page.tsx','utf8');
  const dialog=readFileSync('src/components/EnvImportDialog.tsx','utf8');
  assert.match(dialog,/Um registro por serviço/);
  assert.match(dialog,/Permitir selecionar duplicatas/);
  assert.match(dialog,/replacing.length/);
  assert.match(page,/quickEnvEntry/);
  assert.match(page,/Salvar grupo cifrado/);
  assert.match(page,/planEnvImport/);
  assert.doesNotMatch(dialog,/sessionStorage|localStorage/);
});

test('busca e filtros encontram nomes e tipos dentro dos grupos sem pesquisar valores',async()=>{
  const {filterRecords}=await import('../src/lib/record-view.ts');
  const item=planEnvImport(entries,'Exemplo',[],'grouped',false).operations.find(o=>o.item.service==='Cloudflare / R2').item;
  const filters={category:'all',service:'all',project:'all',favoritesOnly:false,search:''};
  assert.equal(filterRecords([item],{...filters,search:'CF_R2_BUCKET'}).length,1);
  assert.equal(filterRecords([item],{...filters,category:'token'}).length,1);
  assert.equal(filterRecords([item],{...filters,category:'config'}).length,1);
  assert.equal(filterRecords([item],{...filters,search:'CHAVE-FICTICIA-123'}).length,0);
});
