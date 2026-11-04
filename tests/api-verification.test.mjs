import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyApiKey} from '../src/lib/api-verification-server.ts';
import {findKeyDuplicates,appendVerificationHistory,verificationMeta,canonicalVerifier} from '../src/lib/api-verification.ts';

const fictitious='CHAVE-FICTICIA-NAO-FUNCIONAL';
const item=(id,secret)=>({id,title:`Registro ${id}`,category:'api',account:'',secret,service:'GitHub',url:'',notes:'',updatedAt:'2026-01-01T00:00:00Z'});
const mock=(status,body={},headers={})=> async(_url,opts)=>new Response(JSON.stringify(body),{status,headers});

test('verificadores somente em lista fechada: nomes de serviço não são URLs nem destinos customizados',()=>{
  assert.equal(canonicalVerifier('GitHub'),'GitHub');
  assert.equal(canonicalVerifier(' github '),'GitHub');
  assert.equal(canonicalVerifier('http://localhost:8080'),null);
  assert.equal(canonicalVerifier('GitHub/../../internal'),null);
});
test('GitHub: verificação autenticada retorna conta e escopos sanitizados e usa apenas endpoint oficial',async()=>{
  let called=0;
  const fetcher=async(url,opts)=>{
    called++;
    assert.equal(url,'https://api.github.com/user');
    assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');
    assert.equal(opts.headers.Authorization,`Bearer ${fictitious}`);
    return new Response(JSON.stringify({login:'conta-de-teste',email:'privado@exemplo.invalid',bio:fictitious}),{
      status:200,headers:{'x-oauth-scopes':'repo, read:user'}
    });
  };
  const r=await verifyApiKey('GitHub',fictitious,fetcher);
  assert.equal(called,1);
  assert.equal(r.status,'valid');assert.equal(r.accountSuggestion,'conta-de-teste');
  assert.deepEqual(r.scopes,['repo','read:user']);
  assert.ok(!JSON.stringify(r).includes(fictitious));
  assert.ok(!JSON.stringify(r).includes('privado@'));
});
test('GitLab, Hugging Face e OpenRouter retornam somente metadados permitidos',async()=>{
  const gl=await verifyApiKey('GitLab',fictitious,mock(200,{username:'teste'}));
  assert.equal(gl.accountSuggestion,'teste');
  const hf=await verifyApiKey('Hugging Face',fictitious,mock(200,{name:'usuário-teste',private_token:fictitious}));
  assert.equal(hf.accountSuggestion,'usuário-teste');
  const router=await verifyApiKey('OpenRouter',fictitious,mock(200,{data:{label:'Chave principal',expires_at:'2027-12-01T00:00:00Z',secret:fictitious}}));
  assert.equal(router.keyLabel,'Chave principal');assert.equal(router.expiresAt,'2027-12-01T00:00:00.000Z');
  assert.ok(!JSON.stringify(router).includes(fictitious));
});
test('Cloudflare interpreta status do token, expiração; OpenAI não inventa nome ou escopos',async()=>{
  const ok=await verifyApiKey('Cloudflare API Token',fictitious,mock(200,{success:true,result:{status:'active',expires_on:'2028-01-01T00:00:00Z'}}));
  assert.equal(ok.status,'valid');assert.equal(ok.expiresAt,'2028-01-01T00:00:00.000Z');
  const no=await verifyApiKey('Cloudflare API Token',fictitious,mock(200,{success:true,result:{status:'disabled'}}));
  assert.equal(no.status,'invalid');
  const ai=await verifyApiKey('OpenAI',fictitious,mock(200,{data:[{key:fictitious}]}));
  assert.equal(ai.status,'valid');assert.equal(ai.accountSuggestion,undefined);assert.equal(ai.scopes,undefined);
});
test('401 é inválida; 403, 429, 500 e erro de rede são inconclusivos; não expõe segredos',async()=>{
  for(const [code,status] of [[401,'invalid'],[403,'inconclusive'],[429,'inconclusive'],[500,'inconclusive']]){
    const got=await verifyApiKey('GitHub',fictitious,mock(code,{message:fictitious}));
    assert.equal(got.status,status);assert.ok(!JSON.stringify(got).includes(fictitious));
  }
  const network=await verifyApiKey('GitHub',fictitious,async()=>{throw new Error(fictitious);});
  assert.equal(network.status,'inconclusive');assert.ok(!JSON.stringify(network).includes(fictitious));
});
test('respostas gigantes ou inválidas são inconclusivas, sem persistir texto bruto',async()=>{
  const tooBig=await verifyApiKey('GitLab',fictitious,mock(200,{username:'a'.repeat(40_000)}));
  assert.equal(tooBig.status,'inconclusive');
  const wrong=await verifyApiKey('GitHub',fictitious,mock(200,{login:'email@privado\n'}));
  assert.equal(wrong.status,'inconclusive');
});
test('duplicata exata é encontrada localmente inclusive dentro de ENV; nenhuma chave é retornada',()=>{
  const bundle=JSON.stringify({kind:'drilemoz-env-bundle-v1',entries:[{name:'TOKEN',value:fictitious,category:'api'}]});
  const result=findKeyDuplicates(` ${fictitious} `,[item('1','outra'),item('2',fictitious),item('3',bundle)]);
  assert.deepEqual(result.map(v=>v.id),['2','3']);
  assert.ok(!JSON.stringify(result).includes(fictitious));
  assert.equal(findKeyDuplicates('',[item('4','')]).length,0);
});
test('histórico limitado a dez eventos sem incluir chave nem payload, apenas data status motivo e provedor',()=>{
  const status={status:'valid',checkedAt:'2026-11-04T20:00:00Z',provider:'GitHub',reason:'authenticated',accountSuggestion:'conta-teste',private:fictitious};
  let history=[];
  for(let i=0;i<15;i++)history=appendVerificationHistory(history,{...status,checkedAt:new Date(Date.UTC(2026,10,4,20,i)).toISOString()});
  assert.equal(history.length,10);assert.equal(history[0].checkedAt,'2026-11-04T20:05:00.000Z');
  assert.ok(!JSON.stringify(history).includes('conta-teste'));
  assert.ok(!JSON.stringify(history).includes(fictitious));
  const meta=verificationMeta(status);assert.ok(!JSON.stringify(meta).includes('conta-teste'));
});
test('rota exige sessão, mesma origem, consentimento, não possui URL arbitrária e não persiste segredo',()=>{
  const route=readFileSync(new URL('../src/app/api/verify-key/route.ts',import.meta.url),'utf8');
  assert.match(route,/getSession\(\)/);
  assert.match(route,/body\(req,9000\)/);
  assert.match(route,/data\.consent!==true/);
  assert.match(route,/canonicalVerifier\(data\.service\)/);
  assert.doesNotMatch(route,/console\.|insertOne|updateOne|fetch\(data\./);
  const wizard=readFileSync(new URL('../src/components/ApiKeyWizard.tsx',import.meta.url),'utf8');
  assert.match(wizard,/existingItems/);assert.match(wizard,/allowDuplicate/);
  assert.match(wizard,/verificationMeta/);assert.match(wizard,/consent:true/);
  assert.doesNotMatch(wizard,/localStorage|sessionStorage/);
});
