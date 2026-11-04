'use client';
import { useEffect, useState } from 'react';
import type { OnlineSettings } from '@/lib/types';
import { validateOnlineSettings } from '@/lib/crypto-client';

type Props = {
  current: OnlineSettings;
  onSave: (settings: OnlineSettings) => Promise<void>;
  saving: boolean;
};

/** Editor local de preferências; apenas o formulário cifrado sai do dispositivo. */
export default function OnlineSettingsPanel({current, onSave, saving}: Props) {
  const [form, setForm] = useState<OnlineSettings>(() => ({...current, projects:[...current.projects]}));
  const [project, setProject] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { setForm({...current,projects:[...current.projects]});setError(''); }, [current]);
  const dirty = JSON.stringify(form) !== JSON.stringify(current);
  function addProject() {
    const name=project.trim();
    if (!name || name.length > 60 || form.projects.length >= 40) { setError('Informe um nome entre 1 e 60 caracteres; máximo de 40 projetos.');return; }
    if (form.projects.some(x=>x.toLowerCase()===name.toLowerCase())) {setError('Projeto já cadastrado.');return;}
    setForm({...form,projects:[...form.projects,name]});setProject('');setError('');
  }
  async function save() {
    try {setError('');await onSave(validateOnlineSettings({...form,emails:current.emails}));}
    catch(e) {setError(e instanceof Error ? e.message : 'Não foi possível salvar.');}
  }
  return <div className="settingsGrid">
    <section className="settingsCard">
      <span className="eyebrow">PERSONALIZAÇÃO ONLINE</span>
      <h3>Aparência e visualização</h3>
      <p className="muted">Essas preferências ficam criptografadas no MongoDB e são aplicadas após desbloquear o cofre em qualquer aparelho.</p>
      <div className="settingGroup"><strong>Tema</strong><div className="settingChoices">
        {([['dark','Preto'],['light','Claro (padrão)'],['system','Sistema']] as const).map(([value,label])=><button key={value} type="button" aria-pressed={form.theme===value} className={form.theme===value?'selected':''} onClick={()=>setForm({...form,theme:value})}>{label}</button>)}
      </div></div>
      <div className="settingGroup"><strong>Visualização dos registros</strong><div className="settingChoices">
        {([['compact','Compacta'],['cards','Cartões'],['table','Tabela']] as const).map(([value,label])=><button key={value} type="button" aria-pressed={form.view===value} className={form.view===value?'selected':''} onClick={()=>setForm({...form,view:value,viewSelection:'explicit'})}>{label}</button>)}
      </div><p className="muted smallText">Compacta reúne os registros em linhas e permite recolher os serviços. Cartões e Tabela continuam disponíveis.</p></div>
      <label className="field settingGroup"><span>Bloquear por inatividade</span>
        <select value={form.autoLockMinutes} onChange={e=>setForm({...form,autoLockMinutes:Number(e.target.value) as OnlineSettings['autoLockMinutes']})}>
          {[1,5,10,15,30].map(n=><option key={n} value={n}>{n} {n===1?'minuto':'minutos'}</option>)}
        </select>
        <small className="muted">O bloqueio ocorre neste navegador. Também será preciso desbloquear novamente após recarregar a página.</small>
      </label>
    </section>
    <section className="settingsCard">
      <span className="eyebrow">ORGANIZAÇÃO ONLINE</span>
      <h3>Projetos</h3>
      <p className="muted">Crie nomes para organizar registros. Eles ficam cifrados junto com as preferências.</p>
      <div className="settingProjectRow">
        <label className="field"><span>Nome do projeto</span><input maxLength={60} autoComplete="off" value={project} placeholder="Ex.: Vigia IA" onChange={e=>setProject(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addProject();}}}/></label>
        <button type="button" className="secondary" onClick={addProject}>Adicionar</button>
      </div>
      <div className="projectPills">
        {form.projects.length===0?<span className="muted">Nenhum projeto cadastrado.</span>:
          form.projects.map(name=><span key={name} className="projectPill">{name}<button type="button" aria-label={`Remover ${name}`} onClick={()=>setForm({...form,projects:form.projects.filter(p=>p!==name)})}>×</button></span>)}
      </div>
      <p className="muted settingNote">Remover um nome desta lista não apaga registros existentes.</p>
    </section>
    <section className="settingsCard settingWide">
      <div className="settingsFooter">
        <div><h3>Salvar alterações na nuvem</h3><p className="muted">Somente o texto cifrado será enviado ao servidor. A senha mestra não é enviada.</p></div>
        <button className="primary" type="button" onClick={()=>void save()} disabled={!dirty||saving}>{saving?'Salvando…':'Salvar configurações'}</button>
      </div>
      {error&&<p role="alert" className="settingsError">{error}</p>}
    </section>
  </div>;
}
