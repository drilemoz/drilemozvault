'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {VaultItem} from '@/lib/types';
import {auditPasswords,summarizeReusedPasswords} from '@/lib/password-audit';

type Props={items:readonly VaultItem[];busy:boolean;onCreate:()=>void;onImport:()=>void;onOpen:(item:VaultItem)=>void;onRemove:(item:VaultItem)=>Promise<void>};
export default function PasswordPanel({items,busy,onCreate,onImport,onOpen,onRemove}:Props){
  const [search,setSearch]=useState('');const [searchOpen,setSearchOpen]=useState(false);const searchRef=useRef<HTMLInputElement>(null);
  const [onlyDuplicates,setOnlyDuplicates]=useState(false);
  const [reuseVisible,setReuseVisible]=useState<Record<string,number>>({});
  useEffect(()=>{if(searchOpen)searchRef.current?.focus();},[searchOpen]);
  const audit=useMemo(()=>auditPasswords(items),[items]);
  const logins=useMemo(()=>items.filter(it=>it.category==='login'),[items]);
  const duplicateIds=new Set(audit.duplicateGroups.flatMap(group=>group.entries.map(entry=>entry.id)));
  const filtered=logins.filter(it=>(!onlyDuplicates||duplicateIds.has(it.id)) &&
    [it.title,it.service,it.email,it.loginUsername,it.url,it.accountName].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  return <section className="vaultList" aria-label="Senhas e logins">
    <div className="sectionHeading"><div><span className="eyebrow">CREDENCIAIS</span><h2>Senhas</h2></div>
      <div className="compactActions panelActionRail"><button type="button" className="primary" onClick={onCreate}>＋ Nova senha</button><button type="button" className="secondary" onClick={onImport}>↥ Importar CSV</button></div></div>
    <p className="muted smallText passwordCount">{audit.total} login(s) cifrados · análise local após desbloquear.</p>
    <div className="passwordAuditStats" role="status"><span title="Grupos com credenciais idênticas">{audit.identicalGroups} iguais</span><span title="Mesmo site/usuário, mas senhas diferentes">{audit.conflictGroups} conflitos</span><span title="Mesma senha em contas diferentes">{audit.reusedGroups.length} reutilizações</span></div>
    <details className="passwordAuditHelp"><summary>Entenda os alertas de senhas</summary><p className="muted smallText">Registros idênticos podem ser revisados. Mesmo site e usuário com senhas diferentes são conflitos, não exclusões automáticas. A mesma senha em contas diferentes indica reutilização. A análise ocorre somente no navegador desbloqueado.</p></details>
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
    {audit.reusedGroups.length>0&&<details className="advancedDetails reuseAudit" aria-label="Análise de senhas reutilizadas">
      <summary>Revisar senhas reutilizadas ({audit.reusedGroups.length} grupos)</summary>
      <p className="muted smallText reuseAuditExplanation">Cada grupo contém contas diferentes que usam a mesma senha. A senha permanece oculta. Para corrigir, altere a senha no site original e atualize o cadastro no cofre.</p>
      <div className="reuseGroupList">
        {audit.reusedGroups.map((group,index)=>{
          const groupId=group[0].id;
          const info=summarizeReusedPasswords(group);
          const visible=Math.min(group.length,reuseVisible[groupId]??8);
          return <details className="reuseGroup" key={groupId}>
            <summary className="reuseGroupSummary">
              <span className="reuseGroupHeading"><strong>Grupo {index+1}</strong><span className="reuseGroupCounts">{info.records} registros · {info.accounts} contas · {info.sites} sites</span></span>
              <span className="reuseGroupPreview">{info.preview.join(' · ')}{info.hiddenSites>0?` · +${info.hiddenSites} outros`:''}</span>
            </summary>
            <div className="reuseGroupContent">
              <div className="reuseGroupRows">
                {group.slice(0,visible).map(entry=><div className="reuseGroupRow" key={entry.id}>
                  <div className="reuseGroupAccount"><strong>{entry.title||entry.service||'Sem nome'}</strong><span>{entry.loginUsername||entry.email||entry.accountName||'Usuário não informado'}</span></div>
                  <button className="secondary tiny" type="button" disabled={busy} onClick={()=>onOpen(entry)} aria-label={`Abrir registro de ${entry.title||entry.service||'login'}`}>Detalhes</button>
                </div>)}
              </div>
              {visible<group.length&&<button className="secondary tiny reuseShowMore" type="button" onClick={()=>setReuseVisible(old=>({...old,[groupId]:Math.min(group.length,visible+8)}))}>Mostrar mais ({group.length-visible} restantes)</button>}
              {visible>8&&<button className="ghost tiny reuseShowLess" type="button" onClick={()=>setReuseVisible(old=>({...old,[groupId]:8}))}>Mostrar menos</button>}
            </div>
          </details>;
        })}
      </div>
    </details>}
    <div className="passwordSearch">
      <div className="passwordSearchControls">
        <button type="button" className={`searchIconButton${searchOpen?' isExpanded':''}`} aria-label={searchOpen?'Fechar pesquisa de senhas':'Pesquisar senhas'} aria-expanded={searchOpen} aria-controls="password-search-field" onClick={()=>{if(searchOpen)setSearch('');setSearchOpen(v=>!v);}}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 5 5"/></svg>
        </button>
        <span className="passwordSearchLabel">Buscar senhas</span>
        <label className="inlineCheck passwordDuplicateToggle"><input type="checkbox" checked={onlyDuplicates} onChange={e=>setOnlyDuplicates(e.target.checked)}/>Somente duplicatas</label>
      </div>
      {searchOpen&&<div className="passwordSearchInput" id="password-search-field"><input ref={searchRef} type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Serviço, e-mail, usuário ou site" aria-label="Buscar senhas" onKeyDown={e=>{if(e.key==='Escape'){setSearch('');setSearchOpen(false);}}}/>
        {search&&<button type="button" className="clearSearchButton" aria-label="Limpar pesquisa" onClick={()=>{setSearch('');searchRef.current?.focus();}}>✕</button>}
      </div>}
    </div>
    <div className="securityList">{filtered.map(item=><div className="securityEntry securityRow" key={item.id}>
      <div><strong>{item.title}</strong><small className="muted">{item.service||item.url||'Sem serviço'} · {item.loginUsername||item.email||'Usuário não informado'}{duplicateIds.has(item.id)?' · Revisar duplicata':''}</small></div>
      <button type="button" className="secondary tiny" disabled={busy} onClick={()=>onOpen(item)}>Detalhes</button>
    </div>)}{filtered.length===0&&<p className="muted">Nenhuma senha corresponde ao filtro.</p>}</div>
  </section>;
}
