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
