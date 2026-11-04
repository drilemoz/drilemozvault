'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { VaultEnvelope, VaultItem, SealedRecord, OnlineSettings, SealedSettings } from '@/lib/types';
import OnlineSettingsPanel from '@/components/OnlineSettingsPanel';
import EnvImportDialog from '@/components/EnvImportDialog';
import type { ParsedEnvEntry } from '@/lib/env-import';
import { isDuplicateEnv } from '@/lib/env-import';
import { groupByService, isServiceGroupExpanded } from '@/lib/record-view';
import { createVault, decryptItem, encryptItem, generateRecoveryCode, recoveryVerifier, unlockRecovery, unlockVault, decryptOnlineSettings, encryptOnlineSettings, defaultOnlineSettings, rewrapVaultWithRecovery } from '@/lib/crypto-client';

type Mode = 'loading'|'setup'|'recovery-display'|'login'|'recover'|'locked'|'open'|'error';
type Category = VaultItem['category'];
const catLabel:Record<Category,string> = {api:'Chave de API',login:'Login',token:'Token',note:'Nota segura'};
const catIcon:Record<Category,string> = {api:'⌘',login:'◈',token:'◇',note:'▤'};
const blank:Omit<VaultItem,'id'|'updatedAt'> = {title:'',category:'api',account:'',secret:'',url:'',notes:''};

