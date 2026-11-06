'use client';
import {useMemo,useState} from 'react';
import type {OnlineSettings,VaultItem} from '@/lib/types';
import {MAX_EMAILS,isValidEmail,normalizeEmail,normalizeCatalog} from '@/lib/email-catalog';
import {decodeEnvBundle} from '@/lib/env-bundles';
import {securityAccountEmails} from '@/lib/security-records';

type Props={current:OnlineSettings;items:readonly VaultItem[];saving:boolean;onSave:(next:OnlineSettings)=>Promise<void>;onOpen:(item:VaultItem)=>void};
export default function EmailsPanel({current,items,saving,onSave,onOpen}:Props){
  const [email,setEmail]=useState('');const [label,setLabel]=useState('');const [error,setError]=useState('');
  const [selected,setSelected]=useState<string|null>(null);
  const [kind,setKind]=useState<'all'|'login'|'api'|'other'>('all');
  const registered=current.emails??[];
  const addresses=useMemo(()=>{
    const set=new Map<string,string>();
    for(const row of registered)set.set(normalizeEmail(row.email),normalizeEmail(row.email));
    for(const item of items){
      for(const value of [item.email,...(item.category==='security_question'?securityAccountEmails(item):[]),...(decodeEnvBundle(item.secret)?.entries.map(e=>e.email)||[])]){
        if(value&&isValidEmail(value))set.set(normalizeEmail(value),normalizeEmail(value));
      }
    }
    return [...set.values()].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  },[registered,items]);
  const linked=(target:string)=>items.filter(it=>normalizeEmail(it.email||'')===target||
    (it.category==='security_question'&&securityAccountEmails(it).some(email=>normalizeEmail(email)===target))||
    !!decodeEnvBundle(it.secret)?.entries.some(e=>normalizeEmail(e.email||'')===target));
  async function add(){
    const value=normalizeEmail(email);
    if(!isValidEmail(value)||label.trim().length>60){setError('Informe e-mail válido e apelido de até 60 caracteres.');return;}
    if(registered.some(row=>normalizeEmail(row.email)===value)){setError('E-mail já cadastrado.');return;}
    try{setError('');await onSave({...current,emails:normalizeCatalog([...registered,{email:value,label}])});setEmail('');setLabel('');}
    catch(e){setError(e instanceof Error?e.message:'Não foi possível cadastrar.');}
  }
  async function remove(target:string){
    if(!window.confirm(`Retirar ${target} do catálogo? Os registros vinculados continuarão associados ao e-mail.`))return;
    try{setError('');await onSave({...current,emails:registered.filter(e=>normalizeEmail(e.email)!==target)});}
    catch(e){setError(e instanceof Error?e.message:'Não foi possível remover.');}
  }
  return <section className="emailRegistry">
    <div className="sectionHeading"><div><span className="eyebrow">CATÁLOGO CIFRADO</span><h2>Meus e-mails</h2></div></div>
    <p className="muted">Cadastre endereços usados em contas e credenciais. Os vínculos dos registros também aparecem aqui, mesmo se importados antes de cadastrar o endereço. Nenhuma senha é exibida.</p>
    <div className="settingsCard"><h3>Cadastrar e-mail</h3>
      <div className="emailRegistryForm">
        <label className="field"><span>Endereço</span><input type="email" autoComplete="off" inputMode="email" maxLength={254} placeholder="usuario@exemplo.com" value={email} onChange={e=>setEmail(e.target.value)}/></label>
        <label className="field"><span>Identificação opcional</span><input maxLength={60} placeholder="Ex.: Pessoal, Trabalho" value={label} onChange={e=>setLabel(e.target.value)}/></label>
        <button type="button" className="primary" disabled={saving||!isValidEmail(email)||registered.length>=MAX_EMAILS} onClick={()=>void add()}>Cadastrar e-mail</button>
      </div><p className="muted smallText">{registered.length}/{MAX_EMAILS} cadastrados. A lista é criptografada nas preferências; e-mails associados a registros também ficam cifrados.</p>
      {error&&<p role="alert" className="settingsError">{error}</p>}
    </div>
    <div className="emailRegistryList">
      {addresses.map(address=>{
        const known=registered.find(e=>normalizeEmail(e.email)===address);const records=linked(address);const filtered=records.filter(record=>kind==='all'||(kind==='other'?record.category!=='login'&&record.category!=='api':record.category===kind));
        return <article className="settingsCard" key={address}>
          <div className="emailRegistryHeading"><div><b>{known?.label||address}</b>{known?.label&&<small className="muted">{address}</small>}
            <small className="muted">{records.length} registro(s) vinculado(s){known?' · Cadastrado':' · Encontrado nos registros'}</small></div>
            <div className="emailRegistryActions"><button className="secondary tiny" type="button" onClick={()=>{setSelected(selected===address?null:address);setKind('all');}}>{selected===address?'Ocultar vínculos':'Ver vínculos'}</button>
              {known&&<button className="ghost tiny" type="button" disabled={saving} onClick={()=>void remove(address)}>Retirar do catálogo</button>}
            </div></div>
          {selected===address&&<div className="emailRegistryMatches">
            <div className="emailKindFilters" aria-label="Filtrar vínculos">{([['all','Todos'],['login','Senhas'],['api','APIs'],['other','Outros']] as const).map(([value,text])=><button className={kind===value?'secondary selectedFilter':'ghost'} type="button" key={value} aria-pressed={kind===value} onClick={()=>setKind(value)}>{text}</button>)}</div>
            {filtered.length?filtered.map(record=><div key={record.id} className="emailRegistryMatch"><div><strong>{record.title}</strong><span className="muted">{record.service||'Sem serviço'} · {record.category==='login'?'Senha':record.category==='api'?'API':'Outro registro'}</span></div><button type="button" className="secondary tiny" onClick={()=>onOpen(record)}>Detalhes</button></div>):<p className="muted smallText">Nenhum registro neste filtro.</p>}
          </div>}
        </article>;
      })}
      {!addresses.length&&<p className="muted">Ainda não há e-mails cadastrados ou vinculados.</p>}
    </div>
  </section>;
}
