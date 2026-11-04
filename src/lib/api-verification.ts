/** Metadados opcionais são armazenados apenas dentro do registro AES-GCM. */
import type {VaultItem} from './types';


export const VERIFIABLE_SERVICES = ['GitHub','GitLab','OpenAI','OpenRouter','Cloudflare API Token','Hugging Face'] as const;
export type VerificationStatus = 'valid'|'invalid'|'inconclusive';
export type VerificationReason = 'authenticated'|'unauthorized'|'blocked'|'unavailable'|'network-error'|'expired';
export type VerificationEvent = {status:VerificationStatus;checkedAt:string;provider:string;reason:VerificationReason};
export type VerificationResult = VerificationEvent & {
  accountSuggestion?:string; scopes?:string[]; expiresAt?:string; keyLabel?:string;
};

export function canonicalVerifier(service:string):string|null {
  const found=VERIFIABLE_SERVICES.find(name=>name.toLocaleLowerCase('en-US')===service.trim().toLocaleLowerCase('en-US'));
  return found ?? null;
}
function bundleContainsSecret(raw:string,secret:string):boolean {
  if(!raw.startsWith('{"kind":"drilemoz-env-bundle-v1"'))return false;
  try {
    const parsed:unknown=JSON.parse(raw);
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return false;
    const group=parsed as {kind?:unknown;entries?:unknown};
    return group.kind==='drilemoz-env-bundle-v1'&&Array.isArray(group.entries)&&
      group.entries.some((v:unknown)=>v&&typeof v==='object'&&!Array.isArray(v)&&
        typeof (v as {value?:unknown}).value==='string'&&(v as {value:string}).value.trim()===secret);
  }catch{return false;}
}
/** Compara valores somente no cofre desbloqueado; não armazena hashes nem expõe valores. */
export function findKeyDuplicates(secret:string,items:readonly VaultItem[]):Pick<VaultItem,'id'|'title'|'service'|'accountName'>[] {
  const trimmed=secret.trim();
  if(!trimmed)return [];
  const result:Pick<VaultItem,'id'|'title'|'service'|'accountName'>[]=[];
  for(const item of items) {
    if (item.secret.trim()===trimmed || bundleContainsSecret(item.secret,trimmed)) result.push({id:item.id,title:item.title,service:item.service,accountName:item.accountName});
  }
  return result.slice(0,20);
}
export function appendVerificationHistory(history:readonly VerificationEvent[]|undefined,result:VerificationResult):VerificationEvent[] {
  const event:VerificationEvent={status:result.status,checkedAt:result.checkedAt,provider:result.provider,reason:result.reason};
  return [...(history??[]).filter(v=>v&&['valid','invalid','inconclusive'].includes(v.status)).slice(-9),event];
}
/** A resposta remota pode sugerir dados, mas jamais substituir escolha manual sem confirmação. */
export function verificationMeta(result:VerificationResult):Pick<VaultItem,'verification'|'verificationHistory'|'apiScopes'|'apiExpiresAt'> {
  return {
    verification:{status:result.status,checkedAt:result.checkedAt,provider:result.provider,reason:result.reason},
    verificationHistory:appendVerificationHistory([],result),
    ...(result.scopes?.length?{apiScopes:result.scopes}:{}),
    ...(result.expiresAt?{apiExpiresAt:result.expiresAt}:{}),
  };
}
