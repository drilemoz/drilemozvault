'use client';
import {useMemo, useState} from 'react';
import type {FormEvent} from 'react';
import {apiRecordTitle, detectApiKey} from '@/lib/api-key-detection';
import type {VaultItem} from '@/lib/types';

const SUGGESTIONS = [
  'GitHub','GitLab','OpenAI','OpenRouter','Anthropic','Gemini','Google Maps',
  'Google APIs','Groq','Hugging Face','Cloudflare / R2','Vercel','MongoDB',
  'ElevenLabs','Geoapify','OpenRouteService','Supabase','Stripe',
  'AWS','Telegram','Slack','SendGrid','Outros',
];

type Draft = Omit<VaultItem,'id'|'updatedAt'>;
type Props = {
  existingServices: string[];
  existingProjects: string[];
  busy: boolean;
  error: string;
  onClose: () => void;
  onManual: () => void;
  onSave: (item: Draft) => void;
};

/** O segredo fica somente no estado em memória do componente, desmontado ao cancelar/confirmar. */
export default function ApiKeyWizard({existingServices,existingProjects,busy,error,onClose,onManual,onSave}:Props) {
  const [step,setStep] = useState(1);
  const [secret,setSecret] = useState('');
  const [visible,setVisible] = useState(false);
  const [service,setService] = useState('');
  const [title,setTitle] = useState('');
  const [accountName,setAccountName] = useState('');
  const [project,setProject] = useState('');
  const [notes,setNotes] = useState('');
  const [favorite,setFavorite] = useState(false);
  const detection = useMemo(()=>detectApiKey(secret),[secret]);
  const services = useMemo(()=>[...new Set([...SUGGESTIONS,...existingServices])].filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR')),[existingServices]);
  const validSecret = secret.trim().length > 0 && secret.trim().length <= 8000 && !/[\r\n\0]/.test(secret);
  const validService = service.trim().length > 0 && service.trim().length <= 60;
  const validTitle = title.trim().length > 0 && title.trim().length <= 120;
  const validAccount = accountName.trim().length > 0 && accountName.trim().length <= 60;

  const advance = () => {
    if (step===1 && validSecret) {
      // A escolha anterior só muda se o usuário tiver alterado a chave na primeira etapa.
      const recognized = detection.status==='identified' ? detection.service : '';
      if (!service) setService(recognized);
      if (!title) setTitle(apiRecordTitle(recognized));
      setStep(2);
    } else if (step===2 && validService && validTitle) setStep(3);
    else if (step===3 && validAccount) setStep(4);
  };
  const submit = (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    if (step!==4) {advance();return;}
    if (!validSecret || !validService || !validTitle || !validAccount || project.trim().length>60) return;
    onSave({
      title:title.trim(),category:'api',account:project.trim(),accountName:accountName.trim(),
      service:service.trim(),project:project.trim(),favorite,secret:secret.trim(),url:'',notes:notes.trim(),
    });
  };
  return <div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
    <div className="modal apiWizardModal" role="dialog" aria-modal="true" aria-label="Cadastro guiado de chave de API">
      <div className="modalTop"><div><span className="eyebrow">NOVO REGISTRO · API</span><h2>Cadastro guiado</h2></div>
        <button type="button" className="ghost tiny" disabled={busy} aria-label="Fechar cadastro" onClick={onClose}>✕</button></div>
      <ol className="apiWizardSteps" aria-label="Etapas do cadastro">
        {['Chave','Serviço','Conta','Revisão'].map((label,index)=><li key={label} className={index+1===step?'active':index+1<step?'complete':''} aria-current={index+1===step?'step':undefined}><span>{index+1}</span><small>{label}</small></li>)}
      </ol>
      <form className="formGrid" onSubmit={submit}>
        {step===1&&<>
          <p className="muted smallText">Cole sua chave. A análise é feita somente neste navegador, sem consultar o provedor ou enviar a chave para identificar o serviço.</p>
          <label className="field" htmlFor="api-wizard-secret"><span>Chave de API</span></label>
          <div className="recordSecretInput"><input id="api-wizard-secret" autoFocus type={visible?'text':'password'} autoComplete="off" spellCheck={false} value={secret} maxLength={8000}
            onChange={e=>{setSecret(e.target.value);setService('');setTitle('');}} placeholder="Cole a chave aqui"/>
            <button type="button" className="secondary tiny" aria-pressed={visible} onClick={()=>setVisible(v=>!v)}>{visible?'Ocultar':'Mostrar'}</button></div>
          <p className="muted smallText">{secret.length?detection.explanation:'Nenhuma chave é validada remotamente.'}</p>
          {secret.length>0&&!validSecret&&<p className="apiWizardWarning" role="alert">Use uma única linha com até 8.000 caracteres e sem caracteres nulos.</p>}
        </>}
        {step===2&&<>
          <div className="apiWizardDetection" aria-live="polite"><b>{detection.status==='identified'?'Serviço sugerido':detection.status==='possible'?'Identificação ambígua':'Serviço não identificado'}</b>
            <p>{detection.explanation}</p></div>
          <label className="field"><span>Serviço (confirme ou corrija)</span><input list="api-wizard-services" value={service} maxLength={60} autoComplete="off"
            onChange={e=>{const chosen=e.target.value;setService(chosen);if(!title.trim()||title===apiRecordTitle(service))setTitle(apiRecordTitle(chosen));}} placeholder="Ex.: GitHub, Gemini, Outros" required/>
            <datalist id="api-wizard-services">{services.map(name=><option key={name} value={name}/>)}</datalist></label>
          <label className="field"><span>Nome do registro</span><input value={title} maxLength={120} autoComplete="off" onChange={e=>setTitle(e.target.value)} required placeholder="Ex.: API principal"/></label>
          <p className="muted smallText">Reconhecimento por formato não comprova titularidade, permissões ou validade. Você pode corrigir o serviço.</p>
        </>}
        {step===3&&<>
          <label className="field"><span>Nome da conta *</span><input autoFocus value={accountName} maxLength={60} onChange={e=>setAccountName(e.target.value)} autoComplete="off" placeholder="Ex.: Conta pessoal / Conta de trabalho" required/></label>
          <p className="muted smallText">Escolha um apelido para identificar a qual conta essa chave pertence. O aplicativo não descobre o titular automaticamente.</p>
          <label className="field"><span>Projeto (opcional)</span><input list="api-wizard-projects" value={project} maxLength={60} onChange={e=>setProject(e.target.value)} autoComplete="off" placeholder="Ex.: Vigia IA"/>
            <datalist id="api-wizard-projects">{existingProjects.map(name=><option key={name} value={name}/>)}</datalist></label>
          <label className="inlineCheck"><input type="checkbox" checked={favorite} onChange={e=>setFavorite(e.target.checked)}/>★ Favorito</label>
          <details className="optionalNotes"><summary>Observações (opcional)</summary><label className="field"><span>Observações</span><textarea rows={3} maxLength={5000} value={notes} onChange={e=>setNotes(e.target.value)}/></label></details>
        </>}
        {step===4&&<>
          <p className="muted smallText">Confira os dados antes de salvar. A chave permanece oculta e será criptografada no navegador antes do envio.</p>
          <dl className="apiWizardReview"><div><dt>Serviço</dt><dd>{service}</dd></div><div><dt>Nome</dt><dd>{title}</dd></div>
            <div><dt>Conta</dt><dd>{accountName}</dd></div><div><dt>Projeto</dt><dd>{project.trim()||'Sem projeto'}</dd></div>
            <div><dt>Chave</dt><dd aria-label="Chave oculta">••••••••••••</dd></div></dl>
          <p className="muted smallText">A detecção é uma sugestão local. Nenhuma validação da chave no serviço foi realizada.</p>
        </>}
        {error&&<p className="apiWizardWarning" role="alert">{error}</p>}
        <div className="modalActions apiWizardActions">
          {step>1&&<button type="button" className="secondary" disabled={busy} onClick={()=>setStep(n=>n-1)}>Voltar</button>}
          {step===1&&<button type="button" className="secondary" disabled={busy} onClick={onManual}>Cadastro manual</button>}
          <button type="submit" className="primary" disabled={busy||(step===1&&!validSecret)||(step===2&&(!validService||!validTitle))||(step===3&&!validAccount)}>
            {busy?'Salvando…':step===4?'Confirmar e salvar criptografado':'Próximo'}</button>
        </div>
      </form>
    </div>
  </div>;
}
