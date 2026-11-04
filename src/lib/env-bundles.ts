import {isValidEmail,normalizeEmail} from './email-catalog.ts';
/** Grupos ENV opcionais, cifrados como um único registro VaultItem.
 * O servidor vê somente AES-GCM; não materializar estas variáveis fora do navegador desbloqueado.
 */
import type { VaultItem } from './types';
import type { EnvCategory, ParsedEnvEntry } from './env-import';

export const BUNDLE_KIND = 'drilemoz-env-bundle-v1';
export type EnvBundleEntry = {name:string;value:string;category:EnvCategory;email?:string};
export type EnvBundle = {kind:typeof BUNDLE_KIND; entries:EnvBundleEntry[]};
export type ImportMode = 'individual'|'grouped';
export type ImportOperation = {type:'create'|'update';item:VaultItem};
export type ImportPlan = {operations:ImportOperation[];included:number;skipped:number;replaced:number;created:number;updated:number};

const normalize=(s:string)=>s.trim().toLocaleLowerCase('pt-BR');
const categories=['api','login','token','note','config'];

export function decodeEnvBundle(secret:string):EnvBundle|null {
  // Não tentar interpretar segredos comuns, por exemplo tokens JSON arbitrários.
  if(!secret.startsWith('{"kind":"drilemoz-env-bundle-v1"'))return null;
  try {
    const parsed:unknown=JSON.parse(secret);
    if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return null;
    const data=parsed as Partial<EnvBundle>;
    if(data.kind!==BUNDLE_KIND||!Array.isArray(data.entries)||!data.entries.length||data.entries.length>150)return null;
    const names=new Set<string>();
    for(const e of data.entries){
      if(!e||typeof e!=='object'||typeof e.name!=='string'||!/^[A-Za-z_][A-Za-z0-9_]*$/.test(e.name)||
         typeof e.value!=='string'||!e.value||e.value.length>8000||!categories.includes(e.category)||(e.email!==undefined&&(!e.email||!isValidEmail(e.email))))return null;
      if(names.has(normalize(e.name)))return null;
      names.add(normalize(e.name));
    }
    return {kind:BUNDLE_KIND,entries:data.entries};
  }catch{return null;}
}
export function encodeEnvBundle(entries:readonly EnvBundleEntry[]):string {
  if(!entries.length||entries.length>150)throw new Error('Grupo ENV vazio ou acima de 150 variáveis.');
  const serialized=JSON.stringify({kind:BUNDLE_KIND,entries});
  if(!decodeEnvBundle(serialized))throw new Error('Grupo ENV inválido. Confira os nomes e valores.');
  return serialized;
}
export function envGroupTitle(service:string):string {return `ENV · ${service}`;}

/** Duplicata de variável no mesmo projeto, tanto avulsa quanto dentro de grupo cifrado. */
export function findEnvDuplicate(name:string,project:string,existing:readonly VaultItem[]):VaultItem|null {
  const p=normalize(project),n=normalize(name);
  for(const item of existing){
    if(normalize(item.project||item.account||'')!==p)continue;
    const group=decodeEnvBundle(item.secret);
    if(group ? group.entries.some(e=>normalize(e.name)===n) : normalize(item.title)===n)return item;
  }
  return null;
}

