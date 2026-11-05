'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {apiRecordTitle,detectApiKey} from '@/lib/api-key-detection';
import {canonicalVerifier,findKeyDuplicates,verificationMeta} from '@/lib/api-verification';
import type {VerificationResult} from '@/lib/api-verification';
import type {VaultItem} from '@/lib/types';
import {isValidEmail,normalizeEmail} from '@/lib/email-catalog';
import EmailField from './EmailField';

const SUGGESTIONS = [
  'GitHub','GitLab','OpenAI','OpenRouter','Anthropic','Gemini','Google Maps',
  'Google APIs','Groq','Hugging Face','Cloudflare API Token','Cloudflare / R2','Vercel','MongoDB',
  'ElevenLabs','Geoapify','OpenRouteService','Supabase','Stripe',
  'AWS','Telegram','Slack','SendGrid','Outros',
];
const resultLabel:Record<VerificationResult['status'],string>={valid:'Autenticada pelo serviço',invalid:'Rejeitada pelo serviço',inconclusive:'Não foi possível determinar'};
const reasonLabel:Record<VerificationResult['reason'],string>={authenticated:'A autenticação foi aceita no endpoint consultado.',unauthorized:'O provedor recusou a autenticação.',blocked:'Acesso limitado, bloqueado ou sem permissão para este endpoint.',unavailable:'Resposta indisponível ou inesperada.', 'network-error':'Rede indisponível ou tempo excedido.',expired:'Token desativado ou expirado.'};

