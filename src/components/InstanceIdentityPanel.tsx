'use client';
import {useEffect,useState} from 'react';
import type {InstanceBrand} from '@/lib/instance-brand';
import {validateInstanceBrand} from '@/lib/instance-brand';

type Props = {current:InstanceBrand;onSave:(value:InstanceBrand)=>Promise<void>};
export default function InstanceIdentityPanel({current,onSave}:Props){
  const [value,setValue]=useState<InstanceBrand>(current);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  useEffect(()=>{setValue(current);setMessage('');},[current]);
  async function save(){
    if(busy)return;
    setBusy(true);setMessage('');
    try{await onSave(validateInstanceBrand(value));setMessage('Nome e descrição atualizados.');}
    catch(e){setMessage(e instanceof Error?e.message:'Não foi possível salvar.');}
    finally{setBusy(false);}
  }
  return <section className="settingsCard settingWide instanceIdentity">
    <span className="eyebrow">IDENTIDADE DA INSTALAÇÃO</span>
    <h3>Nome e apresentação</h3>
    <p className="muted">Personalize esta instalação. O nome aparece no cabeçalho e no login. Os registros e as contas de outras instalações não são compartilhados.</p>
    <div className="identityFields">
      <label className="field"><span>Nome do cofre</span><input value={value.vaultName} maxLength={48} onChange={e=>setValue({...value,vaultName:e.target.value})} placeholder="Meu Cofre"/><small className="muted">{value.vaultName.length}/48 caracteres</small></label>
      <label className="field"><span>Descrição curta</span><input value={value.vaultDescription} maxLength={100} onChange={e=>setValue({...value,vaultDescription:e.target.value})} placeholder="Suas credenciais organizadas"/><small className="muted">{value.vaultDescription.length}/100 caracteres</small></label>
    </div>
    <div className="settingsFooter"><p className="muted">Altera somente a identidade visual deste cofre.</p><button className="primary" type="button" disabled={busy||JSON.stringify(value)===JSON.stringify(current)} onClick={()=>void save()}>{busy?'Salvando…':'Salvar identidade'}</button></div>
    {message&&<p role="status" className="muted">{message}</p>}
  </section>;
}
