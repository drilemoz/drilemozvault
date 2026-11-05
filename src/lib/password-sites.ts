import type {VaultItem} from './types.ts';

// TLDs compostos conhecidos: evitar reduzir serviços distintos ao sufixo público.
// Sem correspondência conhecida, nunca reduzir a um único componente.
const COMPOUND_SUFFIXES=new Set([
  'com.br','net.br','org.br','gov.br','edu.br','blog.br',
  'co.uk','org.uk','ac.uk','gov.uk','net.uk',
  'com.au','net.au','org.au','edu.au','gov.au',
  'co.jp','ne.jp','or.jp','ac.jp',
  'co.nz','org.nz','net.nz','ac.nz',
  'com.mx','org.mx','gob.mx','com.ar','org.ar','gob.ar',
  'co.za','org.za','net.za','co.in','net.in','org.in','co.kr','com.cn','com.hk','com.sg',
]);
const LOCAL_HOST=/^(?:localhost|\d{1,3}(?:\.\d{1,3}){3}|\[[0-9a-f:]+\])$/i;
export function siteOrigin(raw:string):string|null{
  try {
    const url=new URL(raw);
    if(!['https:','http:'].includes(url.protocol)||!url.hostname||url.username||url.password)return null;
    return url.origin; // não abre URLs com parâmetros, caminhos e credenciais embutidas
  }catch{return null;}
}
export function siteDomain(raw:string):string|null{
  const origin=siteOrigin(raw);
  if(!origin)return null;
  const host=new URL(origin).hostname.toLowerCase().replace(/\.$/,'');
  if(LOCAL_HOST.test(host))return host;
  const parts=host.split('.');
  if(parts.length<2)return host;
  const suffix=parts.slice(-2).join('.');
  const count=COMPOUND_SUFFIXES.has(suffix)?3:2;
  return parts.slice(-count).join('.');
}
export function passwordSite(item:Pick<VaultItem,'url'|'service'|'title'>):{key:string;name:string;domain:string}{
  const domain=siteDomain(item.url||'');
  const fallback=(item.service||item.title||'Sem site').trim()||'Sem site';
  if(!domain)return {key:'label:'+fallback.toLocaleLowerCase('pt-BR'),name:fallback,domain:''};
  const first=domain.split('.')[0];
  const name=first?first.charAt(0).toLocaleUpperCase('pt-BR')+first.slice(1):domain;
  return {key:'host:'+domain,name,domain};
}
export function groupPasswords(items:readonly VaultItem[]){
  const groups=new Map<string,{key:string;name:string;domain:string;entries:VaultItem[]}>();
  for(const item of items){
    if(item.category!=='login')continue;
    const info=passwordSite(item);
    const group=groups.get(info.key);
    if(group)group.entries.push(item);
    else groups.set(info.key,{...info,entries:[item]});
  }
  return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')||a.domain.localeCompare(b.domain,'pt-BR'));
}