type Draft = Omit<VaultItem,'id'|'updatedAt'>;
type Props = {
  existingItems: readonly VaultItem[];
  existingServices:string[];
  existingProjects:string[];
  emailOptions:readonly string[];
  onRegisterEmail:(email:string)=>Promise<void>;
  busy:boolean;
  error:string;
  onClose:()=>void;
  onManual:()=>void;
  onSave:(item:Draft)=>void;
};
/** O segredo fica somente na memória do navegador até a gravação cifrada. */
export default function ApiKeyWizard({existingItems,existingServices,existingProjects,emailOptions,onRegisterEmail,busy,error,onClose,onManual,onSave}:Props) {
  const [step,setStep]=useState(1);
  const [secret,setSecret]=useState('');
  const [visible,setVisible]=useState(false);
  const [service,setService]=useState('');
  const [title,setTitle]=useState('');
  const [accountName,setAccountName]=useState('');
  const [project,setProject]=useState('');
  const [email,setEmail]=useState('');
  const [notes,setNotes]=useState('');
  const [favorite,setFavorite]=useState(false);
  const [consent,setConsent]=useState(false);
  const [checking,setChecking]=useState(false);
  const [checkError,setCheckError]=useState('');
  const [verification,setVerification]=useState<VerificationResult|null>(null);
  const [allowDuplicate,setAllowDuplicate]=useState(false);
  const [allowInvalid,setAllowInvalid]=useState(false);
  const activeRequest=useRef<AbortController|null>(null);
  const suggestedAccount=useRef<string|null>(null);
  useEffect(()=>()=>{activeRequest.current?.abort();},[]);
  const detection=useMemo(()=>detectApiKey(secret),[secret]);
  const duplicates=useMemo(()=>findKeyDuplicates(secret,existingItems),[secret,existingItems]);
  const availableVerifier=useMemo(()=>canonicalVerifier(service),[service]);
  const services=useMemo(()=>[...new Set([...SUGGESTIONS,...existingServices])].filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR')),[existingServices]);
  const validSecret=secret.trim().length>0&&secret.trim().length<=8000&&!/[\r\n\0]/.test(secret);
  const validService=service.trim().length>0&&service.trim().length<=60;
  const validTitle=title.trim().length>0&&title.trim().length<=120;
  const validAccount=accountName.trim().length>0&&accountName.trim().length<=60;
  const validReview=validSecret&&validService&&validTitle&&validAccount&&project.trim().length<=60&&(!email||isValidEmail(email))&&
    (!duplicates.length||allowDuplicate)&&(!verification||verification.status!=='invalid'||allowInvalid);

  function resetVerification() {
    if(suggestedAccount.current&&accountName===suggestedAccount.current)setAccountName('');
    suggestedAccount.current=null;
    activeRequest.current?.abort();activeRequest.current=null;
    setChecking(false);setConsent(false);setVerification(null);setCheckError('');setAllowInvalid(false);
  }
  const advance=()=>{
    if(step===1&&validSecret){
      const recognized=detection.status==='identified'?detection.service:'';
      if(!service)setService(recognized);
      if(!title)setTitle(apiRecordTitle(recognized));
      setStep(2);
    }else if(step===2&&validService&&validTitle&&!checking)setStep(3);
    else if(step===3&&validAccount&&(!email||isValidEmail(email)))setStep(4);
  };
  async function verify() {
    if(checking||!availableVerifier||!consent||!validSecret)return;
    const controller=new AbortController();activeRequest.current=controller;
    setChecking(true);setCheckError('');setVerification(null);
    try {
      const response=await fetch('/api/verify-key',{
        method:'POST',credentials:'same-origin',cache:'no-store',signal:controller.signal,
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({service:availableVerifier,secret:secret.trim(),consent:true}),
      });
      if(!response.ok)throw new Error('Falha na verificação. Confirme a sessão ou tente novamente.');
      const data:VerificationResult=await response.json();
      if(controller.signal.aborted)return;
      if(data.provider!==availableVerifier||!['valid','invalid','inconclusive'].includes(data.status)||
        !Number.isFinite(Date.parse(data.checkedAt)))throw new Error('Resultado inesperado.');
      setVerification(data);
      if(data.status==='valid'&&data.accountSuggestion&&!accountName.trim()){setAccountName(data.accountSuggestion);suggestedAccount.current=data.accountSuggestion;}
    }catch {
      if(!controller.signal.aborted)setCheckError('Não foi possível consultar o provedor. Você pode salvar como não verificada.');
    }finally {if(activeRequest.current===controller){activeRequest.current=null;setChecking(false);}}
  }
  const submit=(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(busy||checking)return;
    if(step!==4){advance();return;}
    if(!validReview)return;
    onSave({
      title:title.trim(),category:'api',account:project.trim(),accountName:accountName.trim(),
      service:service.trim(),project:project.trim(),email:email?normalizeEmail(email):undefined,favorite,secret:secret.trim(),url:'',notes:notes.trim(),
      ...(verification?verificationMeta(verification):{}),
    });
  };
  return <div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy&&!checking)onClose();}}>
    <div className="modal apiWizardModal" role="dialog" aria-modal="true" aria-label="Cadastro guiado de chave de API">
      <div className="modalTop"><div><span className="eyebrow">NOVO REGISTRO · API</span><h2>Cadastro inteligente</h2></div>
        <button type="button" className="ghost tiny" disabled={busy||checking} aria-label="Fechar cadastro" onClick={onClose}>✕</button></div>
      <ol className="apiWizardSteps" aria-label="Etapas do cadastro">
        {['Chave','Serviço/projeto','Conta','Revisão'].map((label,index)=><li key={label} className={index+1===step?'active':index+1<step?'complete':''} aria-current={index+1===step?'step':undefined}><span>{index+1}</span><small>{label}</small></li>)}
      </ol>
      <form className="formGrid" onSubmit={submit}>
        {step===1&&<>
          <p className="muted smallText">Cole a chave. O reconhecimento por prefixo ocorre somente neste navegador. Nenhum provedor será consultado automaticamente.</p>
          <label className="field" htmlFor="api-wizard-secret"><span>Chave de API</span></label>
          <div className="recordSecretInput"><input id="api-wizard-secret" autoFocus type={visible?'text':'password'} autoComplete="off" spellCheck={false} value={secret} maxLength={8000}
            onChange={e=>{setSecret(e.target.value);setService('');setTitle('');resetVerification();setAllowDuplicate(false);}} placeholder="Cole a chave aqui"/>
            <button type="button" className="secondary tiny" aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?'Ocultar':'Mostrar'}</button></div>
          <p className="muted smallText">{secret.length?detection.explanation:'Nenhuma chave é validada remotamente sem consentimento.'}</p>
          {secret.length>0&&!validSecret&&<p className="apiWizardWarning" role="alert">Use uma única linha com até 8.000 caracteres e sem caracteres nulos.</p>}
          {duplicates.length>0&&<p className="apiWizardWarning" role="status">Esta chave já consta em {duplicates.length} registro(s) do cofre desbloqueado. Você poderá revisar as duplicatas antes de salvar.</p>}
        </>}
        {step===2&&<>
          <div className="apiWizardDetection" aria-live="polite"><b>{detection.status==='identified'?'Serviço sugerido':detection.status==='possible'?'Identificação ambígua':'Serviço não identificado'}</b><p>{detection.explanation}</p></div>
          <label className="field"><span>Serviço (confirme ou corrija)</span><input list="api-wizard-services" value={service} maxLength={60} autoComplete="off"
            onChange={e=>{const chosen=e.target.value;resetVerification();setService(chosen);if(!title.trim()||title===apiRecordTitle(service))setTitle(apiRecordTitle(chosen));}} placeholder="Ex.: GitHub, Gemini, Outros" required/>
            <datalist id="api-wizard-services">{services.map(name=><option key={name} value={name}/>)}</datalist></label>
          <label className="field"><span>Nome do registro</span><input value={title} maxLength={120} autoComplete="off" onChange={e=>setTitle(e.target.value)} required placeholder="Ex.: API principal"/></label>
          <label className="field"><span>Nome do projeto (opcional)</span><input list="api-wizard-projects" value={project} maxLength={60} onChange={e=>setProject(e.target.value)} autoComplete="off" placeholder="Ex.: Vigia IA, Uai Cortes"/>
            <datalist id="api-wizard-projects">{existingProjects.map(name=><option key={name} value={name}/>)}</datalist></label>
          <p className="muted smallText">Escolha um projeto existente ou escreva outro. O aplicativo não deduz o projeto a partir da chave.</p>
          <section className="apiVerifyPanel" aria-label="Verificação opcional">
            <strong>Verificar no serviço (opcional)</strong>
            {availableVerifier?<>
              <p className="muted smallText">Somente após seu consentimento, o servidor do Meu Cofre recebe temporariamente a chave e consulta <b>{availableVerifier}</b> por HTTPS. O servidor não grava a chave, mas a verificação não é totalmente local.{availableVerifier==='GitLab'?' Disponível apenas para GitLab.com.':''}</p>
              <label className="inlineCheck"><input type="checkbox" checked={consent} disabled={checking} onChange={e=>setConsent(e.target.checked)}/>Autorizo enviar esta chave ao serviço confirmado para verificação</label>
              <button type="button" className="secondary" onClick={()=>void verify()} disabled={!consent||checking||!validSecret}>{checking?'Verificando…':'Verificar chave agora'}</button>
            </>:<p className="muted smallText">Este provedor não tem verificação configurada (incluindo chaves R2/S3, que não são tokens Bearer do Cloudflare). Você pode continuar e salvar como não verificada.</p>}
            {verification&&<div className="apiVerifyResult" role="status"><b>{resultLabel[verification.status]}</b><p>{reasonLabel[verification.reason]}</p>
              {verification.accountSuggestion&&<p>Conta sugerida: <b>{verification.accountSuggestion}</b></p>}
              {verification.keyLabel&&<p>Rótulo informado pelo serviço: {verification.keyLabel}</p>}
              {verification.scopes?.length&&<p>Escopos informados: {verification.scopes.join(', ')}</p>}
              {verification.expiresAt&&<p>Expiração informada: {verification.expiresAt.slice(0,10)}</p>}
              <small>Resultado pontual, não garantia de acesso a todos os recursos.</small></div>}
            {checkError&&<p className="apiWizardWarning" role="alert">{checkError}</p>}
          </section>
        </>}
        {step===3&&<>
          <label className="field"><span>Nome da conta *</span><input autoFocus value={accountName} maxLength={60} onChange={e=>{setAccountName(e.target.value);suggestedAccount.current=null;}} autoComplete="off" placeholder="Ex.: Conta pessoal" required/></label>
          <p className="muted smallText">{verification?.accountSuggestion?'O serviço sugeriu uma conta. Confirme ou altere antes de salvar.':'Informe um apelido para a conta. A identidade não pode ser deduzida de qualquer chave.'}</p>
          <EmailField value={email} onChange={setEmail} options={emailOptions} onRegister={onRegisterEmail} disabled={busy||checking}
            hint="Escolha um endereço já cadastrado ou informe outro; a verificação do serviço não garante conhecer o e-mail do titular."/>

          <label className="inlineCheck"><input type="checkbox" checked={favorite} onChange={e=>setFavorite(e.target.checked)}/>★ Favorito</label>
          <details className="optionalNotes"><summary>Observações (opcional)</summary><label className="field"><span>Observações</span><textarea rows={3} maxLength={5000} value={notes} onChange={e=>setNotes(e.target.value)}/></label></details>
        </>}
        {step===4&&<>
          <p className="muted smallText">Confira os dados. A chave permanece oculta e será criptografada no navegador antes de salvar.</p>
          <dl className="apiWizardReview"><div><dt>Serviço</dt><dd>{service}</dd></div><div><dt>Registro</dt><dd>{title}</dd></div>
            <div><dt>Conta</dt><dd>{accountName}</dd></div><div><dt>E-mail</dt><dd>{email||'Não informado'}</dd></div><div><dt>Projeto</dt><dd>{project.trim()||'Sem projeto'}</dd></div>
            <div><dt>Verificação</dt><dd>{verification?resultLabel[verification.status]:'Não verificada'}</dd></div>
            {verification?.scopes?.length&&<div><dt>Escopos</dt><dd>{verification.scopes.join(', ')}</dd></div>}
            {verification?.expiresAt&&<div><dt>Expiração</dt><dd>{verification.expiresAt.slice(0,10)}</dd></div>}
            <div><dt>Chave</dt><dd aria-label="Chave oculta">••••••••••••</dd></div></dl>
          {duplicates.length>0&&<div className="apiWizardWarning" role="alert"><b>Possível duplicidade: mesma chave encontrada</b>
            <ul>{duplicates.map(item=><li key={item.id}>{item.title} · {item.service||'Sem serviço'}{item.accountName?` · ${item.accountName}`:''}</li>)}</ul>
            <label className="inlineCheck"><input type="checkbox" checked={allowDuplicate} onChange={e=>setAllowDuplicate(e.target.checked)}/>Entendi e quero guardar outra cópia desta chave</label></div>}
          {verification?.status==='invalid'&&<div className="apiWizardWarning" role="alert"><p>O serviço recusou a autenticação. Revise a chave antes de salvar.</p>
            <label className="inlineCheck"><input type="checkbox" checked={allowInvalid} onChange={e=>setAllowInvalid(e.target.checked)}/>Salvar mesmo com verificação inválida</label></div>}
          <p className="muted smallText">O histórico guardará somente o status, a data e o provedor. A validade pode mudar após o cadastro.</p>
        </>}
        {error&&<p className="apiWizardWarning" role="alert">{error}</p>}
        <div className="modalActions apiWizardActions">
          {step>1&&<button type="button" className="secondary" disabled={busy||checking} onClick={()=>setStep(n=>n-1)}>Voltar</button>}
          {step===1&&<button type="button" className="secondary" disabled={busy} onClick={onManual}>Cadastro manual</button>}
          <button type="submit" className="primary" disabled={busy||checking||(step===1&&!validSecret)||(step===2&&(!validService||!validTitle))||(step===3&&(!validAccount||(email&&!isValidEmail(email))))||(step===4&&!validReview)}>
            {busy?'Salvando…':step===4?'Confirmar e salvar criptografado':'Próximo'}</button>
        </div>
      </form>
    </div>
  </div>;
}
