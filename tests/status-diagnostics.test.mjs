import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { classifyStatusFailure } from '../src/lib/status-diagnostics.ts';

const config = { uri: 'mongodb+srv://usuario:EXEMPLO@cluster.exemplo.mongodb.net', database: 'vault_test' };

test('classifica ENV incompleta sem revelar valores', () => {
  assert.equal(classifyStatusFailure(new Error('qualquer'), { uri: undefined, database: 'vault_test' }), 'MONGODB_ENV_MISSING');
  assert.equal(classifyStatusFailure(new Error('qualquer'), { uri: config.uri, database: '' }), 'MONGODB_ENV_MISSING');
});

test('identifica URI malformada e falha de autenticação', () => {
  assert.equal(classifyStatusFailure(null, { ...config, uri: 'https://example.invalid' }), 'MONGODB_URI_FORMAT');
  assert.equal(classifyStatusFailure({ code: 18, name: 'MongoServerError' }, config), 'MONGODB_AUTH');
  assert.equal(classifyStatusFailure({ codeName: 'AuthenticationFailed' }, config), 'MONGODB_AUTH');
});

test('não promete identificar IP de rede a partir de falha de conexão', () => {
  assert.equal(classifyStatusFailure({ name: 'MongoServerSelectionError' }, config), 'MONGODB_CONNECTIVITY');
  assert.equal(classifyStatusFailure({ name: 'MongoNetworkTimeoutError' }, config), 'MONGODB_CONNECTIVITY');
});

test('causa desconhecida não vira dado sensível na resposta pública', () => {
  assert.equal(classifyStatusFailure(new Error('mongodb+srv://USUARIO:SENHA@cluster'), config), 'MONGODB_UNCLASSIFIED');
  const route = readFileSync(new URL('../src/app/api/status/route.ts', import.meta.url), 'utf8');
  assert.match(route, /reference=\$\{reference\} category=\$\{category\}/);
  assert.doesNotMatch(route, /console\.(?:error|warn|log)\((?:cause|error|e)\)/);
  assert.doesNotMatch(route, /return json\(\{[^}]*category/s);
});
