'use client';
import {useRef,useState} from 'react';
import type {VaultItem} from '@/lib/types';
import EmailField from './EmailField';
import SecurityAccountFields from './SecurityAccountFields';
import {isValidEmail} from '@/lib/email-catalog';
import {createSecurityRecord,markRecoveryCode,MAX_RECOVERY_FILE_BYTES,normalizeSecurityAccounts,parseRecoveryCodes,securityAccountEmails} from '@/lib/security-records';
import type {RecoveryProvider,RecoveryCode} from '@/lib/security-records';

type Props={items:readonly VaultItem[];emailOptions:readonly string[];onRegisterEmail:(email:string)=>Promise<void>;onSave:(item:VaultItem)=>Promise<void>;onDelete:(item:VaultItem)=>Promise<void>;onEdit:(item:VaultItem)=>void};
const providers:[RecoveryProvider,string][]=[['google','Google'],['microsoft','Microsoft'],['github','GitHub'],['other','Outro serviço']];
export default function SecurityPanel({items,emailOptions,onRegisterEmail,onSave,onDelete,onEdit}:Props){
  const file=useRef<HTMLInputElement>(null);
  const [showEditor,setShowEditor]=useState(false);const [showHelp,setShowHelp]=useState(false);
  const [kind,setKind]=useState<'recovery'|'security_question'>('recovery');const [provider,setProvider]=useState<RecoveryProvider>('google');
  const [title,setTitle]=useState('');const [service,setService]=useState('Google');const [email,setEmail]=useState('');
  const [accounts,setAccounts]=useState<string[]>(['']);
  const [notes,setNotes]=useState('');const [question,setQuestion]=useState('');const [answer,setAnswer]=useState('');
  const [codesText,setCodesText]=useState('');const [working,setWorking]=useState(false);const [error,setError]=useState('');
  const [active,setActive]=useState<string|null>(null);const [revealed,setRevealed]=useState<string[]>([]);
  const securityItems=items.filter(it=>it.category==='recovery'||it.category==='security_question');
  const activeItem=securityItems.find(it=>it.id===active);
  let parsed:{codes:RecoveryCode[];ignored:number}|null=null;let parseError='';
  if(codesText.trim())try{parsed=parseRecoveryCodes(codesText,provider);}catch(e){parseError=e instanceof Error?e.message:'Códigos inválidos.';}
  let accountError='';
  if(kind==='security_question')try{normalizeSecurityAccounts(accounts);}catch(e){accountError=e instanceof Error?e.message:'Contas inválidas.';}
  function clear(){setTitle('');setEmail('');setAccounts(['']);setNotes('');setQuestion('');setAnswer('');setCodesText('');setError('');}
  function switchKind(next:'recovery'|'security_question'){clear();setKind(next);setService(next==='recovery'?providers.find(p=>p[0]===provider)?.[1]||'Google':'Google');}
  async function loadFile(upload:File){setError('');if(upload.size>MAX_RECOVERY_FILE_BYTES){setError('TXT excede 32 KiB.');return;}
    if(!/\.txt$/i.test(upload.name)){setError('Selecione um arquivo TXT de códigos de recuperação.');return;}
    try{const text=new TextDecoder('utf-8',{fatal:true}).decode(await upload.arrayBuffer());parseRecoveryCodes(text,provider);setCodesText(text);}
    catch(e){setError(e instanceof Error?e.message:'TXT inválido.');}}
  async function submit(){if(working)return;setWorking(true);setError('');try{
    if(kind==='recovery'&&email&&!isValidEmail(email))throw new Error('E-mail associado inválido.');
    const batch=kind==='recovery'?parseRecoveryCodes(codesText,provider).codes:undefined;
    const item=createSecurityRecord({category:kind,title,service,email:kind==='recovery'?email:'',
      accountEmails:kind==='security_question'?accounts:undefined,notes,question,answer,codes:batch});
    await onSave(item);clear();setShowEditor(false);
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar o registro.');}finally{setWorking(false);}}
  async function updateStatus(item:VaultItem,index:number,status:RecoveryCode['status']){setError('');setWorking(true);
    try{await onSave(markRecoveryCode(item,index,status));}catch(e){setError(e instanceof Error?e.message:'Erro ao atualizar.');}finally{setWorking(false);}}
  const toggle=(id:string)=>setRevealed(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  return <section className="vaultList" aria-label="Segurança e recuperação">
    <div className="sectionHeading securitySectionHeading">
      <div><span className="eyebrow">ACESSO DE EMERGÊNCIA</span><div className="securityHeadingTitle"><h2>Segurança e recuperação</h2>
        <button type="button" className="securityHelpButton" aria-label="Informações sobre segurança e recuperação" aria-controls="security-help-panel"
          aria-expanded={showHelp} onClick={()=>setShowHelp(v=>!v)}>?</button></div></div>
      <button type="button" className={showEditor?'secondary':'primary'} aria-expanded={showEditor} aria-controls="security-editor"
        disabled={working} onClick={()=>{if(showEditor)clear();else setError('');setShowEditor(v=>!v);}}>{showEditor?'Cancelar':'＋ Novo'}</button>
    </div>
    {showHelp&&<div className="securityHelpPanel" id="security-help-panel" role="note">
      <p className="muted">Guarde códigos de recuperação emitidos pelo Google, Microsoft, GitHub ou outros provedores, e respostas de perguntas de segurança. Nenhum código de conta externa é gerado pelo Meu Cofre.</p>
      <p className="apiWizardWarning">Estes registros são cifrados, mas guardar senha e recuperação da mesma conta no mesmo cofre concentra riscos. Mantenha também uma cópia de emergência fora do dispositivo.</p>
    </div>}
    {showEditor&&<div className="securityEditor" id="security-editor">
      <div className="tabline"><button type="button" className={kind==='recovery'?'chosen':''} onClick={()=>switchKind('recovery')}>Códigos de recuperação</button>
        <button type="button" className={kind==='security_question'?'chosen':''} onClick={()=>switchKind('security_question')}>Pergunta de segurança</button></div>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void submit();}}>
        {kind==='recovery'&&<label className="field"><span>Fornecedor</span><select value={provider} onChange={e=>{const v=e.target.value as RecoveryProvider;setProvider(v);setService(providers.find(p=>p[0]===v)?.[1]||'Outro serviço');setCodesText('');}}>
          {providers.map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>}
        <label className="field"><span>Serviço</span><input value={service} maxLength={60} onChange={e=>setService(e.target.value)} placeholder="Ex.: Google"/></label>
        <label className="field"><span>Nome do registro</span><input required value={title} maxLength={120} onChange={e=>setTitle(e.target.value)} placeholder={kind==='recovery'?'Ex.: Códigos de emergência da conta principal':'Ex.: Pergunta de recuperação da conta'}/></label>
        {kind==='recovery'&&<EmailField label="E-mail da conta (opcional)" value={email} onChange={setEmail} options={emailOptions} onRegister={onRegisterEmail} disabled={working}/>}
        {kind==='recovery'?<>
          <label className="field"><span>Códigos (um por linha; não são exibidos na prévia)</span>
            <textarea rows={4} value={codesText} onChange={e=>setCodesText(e.target.value)} autoComplete="off" spellCheck={false} placeholder="Cole os códigos fornecidos pelo serviço"/></label>
          <div className="fileImportRow"><input type="file" accept=".txt,text/plain" hidden ref={file} onChange={e=>{const f=e.target.files?.[0];if(f)void loadFile(f);e.target.value='';}}/>
            <button type="button" className="secondary" disabled={working} onClick={()=>file.current?.click()}>↥ Importar arquivo TXT</button>
            <div className="fileImportMeta">{parsed&&<small className="muted">{parsed.codes.length} códigos identificados · {parsed.ignored} linhas ignoradas</small>}{parseError&&<small className="settingsError" role="alert">{parseError}</small>}</div></div>
          <p className="muted smallText">A importação descarta linhas que não correspondam ao formato selecionado. Revise a quantidade; nenhuma consulta ao serviço é feita.</p>
        </>:<>
          <SecurityAccountFields value={accounts} onChange={setAccounts} options={emailOptions} onRegister={onRegisterEmail} disabled={working}/>
          {accountError&&<p className="settingsError" role="alert">{accountError}</p>}
          <label className="field"><span>Pergunta do serviço</span><input required maxLength={250} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ex.: Qual era o nome..."/></label>
          <label className="field"><span>Resposta protegida</span><input type="password" required maxLength={8000} value={answer} onChange={e=>setAnswer(e.target.value)} autoComplete="off" spellCheck={false}/></label>
          <p className="muted smallText">Perguntas de segurança são um método de recuperação fraco. Não as utilize como autenticação do próprio Meu Cofre.</p>
        </>}
        <label className="field"><span>Observações (opcional)</span><textarea rows={2} maxLength={1500} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
        {error&&<p className="settingsError" role="alert">{error}</p>}
        <button className="primary" type="submit" disabled={working||!title.trim()||kind==='recovery'&&(!parsed||!!email&&!isValidEmail(email))||kind==='security_question'&&!!accountError}>{working?'Salvando…':'Salvar criptografado'}</button>
      </form>
    </div>}
    <h3 className="securitySubheading">Registros de segurança ({securityItems.length})</h3>
    {!showEditor&&error&&<p className="settingsError" role="alert">{error}</p>}
    <div className="securityList">{securityItems.map(item=>{
      const linked=item.category==='security_question'?securityAccountEmails(item):item.email?[item.email]:[];
      return <div className="securityEntry" key={item.id}>
      <div className="securityRow"><div><strong>{item.title}</strong><small className="muted">{item.service||'Sem serviço'} · {linked.length>1?`${linked.length} contas`:linked[0]||'Sem e-mail'} · {item.category==='recovery'?`${item.recoveryCodes?.length||0} código(s)`:'Pergunta de segurança'}</small></div>
        <button className="secondary tiny" type="button" onClick={()=>{setActive(active===item.id?null:item.id);setRevealed([]);}}>{active===item.id?'Fechar':'Gerenciar'}</button></div>
      {activeItem?.id===item.id&&<div className="securityDetails">
        {item.category==='recovery'&&item.recoveryCodes?.map((code,index)=>{
          const id=`${item.id}-${index}`;return <div className="securityCodeRow" key={id}>
            <code>{revealed.includes(id)?code.value:'•••• ••••'}</code>
            <button type="button" className="secondary tiny" onClick={()=>toggle(id)}>{revealed.includes(id)?'Ocultar':'Mostrar'}</button>
            <button type="button" className="secondary tiny" onClick={()=>void navigator.clipboard.writeText(code.value).catch(()=>setError('Falha ao copiar o código.'))}>Copiar</button>
            <select aria-label={`Situação do código ${index+1}`} value={code.status} disabled={working} onChange={e=>void updateStatus(item,index,e.target.value as RecoveryCode['status'])}>
              <option value="available">Disponível</option><option value="used">Utilizado</option><option value="revoked">Revogado</option>
            </select></div>;
        })}
        {item.category==='security_question'&&<>
          {linked.length>0&&<div className="securityLinkedAccounts"><strong>Contas associadas ({linked.length})</strong><ul>{linked.map(address=><li key={address}>{address}</li>)}</ul></div>}
          <p><strong>{item.securityQuestion||'Pergunta não informada'}</strong></p>
          <code>{revealed.includes(item.id)?item.secret:'••••••••'}</code>
          <div className="compactActions"><button className="secondary tiny" type="button" onClick={()=>toggle(item.id)}>{revealed.includes(item.id)?'Ocultar':'Mostrar'} resposta</button>
            <button className="secondary tiny" type="button" onClick={()=>void navigator.clipboard.writeText(item.secret).catch(()=>setError('Falha ao copiar.'))}>Copiar resposta</button></div></>}
        {item.notes&&<p className="muted smallText">{item.notes}</p>}
        <div className="compactActions">{item.category==='security_question'&&<button className="secondary tiny" type="button" onClick={()=>onEdit(item)}>Editar pergunta e contas</button>}
          <button className="danger tiny" type="button" disabled={working} onClick={()=>void onDelete(item)}>Excluir registro</button></div>
      </div>}
    </div>;})}{!securityItems.length&&<p className="muted">Nenhum código ou pergunta de recuperação cadastrado.</p>}</div>
  </section>;
}
