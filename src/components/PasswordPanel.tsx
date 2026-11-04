'use client';
import {useMemo,useState} from 'react';
import type {VaultItem} from '@/lib/types';
import {auditPasswords} from '@/lib/password-audit';

type Props={items:readonly VaultItem[];busy:boolean;onCreate:()=>void;onImport:()=>void;onOpen:(item:VaultItem)=>void;onRemove:(item:VaultItem)=>Promise<void>};
export default function PasswordPanel({items,busy,onCreate,onImport,onOpen,onRemove}:Props){
  const [search,setSearch]=useState('');const [onlyDuplicates,setOnlyDuplicates]=useState(false);
  const audit=useMemo(()=>auditPasswords(items),[items]);
  const logins=useMemo(()=>items.filter(it=>it.category==='login'),[items]);
  const duplicateIds=new Set(audit.duplicateGroups.flatMap(group=>group.entries.map(entry=>entry.id)));
  const filtered=logins.filter(it=>(!onlyDuplicates||duplicateIds.has(it.id)) &&
    [it.title,it.service,it.email,it.loginUsername,it.url,it.accountName].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  return <section className="vaultList" aria-label="Senhas e logins">
    <div className="sectionHeading"><div><span className="eyebrow">CREDENCIAIS</span><h2>Senhas</h2></div>
      <div className="compactActions panelActionRail"><button type="button" className="primary" onClick={onCreate}>＋ Nova senha</button><button type="button" className="secondary" onClick={onImport}>↥ Importar CSV</button></div></div>
    <p className="muted">{audit.total} login(s) cifrados. Duplicatas e reutilização são analisadas somente na memória do navegador, após desbloquear o cofre.</p>
    <div className="passwordAuditStats" role="status"><span>{audit.identicalGroups} grupo(s) com mesma credencial</span><span>{audit.conflictGroups} possível(is) conflito(s) de senha</span><span>{audit.reusedGroups.length} grupo(s) com senha reutilizada</span></div>
    <p className="muted smallText">Mesmo site e usuário com senhas diferentes não são excluídos automaticamente. Senhas iguais em contas diferentes representam reutilização, não duplicação de registros.</p>
    {audit.duplicateGroups.length>0&&<details className="advancedDetails"><summary>Revisar duplicatas ({audit.duplicateGroups.length} grupos)</summary>
      <div className="securityList">{audit.duplicateGroups.map(group=><div className="securityEntry" key={group.identity}>
        <strong>{group.kind==='identical'?'Credenciais iguais':'Possível conflito: senhas diferentes'}</strong>
        {group.entries.map((entry,index)=><div className="securityCodeRow" key={entry.id}>
          <span>{entry.title} · {entry.loginUsername||entry.email||'usuário sem nome'} · {entry.url||'sem URL'}</span>
          <button type="button" className="secondary tiny" onClick={()=>onOpen(entry)}>Abrir</button>
          {group.kind==='identical'&&index>0&&<button type="button" className="danger tiny" disabled={busy} onClick={()=>void onRemove(entry)}>Excluir esta cópia</button>}
        </div>)}
        <small className="muted">Compare notas, e-mails e datas antes de remover uma cópia. A exclusão exige confirmação.</small>
      </div>)}</div></details>}
    {audit.reusedGroups.length>0&&<details className="advancedDetails"><summary>Revisar senhas reutilizadas ({audit.reusedGroups.length} grupos)</summary>
      {audit.reusedGroups.map((group,index)=><p className="muted smallText" key={index}>Grupo {index+1}: {group.map(it=>it.title).join(' · ')}. Recomenda-se usar uma senha diferente em cada conta.</p>)}
    </details>}
    <div className="passwordSearch"><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar serviço, e-mail, usuário ou endereço" aria-label="Buscar senhas"/>
      <label className="inlineCheck"><input type="checkbox" checked={onlyDuplicates} onChange={e=>setOnlyDuplicates(e.target.checked)}/>Somente possíveis duplicatas</label></div>
    <div className="securityList">{filtered.map(item=><div className="securityEntry securityRow" key={item.id}>
      <div><strong>{item.title}</strong><small className="muted">{item.service||item.url||'Sem serviço'} · {item.loginUsername||item.email||'Usuário não informado'}{duplicateIds.has(item.id)?' · Revisar duplicata':''}</small></div>
      <button type="button" className="secondary tiny" disabled={busy} onClick={()=>onOpen(item)}>Detalhes</button>
    </div>)}{filtered.length===0&&<p className="muted">Nenhuma senha corresponde ao filtro.</p>}</div>
  </section>;
}
