'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {VaultItem} from '@/lib/types';
import {auditPasswords,summarizeReusedPasswords} from '@/lib/password-audit';
import {groupPasswords} from '@/lib/password-sites';

type Props={items:readonly VaultItem[];busy:boolean;onCreate:()=>void;onImport:()=>void;onOpen:(item:VaultItem)=>void;onRemove:(item:VaultItem)=>Promise<void>;onDeleteSelected:(items:readonly VaultItem[],allPasswords:boolean)=>Promise<void>};
export default function PasswordPanel({items,busy,onCreate,onImport,onOpen,onRemove,onDeleteSelected}:Props){
  const [search,setSearch]=useState('');const [searchOpen,setSearchOpen]=useState(false);const searchRef=useRef<HTMLInputElement>(null);
  const [onlyDuplicates,setOnlyDuplicates]=useState(false);
  const [selectMode,setSelectMode]=useState(false);
  const [selectedIds,setSelectedIds]=useState<string[]>([]);
  const [expandedSites,setExpandedSites]=useState<string[]>([]);
  const [actionError,setActionError]=useState('');
  const [reuseVisible,setReuseVisible]=useState<Record<string,number>>({});
  useEffect(()=>{if(searchOpen)searchRef.current?.focus();},[searchOpen]);
  const audit=useMemo(()=>auditPasswords(items),[items]);
  const logins=useMemo(()=>items.filter(it=>it.category==='login'),[items]);
  const duplicateIds=new Set(audit.duplicateGroups.flatMap(group=>group.entries.map(entry=>entry.id)));
  const filtered=logins.filter(it=>(!onlyDuplicates||duplicateIds.has(it.id)) &&
    [it.title,it.service,it.email,it.loginUsername,it.url,it.accountName].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  const groups=groupPasswords(filtered);
  const selectedSet=new Set(selectedIds);
  const selectedItems=logins.filter(it=>selectedSet.has(it.id));
  const toggle=(id:string)=>setSelectedIds(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  const mark=(ids:readonly string[],checked:boolean)=>setSelectedIds(old=>checked?[...new Set([...old,...ids])]:old.filter(id=>!ids.includes(id)));
  async function deleteSelected(){
    if(!selectedItems.length||busy)return;
    setActionError('');
    try{await onDeleteSelected(selectedItems,selectedItems.length===logins.length);setSelectedIds([]);}
    catch(e){setActionError(e instanceof Error?e.message:'Revise as senhas restantes antes de repetir a exclusão.');}
  }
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
    <div className="passwordSelectionHeader"><strong>{groups.length} site(s) · {filtered.length} senha(s)</strong>
      <button type="button" className="secondary tiny" disabled={busy} aria-pressed={selectMode} onClick={()=>{setSelectMode(v=>!v);setSelectedIds([]);setActionError('');}}>{selectMode?'Cancelar seleção':'Selecionar várias'}</button></div>
    {selectMode&&<div className="bulkPanel passwordBulkPanel" aria-label="Seleção de senhas">
      <strong>{selectedItems.length} de {logins.length} senha(s) selecionada(s)</strong>
      <div className="bulkSelectionActions">
        <button type="button" className="secondary tiny" disabled={busy||!filtered.length} onClick={()=>mark(filtered.map(it=>it.id),true)}>Selecionar filtradas</button>
        <button type="button" className="secondary tiny" disabled={busy||!logins.length} onClick={()=>mark(logins.map(it=>it.id),true)}>Selecionar todas as senhas</button>
        <button type="button" className="ghost tiny" disabled={busy||!selectedItems.length} onClick={()=>setSelectedIds([])}>Desmarcar todas</button>
      </div>
      <button type="button" className="danger" disabled={busy||!selectedItems.length} onClick={()=>void deleteSelected()}>Excluir {selectedItems.length} selecionada(s)</button>
      <p className="muted smallText">A exclusão exige confirmação, não inclui APIs, notas nem códigos de recuperação. Faça um backup cifrado antes de apagar muitos registros.</p>
      {actionError&&<p role="alert" className="settingsError">{actionError}</p>}
    </div>}
    <div className="passwordSiteGroups">{groups.map(group=>{
      const expanded=expandedSites.includes(group.key)||!!search.trim();
      const allMarked=group.entries.every(item=>selectedSet.has(item.id));
      return <section className="passwordSiteGroup" key={group.key}>
        <div className="passwordSiteHeading">
          {selectMode&&<input type="checkbox" disabled={busy} checked={allMarked} aria-label={`Selecionar todas as senhas de ${group.name}`} onChange={e=>mark(group.entries.map(it=>it.id),e.target.checked)}/>}
          <button type="button" className="passwordSiteToggle" aria-expanded={expanded} disabled={busy} onClick={()=>setExpandedSites(old=>old.includes(group.key)?old.filter(k=>k!==group.key):[...old,group.key])}>
            <span aria-hidden="true" className="passwordSiteIcon">◈</span>
            <span className="passwordSiteTitle"><strong>{group.name}</strong><small>{group.entries.length} {group.entries.length===1?'conta':'contas'}{group.domain?` · ${group.domain}`:''}</small></span>
            <span aria-hidden="true">{expanded?'⌄':'›'}</span>
          </button>
        </div>
        {expanded&&<div className="passwordSiteEntries">{group.entries.map(item=><div className="passwordSiteEntry" key={item.id}>
          {selectMode&&<input type="checkbox" disabled={busy} checked={selectedSet.has(item.id)} aria-label={`Selecionar ${item.title}`} onChange={()=>toggle(item.id)}/>}
          <div><strong>{item.loginUsername||item.email||item.accountName||item.title||'Conta sem nome'}</strong>
            <small className="muted">{item.title}{duplicateIds.has(item.id)?' · Revisar duplicata':''}</small></div>
          <button type="button" className="secondary tiny" disabled={busy} onClick={()=>selectMode?toggle(item.id):onOpen(item)}>{selectMode?'Selecionar':'Detalhes'}</button>
        </div>)}</div>}
      </section>;
    })}{filtered.length===0&&<p className="muted">Nenhuma senha corresponde ao filtro.</p>}</div>
  </section>;
}
