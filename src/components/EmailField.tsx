'use client';
import {useId,useState} from 'react';
import {isValidEmail,normalizeEmail} from '@/lib/email-catalog';

type Props={value:string;onChange:(email:string)=>void;options:readonly string[];
  onRegister?:(email:string)=>Promise<void>;disabled?:boolean;label?:string;hint?:string};
/** Campo reutilizável: associação é opcional, cadastrar no catálogo requer ação explícita. */
export default function EmailField({value,onChange,options,onRegister,disabled,label='E-mail associado (opcional)',hint}:Props){
  const id=useId();const [working,setWorking]=useState(false);const [error,setError]=useState('');
  const normalized=normalizeEmail(value);
  const registrable=!!onRegister&&isValidEmail(value)&&!options.some(mail=>normalizeEmail(mail)===normalized);
  async function register(){if(!registrable||working||!onRegister)return;
    setWorking(true);setError('');
    try{await onRegister(normalized);onChange(normalized);}
    catch(e){setError(e instanceof Error?e.message:'Não foi possível cadastrar o e-mail.');}
    finally{setWorking(false);}
  }
  return <div className="field emailSelectField">
    <label htmlFor={id}>{label}</label>
    <div className="emailSelectRow"><input id={id} type="email" inputMode="email" autoComplete="off" list={`${id}-options`} maxLength={254} disabled={disabled||working}
      value={value} onChange={e=>{setError('');onChange(e.target.value);}} placeholder="usuario@exemplo.com"/>
      <datalist id={`${id}-options`}>{options.map(address=><option value={address} key={address}/>)}</datalist>
      {registrable&&<button className="secondary tiny" type="button" onClick={()=>void register()} disabled={disabled||working}>{working?'Salvando…':'Cadastrar e-mail'}</button>}
    </div>
    {value&&!isValidEmail(value)&&<small className="settingsError">Informe um endereço válido ou deixe vazio.</small>}
    {hint&&<small className="muted">{hint}</small>}
    {error&&<small className="settingsError" role="alert">{error}</small>}
  </div>;
}
