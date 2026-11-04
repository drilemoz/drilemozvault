/** Proxy de verificação: hosts fixos, sem URL configurável, sem persistência e sem logs. */
import {canonicalVerifier} from './api-verification.ts';
import type {VerificationResult,VerificationReason} from './api-verification.ts';

const ENDPOINTS:Record<string,string>={
  'GitHub':'https://api.github.com/user',
  'GitLab':'https://gitlab.com/api/v4/user',
  'OpenAI':'https://api.openai.com/v1/models',
  'OpenRouter':'https://openrouter.ai/api/v1/key',
  'Cloudflare API Token':'https://api.cloudflare.com/client/v4/user/tokens/verify',
  'Hugging Face':'https://huggingface.co/api/whoami-v2',
};
const safeString=(value:unknown,max=60):string|undefined=>typeof value==='string'&&value.trim()&&
  value.length<=max&&/^[\p{L}\p{N} _@.:-]+$/u.test(value)?value.trim():undefined;
const expires=(value:unknown):string|undefined=>{
  if(typeof value!=='string'||value.length>40||!/^(\d{4}-\d{2}-\d{2})(?:T[\d:.+-]+Z?)?$/.test(value))return;
  const date=new Date(value);return Number.isNaN(date.valueOf())?undefined:date.toISOString();
};
const parseScopes=(input:unknown):string[]|undefined=> {
  const values=typeof input==='string'?input.split(','):Array.isArray(input)?input:[];
  const scoped=values.filter((v):v is string=>typeof v==='string').map(s=>s.trim()).filter(s=>!!s&&s.length<=60&&/^[\w:./-]+$/.test(s)).slice(0,16);
  return scoped.length?scoped:undefined;
};
async function limitedBody(res:Response):Promise<Record<string,unknown>> {
  if(!res.body)return {};
  const reader=res.body.getReader();let size=0;const parts:Uint8Array[]=[];
  try {
    while(true) {
      const {done,value}=await reader.read();if(done)break;
      size+=value.length;if(size>32_768)throw new Error('provider-body-too-large');
      parts.push(value);
    }
  } finally {await reader.cancel().catch(()=>{});}
  const bytes=new Uint8Array(size);let offset=0;
  for(const part of parts){bytes.set(part,offset);offset+=part.length;}
  try {
    const data:unknown=JSON.parse(new TextDecoder().decode(bytes));
    return data&&typeof data==='object'&&!Array.isArray(data)?data as Record<string,unknown>:{};
  } catch {return {};}
}
/** Executa apenas GET de leitura no endereço tabelado. Status 403/429 não é prova de chave inválida. */
export async function verifyApiKey(service:string,key:string,fetcher:typeof fetch=fetch):Promise<VerificationResult> {
  const provider=canonicalVerifier(service);
  if(!provider||!key||key.length>8000||/[\r\n\0]/.test(key))throw new Error('Entrada inválida.');
  const base={provider,checkedAt:new Date().toISOString()};
  let response:Response;
  try {
    response=await fetcher(ENDPOINTS[provider],{
      method:'GET',redirect:'error',cache:'no-store',credentials:'omit',
      signal:AbortSignal.timeout(6500),
      headers:{'Authorization':`Bearer ${key}`,'Accept':'application/json',
        ...(provider==='GitHub'?{'X-GitHub-Api-Version':'2026-03-10','User-Agent':'Meu-Cofre-Verification'}:{})},
    });
  }catch {return {...base,status:'inconclusive',reason:'network-error'};}
  const outcome=(status:VerificationResult['status'],reason:VerificationReason):VerificationResult=>({...base,status,reason});
  if(response.status===401)return outcome('invalid','unauthorized');
  if(response.status===403||response.status===429)return outcome('inconclusive','blocked');
  if(!response.ok)return outcome('inconclusive','unavailable');
  if(provider==='OpenAI') return outcome('valid','authenticated'); // modelos não retornam conta/escopos do token
  let data:Record<string,unknown>;
  try {data=await limitedBody(response);}catch {return outcome('inconclusive','unavailable');}
  if(provider==='Cloudflare API Token') {
    if(data.success!==true)return outcome('inconclusive','unavailable');
    const result=(data.result&&typeof data.result==='object'&&!Array.isArray(data.result))?data.result as Record<string,unknown>:{};
    if(result.status==='disabled'||result.status==='expired')return {...outcome('invalid','expired'),expiresAt:expires(result.expires_on)};
    if(result.status!=='active')return outcome('inconclusive','unavailable');
    return {...outcome('valid','authenticated'),expiresAt:expires(result.expires_on)};
  }
  if(provider==='OpenRouter') {
    const info=data.data&&typeof data.data==='object'&&!Array.isArray(data.data)?data.data as Record<string,unknown>:null;
    if(!info)return outcome('inconclusive','unavailable');
    return {...outcome('valid','authenticated'),expiresAt:expires(info.expires_at),keyLabel:safeString(info.label,80)};
  }
  if(provider==='GitHub') {
    const username=safeString(data.login);
    if(!username)return outcome('inconclusive','unavailable');
    return {...outcome('valid','authenticated'),accountSuggestion:username,scopes:parseScopes(response.headers.get('x-oauth-scopes'))};
  }
  if(provider==='GitLab') {
    const username=safeString(data.username);
    if(!username)return outcome('inconclusive','unavailable');
    return {...outcome('valid','authenticated'),accountSuggestion:username};
  }
  if(provider==='Hugging Face') {
    const username=safeString(data.name);
    if(!username)return outcome('inconclusive','unavailable');
    return {...outcome('valid','authenticated'),accountSuggestion:username};
  }
  return outcome('inconclusive','unavailable');
}
