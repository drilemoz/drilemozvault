import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseEnvText,detectService,detectCategory,isDuplicateEnv,MAX_ENV_SIZE,MAX_ENV_ENTRIES} from '../src/lib/env-import.ts';

// Arquivo inventado com os mesmos NOMES e grupos do formato AL Sistemas.
// Nunca usar valores obtidos de uploads reais como fixtures.
const fakeEnv = `# AL Sistemas — backup de Integrações e APIs
# Segredos fictícios
MONGO_URI="mongodb+srv://exemplo:senha-ficticia@cluster.exemplo.mongodb.net"
MONGO_DB_NAME=exemplo_db
GITHUB_TOKEN=EXEMPLO-GITHUB
CF_API_TOKEN=EXEMPLO-CF
CF_ACCOUNT_ID=ID-EXEMPLO
CF_R2_ACCESS_KEY_ID=EXEMPLO-R2-ID
CF_R2_SECRET_ACCESS_KEY=EXEMPLO-R2-SEGREDO
CF_R2_BUCKET=exemplo
CF_R2_PUBLIC_URL=https://example.invalid
CF_R2_ENDPOINT=https://example.invalid
RENDER_API_KEY=EXEMPLO-RENDER
VERCEL_TOKEN=EXEMPLO-VERCEL
GEMINI_API_KEY=EXEMPLO-GEMINI
OPENROUTER_API_KEY=EXEMPLO-OPENROUTER
API_NINJAS_KEY=EXEMPLO-NINJAS
API_NINJAS_TRANSLATE_PT_BR=true
API_FOOTBALL_KEY=EXEMPLO-FUTEBOL
API_FOOTBALL_LEAGUES=71,72
API_FOOTBALL_MAX_MATCHES=10
API_FOOTBALL_LIVE_CACHE_SECONDS=300
API_FOOTBALL_SHOW_INTERNATIONAL=true`;

test('organiza 21 variáveis em 9 fornecedores sem compartilhar dados',()=>{
  const result=parseEnvText(fakeEnv);
  assert.equal(result.entries.length,21);
  assert.equal(new Set(result.entries.map(e=>e.service)).size,9);
  assert.equal(result.projectHint,'AL Sistemas');
  assert.equal(result.entries.find(x=>x.name==='CF_R2_BUCKET')?.service,'Cloudflare / R2');
  assert.equal(result.entries.find(x=>x.name==='API_FOOTBALL_SHOW_INTERNATIONAL')?.category,'config');
  assert.equal(result.entries.find(x=>x.name==='GITHUB_TOKEN')?.category,'token');
  assert.equal(result.entries.find(x=>x.name==='MONGO_URI')?.category,'login');
  assert.equal(result.entries.find(x=>x.name==='MONGO_URI')?.service,'MongoDB');
});

test('diferencia Cloudinary de Cloudflare e mantém serviços desconhecidos como Outros',()=>{
  assert.equal(detectService('CLOUDINARY_API_SECRET'),'Cloudinary');
  assert.equal(detectService('CF_R2_SECRET_ACCESS_KEY'),'Cloudflare / R2');
  assert.equal(detectService('GITHUB_TOKEN'),'GitHub');
  assert.equal(detectService('NOME_DESCONHECIDO'),'Outros');
  assert.equal(detectCategory('CF_R2_SECRET_ACCESS_KEY'),'token');
  assert.equal(detectCategory('CF_R2_BUCKET'),'config');
  assert.equal(detectCategory('API_FOOTBALL_MAX_MATCHES'),'config');
  assert.equal(detectCategory('MONGO_DB_NAME'),'config');
});

test('env padrão, export, aspas, comentários, CRLF e sinal de igual dentro do valor',()=>{
  const result=parseEnvText(`\uFEFF# Projeto: Meu Projeto\r\nexport GITHUB_TOKEN="FICTICIO=123 # nao comentario" # texto\r\nAPI_KEY=EXEMPLO_1=EXEMPLO_2 # fim\r\nURL='https://example.invalid?a=b'\r\n# comentário\r\n`);
  assert.equal(result.entries.length,3);
  assert.equal(result.projectHint,'Meu Projeto');
  assert.equal(result.entries[0].value,'FICTICIO=123 # nao comentario');
  assert.equal(result.entries[1].value,'EXEMPLO_1=EXEMPLO_2');
  assert.equal(result.entries[2].value,'https://example.invalid?a=b');
});

test('ignora valores vazios, linhas inválidas e nomes duplicados sem sobrescrever',()=>{
  const result=parseEnvText('FOO=EXEMPLO\nfoo=SEGUNDO\nEMPTY=\nINVALID TEXT\nBAD="sem-fechamento');
  assert.equal(result.entries.length,1);
  assert.equal(result.entries[0].value,'EXEMPLO');
  assert.equal(result.duplicateNames,1);
  assert.equal(result.skippedLines,3);
});

test('detecta duplicata somente no mesmo projeto; mantém projetos independentes',()=>{
  const old=[{title:'GITHUB_TOKEN',project:'Projeto A'},{title:'MONGO_URI',account:'Legado'}];
  assert.equal(isDuplicateEnv('github_token','projeto a',old),true);
  assert.equal(isDuplicateEnv('GITHUB_TOKEN','Projeto B',old),false);
  assert.equal(isDuplicateEnv('MONGO_URI','Legado',old),true);
});

test('aplica limites de tamanho e não aceita texto sem variáveis válidas',()=>{
  assert.throws(()=>parseEnvText('A='+ 'X'.repeat(MAX_ENV_SIZE)),/128 KiB/);
  assert.throws(()=>parseEnvText('TOKEN="sem-fechamento'),/Nenhuma variável/);
  const many=Array.from({length:MAX_ENV_ENTRIES+1},(_,i)=>`VAR_${i}=FICTICIO`).join('\n');
  assert.throws(()=>parseEnvText(many),/Máximo/);
  assert.throws(()=>parseEnvText('VAR=\0INVALIDO'),/inválido/);
});

test('interface usa importação local separada de backup e mostra campos de copiar/visualizar',()=>{
  const page=readFileSync('src/app/page.tsx','utf8');
  const dialog=readFileSync('src/components/EnvImportDialog.tsx','utf8');
  assert.match(page,/Importar ENV/);
  assert.match(page,/Abrir configurações/);
  assert.doesNotMatch(page,/COFRE PESSOAL/);
  assert.doesNotMatch(page,/Seus segredos, <em>/);
  assert.doesNotMatch(page,/URL \(opcional\)/);
  assert.match(page,/onImport=\{importEnvEntries\}/);
  assert.match(page,/Mostrar valor/);
  assert.match(page,/copySecret\(editor.secret\)/);
  assert.match(dialog,/parseEnvText\(/);
  assert.match(dialog,/findEnvDuplicate\(/);
  assert.match(dialog,/Prévia sem valores/);
  assert.match(dialog,/onImport\(selected.map/);
  assert.doesNotMatch(dialog,/localStorage|sessionStorage/);
});