/** Plano puro; nenhum PUT/POST ou alteração do cofre acontece aqui. */
export function planEnvImport(entries:readonly ParsedEnvEntry[],project:string,existing:readonly VaultItem[],mode:ImportMode,replace:boolean):ImportPlan {
  const operations:ImportOperation[]=[];
  const changes=new Map<string,VaultItem>();
  const creates:VaultItem[]=[];
  const grouped=new Map<string,{service:string;entries:EnvBundleEntry[]}>();
  const names=new Set<string>();
  let included=0,skipped=0,replaced=0;
  const now=new Date().toISOString();
  const normalizedProject=project.trim();
  if(normalizedProject.length>60)throw new Error('Projeto: máximo de 60 caracteres.');
  if(mode!=='individual'&&mode!=='grouped')throw new Error('Modo de importação desconhecido.');
  for(const entry of entries){
    const n=normalize(entry.name), service=entry.service.trim();
    if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(entry.name)||!entry.value.trim()||entry.value.length>8000||!categories.includes(entry.category)||!service||service.length>60){
      throw new Error('Variável inválida: revise nome, tipo, serviço ou valor.');
    }
    if(entry.email&&!isValidEmail(entry.email))throw new Error('E-mail associado inválido na importação ENV.');
    if(names.has(n)){skipped++;continue;}
    names.add(n);
    const duplicate=findEnvDuplicate(entry.name,normalizedProject,[...existing,...creates,...changes.values()]);
    if(duplicate){
      if(!replace){skipped++;continue;}
      const current=changes.get(duplicate.id)||duplicate;
      const bundle=decodeEnvBundle(current.secret);
      if(bundle){
        const next=bundle.entries.map(old=>normalize(old.name)===n?{name:old.name,value:entry.value,category:entry.category,email:entry.email?normalizeEmail(entry.email):old.email}:old);
        changes.set(current.id,{...current,secret:encodeEnvBundle(next),updatedAt:now});
      }else{
        changes.set(current.id,{...current,secret:entry.value,category:entry.category,service,email:entry.email?normalizeEmail(entry.email):current.email,updatedAt:now});
      }
      included++;replaced++;continue;
    }
    included++;
    if(mode==='individual'){
      creates.push({id:crypto.randomUUID(),title:entry.name,category:entry.category,account:normalizedProject,project:normalizedProject,
        service,email:entry.email?normalizeEmail(entry.email):undefined,secret:entry.value,url:'',notes:'',updatedAt:now});
    }else{
      const k=normalize(service);const group=grouped.get(k)??{service,entries:[]};
      group.entries.push({name:entry.name,value:entry.value,category:entry.category,...(entry.email?{email:normalizeEmail(entry.email)}:{})});grouped.set(k,group);
    }
  }
  for(const {service,entries:members} of grouped.values()){
    // Se já existe um pacote ENV desse serviço, mescla somente chaves novas.
    const groupExisting=existing.find(item=>normalize(item.project||item.account||'')===normalize(normalizedProject)&&
      normalize(item.service||'')===normalize(service)&&decodeEnvBundle(item.secret));
    if(groupExisting){
      const current=changes.get(groupExisting.id)||groupExisting;
      const previous=decodeEnvBundle(current.secret)!;
      changes.set(current.id,{...current,secret:encodeEnvBundle([...previous.entries,...members]),updatedAt:now});
    }else{
      const title=envGroupTitle(service);
      const conflicting=existing.some(item=>normalize(item.project||item.account||'')===normalize(normalizedProject)&&normalize(item.title)===normalize(title));
      if(conflicting)throw new Error(`Já existe um registro com o nome do grupo ${service}. Importe individualmente ou renomeie o registro existente.`);
      creates.push({id:crypto.randomUUID(),title,category:'config',account:normalizedProject,project:normalizedProject,service,
        favorite:false,secret:encodeEnvBundle(members),url:'',notes:'',updatedAt:now});
    }
  }
  operations.push(...creates.map(item=>({type:'create' as const,item})),...[...changes.values()].map(item=>({type:'update' as const,item})));
  // Mesmo limite de plaintext da cifragem AES-GCM; recusar ANTES da primeira gravação.
  const encoder=new TextEncoder();
  for(const {item} of operations){
    if(encoder.encode(JSON.stringify(item)).length>12_000)throw new Error(`Grupo/registro ${item.service||item.title} excede 12 KiB. Use o modo individual ou menos variáveis.`);
  }
  return {operations,included,skipped,replaced,created:creates.length,updated:changes.size};
}