async function call<T>(path: string, method = 'GET', payload?: unknown): Promise<T> {
  const response = await fetch(path,{
    method, cache:'no-store', credentials:'same-origin',
    headers: method === 'GET' ? undefined : {'Content-Type':'application/json'},
    body:method === 'GET'?undefined:JSON.stringify(payload ?? {}),
  });
  let data: Record<string,unknown> = {};
  try { data = (await response.json()) as Record<string,unknown>; } catch { /* falha controlada */ }
  if (!response.ok) {
    const description = typeof data.error === 'string' ? data.error : `Erro HTTP ${response.status}`;
    const reference = typeof data.reference === 'string' && /^[A-Z0-9]{12}$/.test(data.reference)
      ? ` Código de diagnóstico: ${data.reference}.`
      : '';
    throw new Error(`${description}${reference}`);
  }
  return data as T;
}
function fromData(data:{username:string;envelope:VaultEnvelope},setUser:(v:string)=>void,setEnvelope:(v:VaultEnvelope)=>void){setUser(data.username);setEnvelope(data.envelope);}
export default function Page(){
  const [mode,setMode]=useState<Mode>('loading');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [username,setUsername]=useState('');
  const [envelope,setEnvelope]=useState<VaultEnvelope|null>(null);
  const [key,setKey]=useState<CryptoKey|null>(null);
  const [configuredDatabase,setConfiguredDatabase]=useState('');
  const [loginPassword,setLoginPassword]=useState('');
  const [vaultPassword,setVaultPassword]=useState(''); // compatibilidade com cofres antigos e bloqueio da sessão
  const [recoveryCode,setRecoveryCode]=useState('');
  const [ack,setAck]=useState(false);
  const [unlockWithRecovery,setUnlockWithRecovery]=useState(false);
  const [items,setItems]=useState<VaultItem[]>([]);
  const [filter,setFilter]=useState<'all'|Category>('all');
  const [serviceFilter,setServiceFilter]=useState('all');
  const [search,setSearch]=useState('');
  const [editor,setEditor]=useState<VaultItem|null>(null);
  const [selectedRecord,setSelectedRecord]=useState<VaultItem|null>(null);
  const [revealSelected,setRevealSelected]=useState(false);
  const [expandedServices,setExpandedServices]=useState<Record<string,boolean>>({});
  const [isMobile,setIsMobile]=useState(false);
  const [showSecret,setShowSecret]=useState(false);
  const [showLoginPassword,setShowLoginPassword]=useState(false);
  const [importMsg,setImportMsg]=useState('');
  const [settings,setSettings]=useState<OnlineSettings>(defaultOnlineSettings);
  const [section,setSection]=useState<'records'|'settings'>('records');
  const [showEnvImport,setShowEnvImport]=useState(false);
  const [settingsBusy,setSettingsBusy]=useState(false);
  // Impede sobrescrever preferências antigas quando a leitura ou a descriptografia falha.
  const [settingsReadFailed,setSettingsReadFailed]=useState(false);
  const fileRef=useRef<HTMLInputElement|null>(null);

  useEffect(()=>{
    const query=window.matchMedia('(max-width: 640px)');
    const update=()=>setIsMobile(query.matches);
    update();query.addEventListener('change',update);
    return ()=>query.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    if(!selectedRecord)return;
    const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setSelectedRecord(null);};
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[selectedRecord]);

  useEffect(()=>{void (async()=>{
    try{
      const status=await call<{initialized:boolean;databaseName?:string}>('/api/status');
      setConfiguredDatabase(status.databaseName ?? '');
      if(!status.initialized){setMode('setup');return;}
      try{
        const user=await call<{username:string;envelope:VaultEnvelope}>('/api/auth/me');
        fromData(user,setUsername,setEnvelope);setMode('locked');
      }catch{setMode('login');}
    }catch(e){
      setError(e instanceof Error?e.message:'Falha de conexão.');
      setMode('error');
    }
  })();},[]);
  useEffect(()=>{
    // Não persiste tokens, senha ou chave de criptografia no navegador.
    document.documentElement.dataset.theme = mode==='open' ? settings.theme : 'dark';
    return ()=>{document.documentElement.dataset.theme='dark';};
  },[settings.theme,mode]);

  useEffect(()=>{
    if(mode!=='open')return;
    let lastActivity = Date.now();
    const touch = () => { lastActivity = Date.now(); };
    const events = ['pointerdown','keydown','touchstart','focus'];
    events.forEach(ev=>window.addEventListener(ev,touch,{passive:true}));
    const interval = window.setInterval(()=>{
      if(Date.now()-lastActivity >= settings.autoLockMinutes*60_000){
        // Trava ao sair ou ao voltar após longo período sem atividade.
        setKey(null);setItems([]);setEditor(null);setSelectedRecord(null);setShowEnvImport(false);setSettings({...defaultOnlineSettings,projects:[]});setSection('records');setMode('locked');
      }
    },5_000);
    return ()=>{events.forEach(ev=>window.removeEventListener(ev,touch));window.clearInterval(interval);};
  },[mode,settings.autoLockMinutes]);

  const services=useMemo(()=>[...new Set(items.map(it=>it.service?.trim()||'Sem serviço'))].sort((a,b)=>a.localeCompare(b,'pt-BR')),[items]);
  const filtered=useMemo(()=>items.filter(it=>(filter==='all'||it.category===filter)&&
    (serviceFilter==='all'||(it.service?.trim()||'Sem serviço')===serviceFilter)&&
    [it.title,it.category,it.account,it.service||'',it.project||'',it.url,it.notes].join(' ').toLowerCase().includes(search.toLowerCase()))
    .sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)),[items,filter,serviceFilter,search]);
  const groupedFiltered=useMemo(()=>groupByService(filtered),[filtered]);
  // Na tela pequena, registros legados com visualização "cards" (0.6.0)
  // usam Compacta por padrão. Uma escolha explícita em Configurações prevalece.
  const effectiveView = isMobile && settings.view==='cards' && !settings.viewSelection ? 'compact' : settings.view;
  const searchActive = Boolean(search.trim() || serviceFilter!=='all' || filter!=='all');
  const openDetails=(item:VaultItem)=>{setSelectedRecord(item);setRevealSelected(false);};

  async function perform(fn:()=>Promise<void>){setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Operação não concluída.');}finally{setBusy(false);}}
  // Primeira instalação em uma tela: o banco já está configurado no ambiente do servidor.
  // O código de recuperação só aparece após o cadastro ter sido confirmado no MongoDB.
  async function installVault(){await perform(async()=>{
    if(loginPassword.length<10||loginPassword.length>256||username.length<3){
      throw new Error('Confira o usuário e a senha (mínimo de 10 caracteres).');
    }
    const code=generateRecoveryCode();
    const created=await createVault(loginPassword,code);
    const verifier=await recoveryVerifier(code);
    const data=await call<{username:string;envelope:VaultEnvelope}>('/api/auth/setup','POST',{
      username,loginPassword,envelope:created.envelope,recoveryVerifier:verifier,
    });
    fromData(data,setUsername,setEnvelope);
    setKey(created.key);setItems([]);setRecoveryCode(code);setAck(false);
    setLoginPassword('');setVaultPassword('');setSection('records');
    setSettings({...defaultOnlineSettings,projects:[]});setSettingsReadFailed(false);
    setMode('recovery-display');
  });}
  async function finishSetup(){await perform(async()=>{
    if(!ack) throw new Error('Confirme que guardou o código de recuperação.');
    if(!key) throw new Error('Sessão de instalação perdida. Entre novamente.');
    await openWithKey(key);
  });}
  async function login(){await perform(async()=>{
    const data=await call<{username:string;envelope:VaultEnvelope}>('/api/auth/login','POST',{username,loginPassword});
    fromData(data,setUsername,setEnvelope);
    let vaultKey:CryptoKey|null=null;
    try { vaultKey=await unlockVault(data.envelope,loginPassword); } catch { /* cofre de versão anterior com senha separada */ }
    setLoginPassword('');
    if (!vaultKey) {
      setMode('locked');
      setError('Conta anterior com senhas separadas? Desbloqueie com a antiga senha do cofre ou use o código de recuperação.');
      return;
    }
    setMode('locked');
    await openWithKey(vaultKey);
  });}
  async function recoverLogin(){await perform(async()=>{
    if(loginPassword.length<10||loginPassword.length>256)throw new Error('A nova senha deve ter entre 10 e 256 caracteres.');
    const verifier=await recoveryVerifier(recoveryCode);
    const prepared=await call<{envelope:VaultEnvelope}>('/api/auth/recover','POST',{
      action:'prepare',recoveryVerifier:verifier,
    });
    // Primeiro reembrulha a chave localmente; só depois redefine o login no servidor.
    const newEnvelope=await rewrapVaultWithRecovery(prepared.envelope,recoveryCode,loginPassword);
    await call('/api/auth/recover','POST',{
      action:'commit',recoveryVerifier:verifier,newLoginPassword:loginPassword,newEnvelope,
    });
    setRecoveryCode('');setLoginPassword('');
    setError('Senha de acesso redefinida. Agora ela também desbloqueia o cofre. Entre novamente.');
    setMode('login');
  });}
  async function loadItems(cryptoKey:CryptoKey){
    const data=await call<{items:SealedRecord[]}>('/api/items');
    const output:VaultItem[]=[];
    let failures=0;
    for(const record of data.items){try{output.push(await decryptItem(cryptoKey,record));}catch{failures++;}}
    setItems(output);
    if(failures) setError(`${failures} registro(s) não puderam ser descriptografados. Não foram modificados.`);
  }
  async function loadSettings(vaultKey: CryptoKey): Promise<void> {
    const response = await call<{settings: SealedSettings | null}>('/api/settings');
    const loaded = response.settings
      ? await decryptOnlineSettings(vaultKey, response.settings)
      : {...defaultOnlineSettings, projects: []};
    setSettings(loaded);
    setSettingsReadFailed(false);
  }
  async function saveSettings(nextSettings: OnlineSettings): Promise<void> {
    if (!key || mode !== 'open') throw new Error('Desbloqueie o cofre para alterar as configurações.');
    if (settingsReadFailed) throw new Error('Não foi possível carregar as preferências existentes. Reabra o cofre antes de salvar para evitar sobrescrever dados antigos.');
    if (settingsBusy) throw new Error('Um salvamento já está em andamento.');
    setSettingsBusy(true);
    try {
      // O servidor recebe somente o envelope cifrado. O estado local muda após confirmação.
      const sealed = await encryptOnlineSettings(key, nextSettings);
      await call('/api/settings', 'PUT', sealed);
      setSettings(nextSettings);
    } finally {
      setSettingsBusy(false);
    }
  }
  async function openWithKey(vaultKey:CryptoKey){
    await loadItems(vaultKey);
    try {await loadSettings(vaultKey);} catch {setSettingsReadFailed(true);setError('Configurações online indisponíveis ou inválidas; registros preservados. O salvamento de preferências ficará bloqueado até um novo desbloqueio.');}
    setKey(vaultKey);setVaultPassword('');setRecoveryCode('');setSection('records');setShowEnvImport(false);setMode('open');
  }
  async function unlock(){await perform(async()=>{
    if(!envelope) throw new Error('Não há informações de criptografia.');
    const vaultKey=unlockWithRecovery?await unlockRecovery(envelope,recoveryCode):await unlockVault(envelope,vaultPassword);
    await openWithKey(vaultKey);
  });}
  function lock(){setKey(null);setItems([]);setEditor(null);setSelectedRecord(null);setShowEnvImport(false);setSettingsReadFailed(false);setSettings({...defaultOnlineSettings,projects:[]});setVaultPassword('');setRecoveryCode('');setSection('records');setMode('locked');}
  async function logout(){await perform(async()=>{await call('/api/auth/logout','POST',{});setKey(null);setItems([]);setEditor(null);setSelectedRecord(null);setShowEnvImport(false);setSettingsReadFailed(false);setSettings({...defaultOnlineSettings,projects:[]});setSection('records');setMode('login');});}
  async function save(item:VaultItem){await perform(async()=>{
    if(!key)throw new Error('O cofre está bloqueado.');
    if(!item.title.trim()||!item.secret.trim())throw new Error('Preencha o título e o valor protegido.');
    const exists=items.some(it=>it.id===item.id);
    const record={...item,updatedAt:new Date().toISOString()};
    await call(exists?`/api/items/${item.id}`:'/api/items', exists?'PUT':'POST',await encryptItem(key,record));
    setItems(prev=>exists?prev.map(it=>it.id===item.id?record:it):[record,...prev]);
    setEditor(null);setSelectedRecord(null);
  });}
  async function remove(item:VaultItem){
    if(!confirm(`Excluir “${item.title}”? Esta ação não pode ser desfeita.`))return;
    await perform(async()=>{await call(`/api/items/${item.id}`,'DELETE',{});setItems(prev=>prev.filter(it=>it.id!==item.id));setEditor(null);setSelectedRecord(null);});
  }
  async function copySecret(text:string){try{await navigator.clipboard.writeText(text);setImportMsg('Copiado. A área de transferência pode ser acessada por outros aplicativos.');}catch{setImportMsg('Não foi possível copiar neste navegador.');}}
  async function exportBackup(){await perform(async()=>{
    if(!envelope||!key)throw new Error('Desbloqueie o cofre primeiro.');
    const records=(await call<{items:SealedRecord[]}>('/api/items')).items;
    const encryptedSettings=(await call<{settings:SealedSettings|null}>('/api/settings')).settings;
    const output={format:'drilemoz-vault-backup',version:1,exportedAt:new Date().toISOString(),envelope,items:records,settings:encryptedSettings};
    const blob=new Blob([JSON.stringify(output,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;link.download=`drilemoz-vault-${new Date().toISOString().slice(0,10)}.vault-backup.json`;
    link.click();URL.revokeObjectURL(url);
    setImportMsg('Backup criptografado exportado. Guarde junto do recuperador offline em local seguro.');
  });}
  async function importBackup(file:File){await perform(async()=>{
    if(!key||!envelope)throw new Error('Desbloqueie o cofre primeiro.');
    if(file.size>10_000_000)throw new Error('Backup excede o limite de importação de 10 MB.');
    const value:unknown=JSON.parse(await file.text());
    if(!value||typeof value!=='object')throw new Error('Backup inválido.');
    const b=value as {format?:string;version?:number;items?:SealedRecord[];envelope?:VaultEnvelope;settings?:SealedSettings|null};
    if(b.format!=='drilemoz-vault-backup'||b.version!==1||!Array.isArray(b.items)||!b.envelope)throw new Error('Backup inválido.');
    // Impede restaurar registros cifrados com outra chave que não pertence à conta atual.
    if(JSON.stringify(b.envelope)!==JSON.stringify(envelope))throw new Error('Backup de outro cofre. Use o recuperador offline para consultar os dados.');
    const restoredSettings=b.settings ? await decryptOnlineSettings(key,b.settings) : null;
    let count=0;
    for(const record of b.items){
      if(items.some(it=>it.id===record.id))continue;
      const item=await decryptItem(key,record);
      const sealed=await encryptItem(key,item);
      await call('/api/items','POST',sealed);count++;
    }
    await loadItems(key);
    if(restoredSettings && confirm('Este backup contém configurações online. Deseja substituir suas preferências atuais pelas do arquivo?')){
      await call('/api/settings','PUT',await encryptOnlineSettings(key,restoredSettings));
      setSettings(restoredSettings);
    }
    setImportMsg(`${count} registros restaurados. Os itens já existentes foram preservados.`);
  });}

  async function importEnvEntries(entries:ParsedEnvEntry[],project:string) {
    if(!key)throw new Error('Desbloqueie o cofre para importar.');
    if(items.length+entries.length>500)throw new Error('Limite de 500 registros. Selecione menos itens.');
    const seen=new Set<string>();
    const unique=entries.filter(entry=>{
      const signature=`${entry.name.trim().toLowerCase()}|${project.toLowerCase()}`;
      if(seen.has(signature) || isDuplicateEnv(entry.name,project,items))return false;
      seen.add(signature);return true;
    });
    let imported=0;
    try {
      for(const entry of unique) {
        const record:VaultItem={
          ...blank,id:crypto.randomUUID(),title:entry.name,category:entry.category,
          service:entry.service,project,account:project,secret:entry.value,
          updatedAt:new Date().toISOString(),
        };
        await call('/api/items','POST',await encryptItem(key,record));
        imported++;
      }
    } catch(e) {
      // Atualiza a lista mesmo quando somente parte dos registros foi gravada.
      await loadItems(key);
      throw new Error(`${imported} registro(s) importado(s) antes da interrupção. Revise a lista antes de tentar novamente. ${e instanceof Error?e.message:''}`);
    }
    await loadItems(key);
    setImportMsg(`${imported} registro(s) importado(s) e criptografado(s). ${entries.length-imported} duplicado(s) ignorado(s).`);
  }

  const openEditor=(item?:VaultItem)=>{setEditor(item?{...item}:{...blank,id:crypto.randomUUID(),updatedAt:new Date().toISOString()});setShowSecret(false);};

  return <div className="shell">
    <header className="topbar"><div className="brand"><span className="brandLogo">⬡</span><span><b>DRILEMOZ VAULT</b><small>v0.7.0</small></span></div>
      <div className="headerRight">
        {mode==='open'&&<button className="headerIconButton" type="button" onClick={()=>{setSection('settings');window.scrollTo({top:0,behavior:'smooth'});}} title="Configurações" aria-label="Abrir configurações">⚙</button>}
        {(mode==='open'||mode==='locked')&&<button className="ghost tiny" onClick={mode==='open'?lock:()=>void logout()}>{mode==='open'?'Bloquear':'Sair'}</button>}</div>
    </header>
    {mode==='loading'&&<main className="authwrap"><div className="panel"><h1>Carregando o cofre…</h1><p className="muted">Verificando a configuração do servidor.</p></div></main>}
    {mode==='error'&&<main className="authwrap"><div className="panel authpanel">
      <span className="eyebrow">CONFIGURAÇÃO DO SERVIDOR</span><h1>Conexão indisponível</h1>
      <p className="muted" role="alert">{error}</p>
      <div className="info">Para a instalação inicial, informe <code>MONGODB_URI</code>, <code>MONGODB_DB</code> e <code>SESSION_SECRET</code> como variáveis de Produção na Vercel ou pelo Meu Vercel. Depois de salvar, publique uma vez para aplicar essas configurações.</div>
      <button className="primary" onClick={()=>location.reload()}>Verificar conexão</button>
    </div></main>}
    {mode==='setup'&&<main className="authwrap"><div className="panel authpanel">
      <span className="eyebrow">INSTALAÇÃO INICIAL</span><h1>Crie seu cofre.</h1>
      <p className="muted">Defina seu usuário e uma única senha. O banco será preparado automaticamente.</p>
      <div className="positiveMessage" role="status">✓ MongoDB conectado{configuredDatabase?` · Banco: ${configuredDatabase}`:''}</div>
      <form onSubmit={e=>{e.preventDefault();void installVault();}} className="formGrid">
        <Field label="Usuário" value={username} onChange={setUsername} placeholder="usuario" autoComplete="username"/>
        <AccountSecretField label="Senha de acesso" value={loginPassword} onChange={setLoginPassword} minimum={10} maximum={256} autoComplete="new-password"/>
        <button className="primary" disabled={busy||username.length<3||loginPassword.length<10}>
          {busy?'Instalando…':'Instalar e criar conta'}
        </button>
      </form>
      <p className="muted">Ao concluir, você receberá seu código de recuperação para guardar fora do celular.</p>
    </div></main>}
    {mode==='recovery-display'&&<main className="authwrap"><div className="panel authpanel">
      <span className="eyebrow">INSTALAÇÃO CONCLUÍDA</span><h1>Guarde seu código de recuperação.</h1>
      <p className="muted">Sua conta já foi criada. Anote este código fora do celular: ele permite recuperar a senha de acesso.</p>
      <div className="recoveryCode">{recoveryCode}</div>
      <button className="secondary" onClick={()=>void copySecret(recoveryCode)}>Copiar código</button>
      <label className="checkrow"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/>
        <span>Guardei meu código de recuperação.</span></label>
      <button className="primary full" disabled={!ack||busy} onClick={()=>void finishSetup()}>
        {busy?'Abrindo…':'Entrar no cofre'}
      </button>
    </div></main>}
    {mode==='login'&&<main className="authwrap"><div className="panel authpanel"><span className="eyebrow">ACESSO PRIVADO</span><h1>Bem-vindo de volta.</h1><p className="muted">Entre sem depender de e-mail ou autenticação no celular.</p>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void login();}}>
        <Field label="Usuário" value={username} onChange={setUsername} autoComplete="username" placeholder="Seu usuário"/>
        <Field label="Senha de acesso" value={loginPassword} onChange={setLoginPassword} type={showLoginPassword?'text':'password'} autoComplete="current-password"/>
        <label className="inlineCheck"><input type="checkbox" checked={showLoginPassword} onChange={e=>setShowLoginPassword(e.target.checked)}/>Mostrar senha</label>
        <button className="primary" disabled={busy}>{busy?'Entrando…':'Entrar no cofre'}</button>
      </form><button className="linkButton" onClick={()=>{setError('');setMode('recover');}}>Esqueci minha senha</button></div></main>}
    {mode==='recover'&&<main className="authwrap"><div className="panel authpanel"><span className="eyebrow">RECUPERAÇÃO OFFLINE</span><h1>Recuperar acesso.</h1><p className="muted">Use o código de recuperação para definir uma nova senha única de acesso. O código em si não será enviado ao servidor.</p>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void recoverLogin();}}>
        <Field label="Código de recuperação" value={recoveryCode} onChange={setRecoveryCode} type="password" autoComplete="off"/>
        <Field label="Nova senha de acesso (10+ caracteres)" value={loginPassword} onChange={setLoginPassword} type="password" autoComplete="new-password"/>
        <button className="primary" disabled={busy}>{busy?'Validando…':'Redefinir acesso'}</button>
      </form><button className="linkButton" onClick={()=>setMode('login')}>Voltar ao login</button></div></main>}
    {mode==='locked'&&<main className="authwrap"><div className="panel authpanel"><span className="eyebrow">COFRE TRANCADO</span><h1>Desbloquear registros.</h1><p className="muted">Olá, <b>{username}</b>. A chave que descriptografa seus registros não está armazenada no servidor.</p>
      <div className="tabline"><button className={!unlockWithRecovery?'chosen':''} onClick={()=>setUnlockWithRecovery(false)}>Senha</button><button className={unlockWithRecovery?'chosen':''} onClick={()=>setUnlockWithRecovery(true)}>Código de emergência</button></div>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void unlock();}}>
        {unlockWithRecovery?<Field label="Código de recuperação" value={recoveryCode} onChange={setRecoveryCode} type="password" autoComplete="off"/>:<Field label="Senha de acesso" value={vaultPassword} onChange={setVaultPassword} type="password" autoComplete="off"/>}
        <button className="primary" disabled={busy}>{busy?'Descriptografando…':'Desbloquear cofre'}</button>
      </form><button className="linkButton" onClick={()=>void logout()}>Sair da conta</button></div></main>}
    {mode==='open'&&<main className="dashboard">
      {section==='records'&&<section className="compactIntro">
        <div><span className="eyebrow">COFRE / {username}</span><h1>Meus registros</h1><p className="muted">{items.length} {items.length===1?'registro protegido':'registros protegidos'} no seu cofre</p></div>
        <div className="compactActions">
          <button className="primary" type="button" onClick={()=>openEditor()}>＋ Novo</button>
          <button className="secondary" type="button" onClick={()=>setShowEnvImport(true)}>↥ Importar ENV</button>
        </div>
      </section>}
      {section==='records'&&<>
      <section className="vaultList"><div className="compactSectionLabel"><span>Pesquisar credenciais</span></div>
        <div className="searchControls"><input className="search" placeholder="Buscar serviço, chave ou projeto" value={search} onChange={e=>setSearch(e.target.value)} aria-label="Buscar registros"/>
          <select aria-label="Filtrar por serviço" value={serviceFilter} onChange={e=>setServiceFilter(e.target.value)}><option value="all">Todos os serviços</option>{services.map(name=><option key={name} value={name}>{name}</option>)}</select>
        </div>
        <div className="filters">{([['all','Todos'],['api','APIs'],['login','Logins'],['token','Tokens'],['note','Notas']] as const).map(([v,label])=><button className={filter===v?'active':''} onClick={()=>setFilter(v)} key={v}>{label}</button>)}</div>
        {filtered.length ? effectiveView==='compact' ?
          <div className="compactServiceGroups" aria-label="Registros por serviço">
            {groupedFiltered.map(([service,records],index)=>{
              const expanded=isServiceGroupExpanded(service,index,expandedServices,searchActive);
              const panelId=`service-group-${index}`;
              return <section className="compactServiceGroup" key={service}>
                <button type="button" className="compactGroupHeader" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
                  onClick={()=>setExpandedServices(prev=>({...prev,[service]:!expanded}))}>
                  <span aria-hidden="true" className="compactGroupChevron">{expanded?'⌄':'›'}</span>
                  <span className="compactGroupName">{service}</span>
                  <span className="compactGroupCount">{records.length}</span>
                </button>
                {expanded&&<div id={panelId} className="compactGroupRows">
                  {records.map(item=><button type="button" className="compactRecordRow" key={item.id} onClick={()=>openDetails(item)}
                    aria-label={`Abrir ${item.title} de ${service}`}>
                    <span className="compactRecordIcon" aria-hidden="true">{catIcon[item.category]}</span>
                    <span className="compactRecordInfo">
                      <strong>{item.title}</strong>
                      <small>{catLabel[item.category]}{item.project||item.account?` · ${item.project||item.account}`:''}</small>
                    </span>
                    <span className="compactRecordArrow" aria-hidden="true">›</span>
                  </button>)}
                </div>}
              </section>;
            })}
          </div>
          : effectiveView==='cards' ? <div className="serviceGroups">{groupedFiltered.map(([service,records])=><section className="serviceGroup" key={service}><h3>{service} <span>{records.length}</span></h3>
            <div className="itemGrid">{records.map(item=><button className="itemCard" key={item.id} onClick={()=>openDetails(item)}><span className="itemIcon">{catIcon[item.category]}</span><span className="itemText"><b>{item.title}</b><small>{catLabel[item.category]} {(item.project||item.account)?`· ${item.project||item.account}`:''}</small></span><span className="itemArrow">›</span></button>)}</div>
          </section>)}</div>
          :<div className="tableScroll"><table className="recordsTable"><thead><tr><th>Registro</th><th>Tipo</th><th>Serviço</th><th>Projeto</th><th>Atualizado</th><th>Ação</th></tr></thead><tbody>
            {filtered.map(item=><tr key={item.id}><td>{item.title}</td><td>{catLabel[item.category]}</td><td>{item.service||'—'}</td><td>{item.project||item.account||'—'}</td><td>{item.updatedAt.slice(0,10)}</td><td><button type="button" className="secondary tiny" onClick={()=>openDetails(item)}>Abrir</button></td></tr>)}
          </tbody></table></div>
          :<div className="empty"><span>◇</span><h3>{items.length?'Nenhum resultado':'Seu cofre está vazio'}</h3><p>{items.length?'Mude a pesquisa ou filtro.':'Adicione uma chave ou importe um arquivo ENV.'}</p><button className="secondary" onClick={()=>openEditor()}>Criar registro</button></div>}
      </section>
      </>}
      {section==='settings'&&<section className="onlineSettingsSection"><div className="sectionHeading"><div><span className="eyebrow">PREFERÊNCIAS</span><h2>Configurações</h2></div><button className="secondary tiny" type="button" onClick={()=>setSection('records')}>← Registros</button></div>
        {settingsReadFailed&&<p className="settingsError" role="alert">Preferências não carregadas. Bloqueie e desbloqueie o cofre antes de salvar.</p>}
        <OnlineSettingsPanel current={settings} onSave={saveSettings} saving={settingsBusy||settingsReadFailed}/>
        <section className="backupBar"><div><h3>Backup criptografado</h3><p>Exportar ou restaurar um backup. Esta opção é diferente de importar variáveis ENV.</p></div><div className="backupActions"><input type="file" hidden ref={fileRef} accept="application/json,.json" onChange={async e=>{const file=e.target.files?.[0];if(file)await importBackup(file);e.target.value='';}}/><button className="secondary" type="button" onClick={()=>fileRef.current?.click()} disabled={busy}>Restaurar</button><button className="secondary" type="button" onClick={()=>void exportBackup()} disabled={busy}>Exportar</button></div></section>
        <details className="advancedDetails"><summary>Estrutura dos dados · Avançado</summary>
          <p className="muted">O MongoDB guarda documentos cifrados; esta seção não executa consultas diretas.</p>
          <div className="schemaGrid">
            <div className="settingsCard"><h3>users</h3><p>Conta, hash e dados de recuperação.</p></div>
            <div className="settingsCard"><h3>entries</h3><p>Registros criptografados e datas.</p></div>
            <div className="settingsCard"><h3>vault_settings</h3><p>Preferências criptografadas.</p></div>
          </div>
        </details>
      </section>}
      {importMsg&&<div className="notice" role="status">{importMsg}<button className="textOnly" onClick={()=>setImportMsg('')}>✕</button></div>}
      <p className="footnote">Drilemoz Vault · Dados criptografados no navegador.</p>
    </main>}
    {error&&mode!=='error'&&<div className="errorToast" role="alert">{error}<button onClick={()=>setError('')} aria-label="Fechar aviso">×</button></div>}
    {selectedRecord&&mode==='open'&&<div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedRecord(null);}}>
      <div className="modal quickRecordModal" role="dialog" aria-modal="true" aria-label={`Registro ${selectedRecord.title}`}>
        <div className="modalTop"><div><span className="eyebrow">REGISTRO PROTEGIDO</span><h2 className="quickRecordTitle">{selectedRecord.title}</h2></div>
          <button type="button" className="ghost tiny" autoFocus onClick={()=>setSelectedRecord(null)} aria-label="Fechar detalhes">✕</button></div>
        <div className="quickRecordTags"><span>{selectedRecord.service||'Sem serviço'}</span><span>{catLabel[selectedRecord.category]}</span>
          {(selectedRecord.project||selectedRecord.account)&&<span>{selectedRecord.project||selectedRecord.account}</span>}</div>
        <div className="quickSecretBox"><span className="quickSecretLabel">Valor protegido</span>
          <code className="quickSecretValue">{revealSelected?selectedRecord.secret:'••••••••••••••'}</code>
          <div className="quickSecretActions"><button type="button" className="secondary tiny" aria-pressed={revealSelected}
            onClick={()=>setRevealSelected(v=>!v)}>{revealSelected?'Ocultar':'Mostrar'}</button>
            <button type="button" className="secondary tiny" onClick={()=>void copySecret(selectedRecord.secret)}>Copiar</button></div>
        </div>
        {selectedRecord.notes&&<details className="quickNotes"><summary>Observações</summary><p>{selectedRecord.notes}</p></details>}
        <div className="quickRecordFooter"><button type="button" className="primary" onClick={()=>{const item=selectedRecord;setSelectedRecord(null);openEditor(item);}}>Editar registro</button>
          <button type="button" className="danger" disabled={busy} onClick={()=>void remove(selectedRecord)}>Excluir</button></div>
      </div>
    </div>}
    {editor&&mode==='open'&&<div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setEditor(null);}}><div className="modal" role="dialog" aria-modal="true" aria-label="Editar registro">
      <div className="modalTop"><div><span className="eyebrow">REGISTRO CRIPTOGRAFADO</span><h2>{items.some(it=>it.id===editor.id)?'Editar registro':'Novo registro'}</h2></div><button className="ghost tiny" onClick={()=>setEditor(null)} disabled={busy} aria-label="Fechar">✕</button></div>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void save(editor);}}>
        <Field label="Título" value={editor.title} onChange={v=>setEditor({...editor,title:v})} placeholder="Ex.: API de mapas"/>
        <label className="field"><span>Categoria</span><select value={editor.category} onChange={e=>setEditor({...editor,category:e.target.value as Category})}>{Object.entries(catLabel).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
        <div className="editorColumns"><label className="field"><span>Serviço (opcional)</span><input list="service-list" value={editor.service||''} autoComplete="off" maxLength={60} onChange={e=>setEditor({...editor,service:e.target.value})} placeholder="Ex.: GitHub"/><datalist id="service-list">{[...new Set(['GitHub','Cloudflare / R2','MongoDB','Cloudinary','Vercel','OpenRouter',...items.map(it=>it.service).filter((it):it is string=>Boolean(it))])].map(name=><option value={name} key={name}/>)}</datalist></label>
        <label className="field"><span>Projeto (opcional)</span><input list="online-project-list" value={editor.project??editor.account} autoComplete="off" maxLength={60} onChange={e=>setEditor({...editor,project:e.target.value,account:e.target.value})} placeholder="Ex.: Vigia IA"/><datalist id="online-project-list">{[...new Set([...settings.projects,...items.map(it=>it.project||it.account).filter(Boolean)])].map(name=><option value={name} key={name}/>)}</datalist></label></div>
        <div className="field"><label htmlFor="record-secret">Valor protegido</label><div className="recordSecretInput">
          <input id="record-secret" type={showSecret?'text':'password'} value={editor.secret} onChange={e=>setEditor({...editor,secret:e.target.value})} autoComplete="off" spellCheck={false} maxLength={8000}/>
          <button type="button" className="secondary tiny" onClick={()=>setShowSecret(v=>!v)} aria-label={showSecret?'Ocultar valor':'Mostrar valor'}>{showSecret?'Ocultar':'Mostrar'}</button>
          <button type="button" className="secondary tiny" disabled={!editor.secret} onClick={()=>void copySecret(editor.secret)}>Copiar</button>
        </div></div>
        <details className="optionalNotes"><summary>Observações (opcional)</summary><label className="field"><span>Observações</span><textarea rows={3} value={editor.notes} onChange={e=>setEditor({...editor,notes:e.target.value})} maxLength={5000}/></label></details>
        <div className="modalActions"><button className="primary" disabled={busy}>{busy?'Salvando…':'Salvar criptografado'}</button>{items.some(it=>it.id===editor.id)&&<button type="button" className="danger" disabled={busy} onClick={()=>void remove(editor)}>Excluir</button>}</div>
      </form>
    </div></div>}
    {showEnvImport&&mode==='open'&&<EnvImportDialog existing={items} onClose={()=>setShowEnvImport(false)} onImport={importEnvEntries}/>}
  </div>;
}
function Field({label,value,onChange,type='text',placeholder,autoComplete}:{label:string;value:string;onChange:(s:string)=>void;type?:string;placeholder?:string;autoComplete?:string}){
  return <label className="field"><span>{label}</span><input value={value} onChange={e=>onChange(e.target.value)} type={type} placeholder={placeholder} autoComplete={autoComplete??'off'} spellCheck={false} maxLength={20000}/></label>;
}


