import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {parseAtlasEnv} from '../src/lib/bootstrap-env.ts';

const fixtureUri = 'mongodb+srv://EXEMPLO:VALOR_FICTICIO@cluster.exemplo.mongodb.net/?retryWrites=true&w=majority';

test('importa formato Atlas .env.txt com comentários, aspas e credenciais separadas ignoradas', () => {
  const input = `# Exemplo totalmente fictício\nMONGODB_USERNAME="EXEMPLO"\nMONGODB_PASSWORD="VALOR_FICTICIO"\nMONGODB_URI="${fixtureUri}"\n`;
  assert.deepEqual(parseAtlasEnv(input), {mongoUri:fixtureUri});
});

test('aceita export, BOM, CRLF e nome de banco explícito', () => {
  const input = `\uFEFF# fictício\r\nexport MONGODB_URI='${fixtureUri}'\r\nMONGODB_DB=drilemoz_vault\r\n`;
  assert.deepEqual(parseAtlasEnv(input), {mongoUri:fixtureUri,database:'drilemoz_vault'});
});

test('ignora dados estranhos e preserva query string com =', () => {
  const parsed = parseAtlasEnv(`NEXT_PUBLIC_TEST=abc\nMONGODB_URI=${fixtureUri}\nSESSION_SECRET=EXEMPLO\n`);
  assert.equal(parsed.mongoUri,fixtureUri);
  assert.deepEqual(Object.keys(parsed),['mongoUri']);
});

test('rejeita URI ausente, duplicatas e conteúdo de outro tipo', () => {
  assert.throws(()=>parseAtlasEnv('MONGODB_USERNAME="abc"\nMONGODB_PASSWORD="123"'),/MONGODB_URI/);
  assert.throws(()=>parseAtlasEnv(`MONGODB_URI=${fixtureUri}\nMONGODB_URI=${fixtureUri}`),/duplicada/);
  assert.throws(()=>parseAtlasEnv('MONGODB_URI=not-a-mongo-uri'),/formato/);
});

test('rejeita aspas quebradas, banco proibido e arquivo acima do limite', () => {
  assert.throws(()=>parseAtlasEnv('MONGODB_URI="mongo+srv://sem-fecho'),/aspas/);
  assert.throws(()=>parseAtlasEnv(`MONGODB_URI=${fixtureUri}\nMONGODB_DB=admin`),/nome de banco/);
  assert.throws(()=>parseAtlasEnv(`MONGODB_URI=${fixtureUri}\n${'#'.repeat(128*1024)}`),/128 KiB/);
});

test('interface disponibiliza importar ENV, colar, limpar e mostrar nos dois campos de bootstrap', () => {
  const page=readFileSync(new URL('../src/app/page.tsx', import.meta.url),'utf8');
  assert.match(page,/function BootstrapSecretField\(/);
  assert.equal((page.match(/<BootstrapSecretField\s+label=/g)||[]).length,3); // Assistente, MongoDB e reautorização
  assert.match(page,/>Importar ENV</);
  assert.match(page,/navigator\.clipboard\.readText\(\)/);
  assert.match(page,/>Colar</);
  assert.match(page,/>Limpar</);
  assert.match(page, /\{visible\?'Ocultar':'Mostrar'\}/);
  assert.doesNotMatch(page,/localStorage\.setItem|sessionStorage\.setItem/);
});
