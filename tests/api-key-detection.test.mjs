import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {detectApiKey,apiRecordTitle} from '../src/lib/api-key-detection.ts';

const fake = (prefix, suffix='A'.repeat(36)) => `${prefix}${suffix}`;

test('identifica apenas prefixos específicos e não expõe o conteúdo colado',()=>{
  const samples = [
    [fake('github_pat_'),'GitHub'],[fake('ghp_'),'GitHub'],[fake('glpat-'),'GitLab'],
    [fake('sk-or-v1-'),'OpenRouter'],[fake('sk-ant-api03-'),'Anthropic'],
    [fake('sk-proj-'),'OpenAI'],[fake('gsk_'),'Groq'],[fake('hf_'),'Hugging Face'],
    [fake('sk_live_'),'Stripe'],[fake('sb_secret_'),'Supabase'],
    [`SG.${'A'.repeat(18)}.${'B'.repeat(30)}`,'SendGrid'],
    [`123456789:${'A'.repeat(40)}`,'Telegram'],
  ];
  for (const [secret,service] of samples){
    const result=detectApiKey(secret);
    assert.equal(result.status,'identified',service);
    assert.equal(result.service,service);
    assert.ok(!result.explanation.includes(secret));
  }
});

test('Google APIs, AWS e prefixo sk genérico não são atribuídos a provedores específicos',()=>{
  for(const key of [fake('AIza'),`AKIA${'A'.repeat(16)}`,fake('sk-')]){
    const result=detectApiKey(key);
    assert.equal(result.status,'possible');
    assert.equal(result.service,'');
  }
});

test('valores desconhecidos, vazios e prefixos parecidos não recebem identificação fictícia',()=>{
  for(const key of ['', 'minha-chave-qualquer','ghp_short','GITHUB_TOKEN',fake('sk-', '??'.repeat(20)),fake('SK-PROJ-')]){
    const result=detectApiKey(key);
    assert.equal(result.service,'');
    assert.notEqual(result.status,'identified');
  }
  assert.equal(apiRecordTitle('GitHub'),'GitHub · Chave de API');
  assert.equal(apiRecordTitle(''),'');
});

test('fluxo contém confirmação, nome de conta separado e reutiliza gravação cifrada',()=>{
  const wizard=readFileSync(new URL('../src/components/ApiKeyWizard.tsx',import.meta.url),'utf8');
  const page=readFileSync(new URL('../src/app/page.tsx',import.meta.url),'utf8');
  const types=readFileSync(new URL('../src/lib/types.ts',import.meta.url),'utf8');
  assert.match(wizard,/onSave\(\{/);
  assert.match(wizard,/accountName:accountName\.trim\(\)/);
  assert.match(wizard,/account:project\.trim\(\)/);
  assert.match(wizard,/step===4/);
  assert.match(page,/saveWizard/);
  assert.match(page,/await encryptItem\(key,record\)/);
  assert.match(types,/accountName\?: string/);
  assert.doesNotMatch(wizard,/localStorage|sessionStorage|console\.log/);
  assert.match(wizard,/consent:true/); // Verificação externa opcional exige consentimento. 
});
