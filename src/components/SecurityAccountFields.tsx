'use client';
import EmailField from './EmailField';
import {MAX_SECURITY_ACCOUNTS} from '@/lib/security-records';

type Props={value:readonly string[];onChange:(accounts:string[])=>void;options:readonly string[];
  onRegister:(email:string)=>Promise<void>;disabled?:boolean};
/** E-mails de contas do mesmo registro: cada endereço é vinculado ao registro cifrado, sem consulta externa. */
export default function SecurityAccountFields({value,onChange,options,onRegister,disabled}:Props){
  const addresses=value.length?value:[''];
  return <div className="securityAccountFields" aria-label="Contas vinculadas à pergunta de segurança">
    <div className="securityAccountHeading"><strong>Contas associadas (opcional)</strong><small className="muted">{addresses.filter(v=>v.trim()).length}/{MAX_SECURITY_ACCOUNTS} contas</small></div>
    {addresses.map((address,index)=><div className="securityAccountRow" key={index}>
      <EmailField label={`E-mail da conta ${index+1}`} value={address} options={options} onRegister={onRegister} disabled={disabled}
        onChange={next=>onChange(addresses.map((row,i)=>i===index?next:row))}/>
      {addresses.length>1&&<button type="button" className="ghost tiny securityRemoveAccount" disabled={disabled}
        aria-label={`Remover conta ${index+1}`} onClick={()=>onChange(addresses.filter((_,i)=>i!==index))}>Remover</button>}
    </div>)}
    <button type="button" className="secondary tiny securityAddAccount" disabled={disabled||addresses.length>=MAX_SECURITY_ACCOUNTS}
      onClick={()=>onChange([...addresses,''])}>＋ Adicionar outra conta</button>
    <small className="muted">Uma pergunta e resposta serão associadas aos e-mails informados. Os vínculos ficam criptografados no mesmo registro.</small>
  </div>;
}
