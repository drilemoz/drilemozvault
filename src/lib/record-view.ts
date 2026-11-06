import { decodeEnvBundle } from './env-bundles.ts';

/** Agrupamento de apresentação. Recebe apenas registros já descriptografados no navegador. */
export function groupByService<T extends {service?: string}>(items: readonly T[]): Array<[string,T[]]> {
  const groups = new Map<string,T[]>();
  for (const item of items) {
    const name = item.service?.trim() || 'Sem serviço';
    const records = groups.get(name) ?? [];
    records.push(item);
    groups.set(name,records);
  }
  return [...groups].sort(([a],[b])=>a.localeCompare(b,'pt-BR'));
}

/** Sem preferências de expansão: primeira seção aberta; durante busca, todas as encontradas abertas. */
export function isServiceGroupExpanded(name:string,index:number,overrides:Readonly<Record<string,boolean>>,searchActive:boolean):boolean {
  return overrides[name] ?? (searchActive || index===0);
}

/** Compatível com registros anteriores que armazenavam o projeto em `account`. */
export function getRecordProject(item:{project?:string;account?:string}):string {
  return (item.project?.trim() || item.account?.trim() || '');
}
export function listRecordProjects(items:readonly {project?:string;account?:string}[],configured:readonly string[]=[]):string[]{
  const names=new Map<string,string>();
  for(const label of [...configured,...items.map(getRecordProject)]) {
    const name=label.trim();
    if(name&&!names.has(name.toLocaleLowerCase('pt-BR')))names.set(name.toLocaleLowerCase('pt-BR'),name);
  }
  return [...names.values()].sort((a,b)=>a.localeCompare(b,'pt-BR'));
}
export type RecordSearch = {category:'all'|'api'|'login'|'token'|'note'|'config'|'recovery'|'security_question';service:string;project:string;favoritesOnly:boolean;search:string};
export function filterRecords<T extends {title:string;category:string;account:string;project?:string;service?:string;accountName?:string;email?:string;securityAccountEmails?:string[];loginUsername?:string;url?:string;notes?:string;updatedAt:string;favorite?:boolean;secret?:string}>(items:readonly T[],options:RecordSearch):T[]{
  const search=options.search.trim().toLocaleLowerCase('pt-BR');
  return items.filter(item=>
    (options.category==='all'||item.category===options.category|| (item.secret?decodeEnvBundle(item.secret)?.entries.some(entry=>entry.category===options.category):false)) &&
    (options.service==='all'||(item.service?.trim()||'Sem serviço')===options.service) &&
    (options.project==='all'||(options.project==='__none__'?!getRecordProject(item):getRecordProject(item)===options.project)) &&
    (!options.favoritesOnly||item.favorite===true) &&
    (!search||[item.title,item.category,item.account,item.accountName||'',item.email||'',...(item.securityAccountEmails||[]),item.loginUsername||'',item.project||'',item.service||'',item.url||'',item.notes||'',...(item.secret?decodeEnvBundle(item.secret)?.entries.flatMap(entry=>[entry.name,entry.email||''])||[]:[])]
      .join(' ').toLocaleLowerCase('pt-BR').includes(search))
  ).sort((a,b)=>Number(b.favorite===true)-Number(a.favorite===true)||b.updatedAt.localeCompare(a.updatedAt));
}
export function recordWithProject<T extends {project?:string;account:string}>(item:T,project:string):T {
  const name=project.trim();
  if(name.length>60)throw new Error('O nome do projeto não pode exceder 60 caracteres.');
  return {...item,project:name,account:name};
}