/** Campo de ativação com contagem e revelação explícita. Nenhum segredo é persistido. */
function AccountSecretField({label,value,onChange,minimum,maximum,autoComplete}:{
  label:string;value:string;onChange:(value:string)=>void;minimum:number;maximum:number;autoComplete:string;
}) {
  const inputId=useId();
  const countId=useId();
  const [visible,setVisible]=useState(false);
  const count=value.length;
  return <div className="field accountSecretField">
    <div className="accountSecretHeading">
      <label htmlFor={inputId}>{label}</label>
      <span id={countId} className={`accountSecretCount${count>=minimum&&count<=maximum?' ready':''}`}>
        {count} caracteres · mínimo {minimum}
      </span>
    </div>
    <div className="accountSecretInput">
      <input id={inputId} type={visible?'text':'password'} value={value}
        onChange={e=>onChange(e.target.value)} autoComplete={autoComplete}
        autoCapitalize="off" spellCheck={false} maxLength={maximum} aria-describedby={countId}/>
      <button type="button" className="accountSecretReveal" onClick={()=>setVisible(v=>!v)}
        aria-label={`${visible?'Ocultar':'Mostrar'} ${label}`} aria-pressed={visible}>
        {visible?'Ocultar':'Mostrar'}
      </button>
    </div>
  </div>;
}

