'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { VaultEnvelope, VaultItem, SealedRecord, OnlineSettings, SealedSettings } from '@/lib/types';
import OnlineSettingsPanel from '@/components/OnlineSettingsPanel';
import { parseAtlasEnv } from '@/lib/bootstrap-env';
import { createVault, decryptItem, encryptItem, generateRecoveryCode, recoveryVerifier, unlockRecovery, unlockVault, decryptOnlineSettings, encryptOnlineSettings, defaultOnlineSettings, rewrapVaultWithRecovery } from '@/lib/crypto-client';

type Mode = 'loading'|'bootstrap'|'setup'|'recovery-display'|'login'|'recover'|'locked'|'open'|'error';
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
  const [setupAuthorized,setSetupAuthorized]=useState(false);
  const [setupNotice,setSetupNotice]=useState('');
  const [setupVercelToken,setSetupVercelToken]=useState('');
  const [bootstrapStep,setBootstrapStep]=useState(0);
  const [bootstrapVercelToken,setBootstrapVercelToken]=useState('');
  const [bootstrapMongoUri,setBootstrapMongoUri]=useState('');
  const [bootstrapEnvNotice,setBootstrapEnvNotice]=useState('');
  const [bootstrapDb,setBootstrapDb]=useState('drilemoz_vault');
  const [bootstrapTested,setBootstrapTested]=useState(false);
  const [bootstrapSaved,setBootstrapSaved]=useState(false);
  const [bootstrapEnabled,setBootstrapEnabled]=useState(true);
  const [bootstrapDatabases,setBootstrapDatabases]=useState<string[]>([]);
  const [bootstrapListingAvailable,setBootstrapListingAvailable]=useState(false);
  const [bootstrapCollections,setBootstrapCollections]=useState<string[]>([]);
  const [bootstrapPrepared,setBootstrapPrepared]=useState(false);
  const [bootstrapDeployRequested,setBootstrapDeployRequested]=useState(false);
  const [loginPassword,setLoginPassword]=useState('');
  const [vaultPassword,setVaultPassword]=useState(''); // compatibilidade com cofres antigos e bloqueio da sessão
  const [recoveryCode,setRecoveryCode]=useState('');
  const [ack,setAck]=useState(false);
  const [unlockWithRecovery,setUnlockWithRecovery]=useState(false);
  const [items,setItems]=useState<VaultItem[]>([]);
  const [filter,setFilter]=useState<'all'|Category>('all');
  const [search,setSearch]=useState('');
  const [editor,setEditor]=useState<VaultItem|null>(null);
  const [showSecret,setShowSecret]=useState(false);
  const [showLoginPassword,setShowLoginPassword]=useState(false);
  const [importMsg,setImportMsg]=useState('');
  const [settings,setSettings]=useState<OnlineSettings>(defaultOnlineSettings);
  const [section,setSection]=useState<'records'|'settings'|'structure'>('records');
  const [settingsBusy,setSettingsBusy]=useState(false);
  // Impede sobrescrever preferências antigas quando a leitura ou a descriptografia falha.
  const [settingsReadFailed,setSettingsReadFailed]=useState(false);
  const fileRef=useRef<HTMLInputElement|null>(null);
  const bootstrapEnvRef=useRef<HTMLInputElement|null>(null);

  useEffect(()=>{void (async()=>{
    try{
      const status=await call<{initialized:boolean}>('/api/status');
      if(!status.initialized){
        try {
          const access=await call<{authorized:boolean}>('/api/auth/setup');
          setSetupAuthorized(access.authorized);
        } catch { setSetupAuthorized(false); }
        setMode('setup');return;
      }
      try{
        const user=await call<{username:string;envelope:VaultEnvelope}>('/api/auth/me');
        fromData(user,setUsername,setEnvelope);setMode('locked');
      }catch{setMode('login');}
    }catch(e){
      setError(e instanceof Error?e.message:'Falha de conexão.');
      try {
        const bootstrap=await call<{available:boolean}>('/api/bootstrap');
        setBootstrapEnabled(bootstrap.available);
        setMode(bootstrap.available?'bootstrap':'error');
      } catch {setMode('error');}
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
        setKey(null);setItems([]);setEditor(null);setSettings({...defaultOnlineSettings,projects:[]});setSection('records');setMode('locked');
      }
    },5_000);
    return ()=>{events.forEach(ev=>window.removeEventListener(ev,touch));window.clearInterval(interval);};
  },[mode,settings.autoLockMinutes]);

  const filtered=useMemo(()=>items.filter(it=>(filter==='all'||it.category===filter)&&
    [it.title,it.category,it.account,it.url,it.notes].join(' ').toLowerCase().includes(search.toLowerCase()))
    .sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)),[items,filter,search]);

  async function perform(fn:()=>Promise<void>){setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Operação não concluída.');}finally{setBusy(false);}}
  async function startBootstrap() {
    await perform(async () => {
      const availability=await call<{available:boolean}>('/api/bootstrap');
      setBootstrapEnabled(availability.available);
      setBootstrapStep(0);
      setBootstrapSaved(false);
      setBootstrapTested(false);
      setBootstrapPrepared(false);
      setBootstrapDeployRequested(false);
      setBootstrapCollections([]);
      setBootstrapDatabases([]);
      setBootstrapVercelToken('');
      setBootstrapMongoUri('');
      setBootstrapEnvNotice('');
      setMode('bootstrap');
    });
  }
  async function importBootstrapEnv(file: File) {
    try {
      if (file.size > 128 * 1024) throw new Error('O arquivo ENV deve ter até 128 KiB.');
      const imported = parseAtlasEnv(await file.text());
      // Confirma substituição; nunca exibe os valores secretos no diálogo.
      const changesUri = bootstrapMongoUri.length > 0 && bootstrapMongoUri !== imported.mongoUri;
      const changesDb = imported.database !== undefined && bootstrapDb !== imported.database;
      if ((changesUri || changesDb) && !window.confirm(
        'O arquivo possui valores diferentes dos campos atuais. Substituir os dados preenchidos?'
      )) return;
      setBootstrapMongoUri(imported.mongoUri);
      if (imported.database !== undefined) setBootstrapDb(imported.database);
      setBootstrapTested(false);
      setBootstrapPrepared(false);
      setBootstrapDatabases([]);
      setBootstrapCollections([]);
      setBootstrapEnvNotice(imported.database === undefined
        ? 'MONGODB_URI importada localmente. Confirme o nome do banco na etapa seguinte.'
        : 'MONGODB_URI e MONGODB_DB importadas localmente. Teste a conexão para continuar.');
      setError('');
    } catch (cause) {
      setBootstrapEnvNotice('');
      setError(cause instanceof Error ? cause.message : 'Não foi possível ler o arquivo ENV.');
    }
  }
  async function testBootstrap() {
    await perform(async () => {
      const result=await call<{connected:boolean;databases:string[];listingAvailable:boolean;existingCollections:string[]}>('/api/bootstrap','POST',{
        action:'test',vercelToken:bootstrapVercelToken,
        mongoUri:bootstrapMongoUri,database:bootstrapDb,
      });
      if (!result.connected) throw new Error('O MongoDB não respondeu ao teste.');
      setBootstrapTested(true);
      setBootstrapDatabases(result.databases ?? []);
      setBootstrapListingAvailable(result.listingAvailable ?? false);
      setBootstrapCollections(result.existingCollections ?? []);
      setBootstrapStep(2);
    });
  }
  async function prepareBootstrap() {
    await perform(async () => {
      const result=await call<{prepared:boolean;collections:string[]}>('/api/bootstrap','POST',{
        action:'prepare',vercelToken:bootstrapVercelToken,
        mongoUri:bootstrapMongoUri,database:bootstrapDb,
      });
      if (!result.prepared) throw new Error('Não foi possível preparar as coleções.');
      setBootstrapCollections(result.collections);
      setBootstrapPrepared(true);
      setBootstrapStep(3);
    });
  }
  async function saveBootstrap() {
    await perform(async () => {
      if (!bootstrapPrepared) throw new Error('Prepare as coleções do banco antes de salvar.');
      const result=await call<{saved:boolean}>('/api/bootstrap','POST',{
        action:'save',vercelToken:bootstrapVercelToken,
        mongoUri:bootstrapMongoUri,database:bootstrapDb,
      });
      if (!result.saved) throw new Error('A configuração não foi confirmada.');
      setBootstrapSaved(true);
      setBootstrapStep(4);
      // The Atlas connection is no longer required in browser memory.
      setBootstrapMongoUri('');
      // Keep the Vercel token only in memory for the OPTIONAL user-triggered redeploy.
      // It is never written to localStorage, cookies or the MongoDB.
    });
  }
  async function requestBootstrapRedeploy() {
    await perform(async () => {
      const result=await call<{requested:boolean;state:string}>('/api/bootstrap','POST',{
        action:'redeploy',vercelToken:bootstrapVercelToken,
      });
      if (!result.requested) throw new Error('A Vercel não confirmou a solicitação.');
      setBootstrapDeployRequested(true);
      setBootstrapVercelToken('');
    });
  }
  async function authorizeSetup(){await perform(async()=>{
    const result=await call<{authorized:boolean;needsRedeploy:boolean}>('/api/bootstrap','POST',{
      action:'authorize',vercelToken:setupVercelToken,
    });
    setSetupVercelToken('');
    setSetupAuthorized(result.authorized);
    setSetupNotice(result.needsRedeploy
      ? 'A sessão inicial foi preparada. Publique um novo deploy de Produção (READY), atualize esta página e continue.'
      : 'Instalação autorizada neste navegador. Agora crie sua conta.');
  });}
  async function setupPrepare(){await perform(async()=>{
    if(loginPassword.length<10||loginPassword.length>256||username.length<3){
      throw new Error('Confira o nome de usuário e a senha (10 a 256 caracteres).');
    }
    // Confere o direito de ativação ANTES de gerar o código de recuperação.
    const access=await call<{authorized:boolean}>('/api/auth/setup');
    setSetupAuthorized(access.authorized);
    if(!access.authorized) throw new Error('Autorize a instalação com seu token da Vercel antes de continuar.');
    const code=generateRecoveryCode();setRecoveryCode(code);setAck(false);setMode('recovery-display');
  });}
  async function finishSetup(){await perform(async()=>{
    if(!ack)throw new Error('Confirme que guardou o código de recuperação fora do celular.');
    // Uma única senha, com salt e KDF distintos para login e para a chave do cofre.
    const result=await createVault(loginPassword,recoveryCode);
    const verifier=await recoveryVerifier(recoveryCode);
    const data=await call<{username:string;envelope:VaultEnvelope}>('/api/auth/setup','POST',{
      username,loginPassword,envelope:result.envelope,recoveryVerifier:verifier,
    });
    fromData(data,setUsername,setEnvelope);setKey(result.key);setItems([]);
    setSetupAuthorized(false);setSetupVercelToken('');setLoginPassword('');setVaultPassword('');setSection('records');setSettings({...defaultOnlineSettings,projects:[]});setSettingsReadFailed(false);setMode('open');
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
    setKey(vaultKey);setVaultPassword('');setRecoveryCode('');setSection('records');setMode('open');
  }
  async function unlock(){await perform(async()=>{
    if(!envelope) throw new Error('Não há informações de criptografia.');
    const vaultKey=unlockWithRecovery?await unlockRecovery(envelope,recoveryCode):await unlockVault(envelope,vaultPassword);
    await openWithKey(vaultKey);
  });}
  function lock(){setKey(null);setItems([]);setEditor(null);setSettingsReadFailed(false);setSettings({...defaultOnlineSettings,projects:[]});setVaultPassword('');setRecoveryCode('');setSection('records');setMode('locked');}
  async function logout(){await perform(async()=>{await call('/api/auth/logout','POST',{});setKey(null);setItems([]);setEditor(null);setSettingsReadFailed(false);setSettings({...defaultOnlineSettings,projects:[]});setSection('records');setMode('login');});}
  async function save(item:VaultItem){await perform(async()=>{
    if(!key)throw new Error('O cofre está bloqueado.');
    if(!item.title.trim()||!item.secret.trim())throw new Error('Preencha o título e o valor protegido.');
    const exists=items.some(it=>it.id===item.id);
    const record={...item,updatedAt:new Date().toISOString()};
    await call(exists?`/api/items/${item.id}`:'/api/items', exists?'PUT':'POST',await encryptItem(key,record));
    setItems(prev=>exists?prev.map(it=>it.id===item.id?record:it):[record,...prev]);
    setEditor(null);
  });}
  async function remove(item:VaultItem){
    if(!confirm(`Excluir “${item.title}”? Esta ação não pode ser desfeita.`))return;
    await perform(async()=>{await call(`/api/items/${item.id}`,'DELETE',{});setItems(prev=>prev.filter(it=>it.id!==item.id));setEditor(null);});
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

  const openEditor=(item?:VaultItem)=>{setEditor(item?{...item}:{...blank,id:crypto.randomUUID(),updatedAt:new Date().toISOString()});setShowSecret(false);};

  return <div className="shell">
    <header className="topbar"><div className="brand"><span className="brandLogo">⬡</span><span><b>DRILEMOZ</b><small>VAULT / v0.4.4</small></span></div>
      <div className="headerRight"><span className="statusPill"><span className="statusDot"/> EM DESENVOLVIMENTO</span>
        {(mode==='open'||mode==='locked')&&<button className="ghost tiny" onClick={mode==='open'?lock:()=>void logout()}>{mode==='open'?'Bloquear':'Sair'}</button>}</div>
    </header>
    {mode==='loading'&&<main className="authwrap"><div className="panel"><h1>Carregando o cofre…</h1><p className="muted">Verificando a configuração do servidor.</p></div></main>}
    {mode==='error'&&<main className="authwrap"><div className="panel authpanel"><span className="eyebrow">DIAGNÓSTICO DA CONEXÃO</span><h1>Serviço indisponível</h1><p className="muted" role="alert">{error}</p>
      <div className="info"><b>Confira nesta ordem:</b><ol>
        <li>No Meu Vercel, confirme que <code>MONGODB_URI</code> e <code>MONGODB_DB</code> existem em <b>Produção</b>.</li>
        <li>Após qualquer mudança nas ENV, publique um <b>novo deploy</b>.</li>
        <li>No Atlas, verifique o cluster, o usuário do banco e a lista de IPs autorizados. Não libere acesso irrestrito apenas para contornar o erro.</li>
        <li>Na Vercel, abra <b>Logs</b> das funções e procure <code>[vault-status]</code> pelo código mostrado acima.</li>
      </ol></div>
      <p className="muted">A categoria no log ajuda a localizar a causa. O site não revela URI, usuário ou senha do MongoDB.</p>
      <div className="bootstrapButtons">
        <button className="primary" onClick={()=>location.reload()}>Tentar novamente</button>
        <button className="secondary" onClick={()=>void startBootstrap()}>Configurar conexão pelo site</button>
      </div></div></main>}
    {mode==='bootstrap'&&<main className="authwrap"><div className="panel authpanel">
      <span className="eyebrow">INSTALAÇÃO GUIADA · {bootstrapStep+1} DE 5</span>
      <div className="bootstrapProgress" aria-label="Progresso da instalação">
        {['Vercel','Atlas','Banco','Coleções','Ativação'].map((label,i)=><span key={label} title={label} className={bootstrapStep===i?'current':i<bootstrapStep?'completed':''}>{i+1}</span>)}
      </div>
      {!bootstrapEnabled ? <>
        <h1>Ative a configuração guiada.</h1>
        <p className="muted">É necessário identificar o projeto Vercel automaticamente. Nas configurações da Vercel, habilite a exposição das variáveis de sistema, incluindo <code>VERCEL_PROJECT_ID</code>, para Produção e faça um novo deploy.</p>
        <details className="setupHelp" open><summary>Como habilitar isso?</summary>
          <ol><li>Abra <a href="https://vercel.com/dashboard" target="_blank" rel="noopener noreferrer">seu painel Vercel</a> e selecione o projeto.</li>
          <li>Entre em <b>Settings → Environment Variables</b> e habilite <b>Automatically expose System Environment Variables</b>, se disponível.</li>
          <li>Faça um novo deploy em Produção para aplicar a configuração; volte aqui e atualize.</li></ol></details>
        <button className="primary" onClick={()=>location.reload()}>Verificar novamente</button>
      </> : bootstrapSaved ? <>
        <h1>Banco preparado e configuração salva.</h1>
        <p className="muted">Instalação autorizada neste navegador. Não existe outro token para copiar ou digitar no cadastro da conta.</p>
        <div className="info">As ENV da Vercel foram cadastradas para <b>Produção</b>, mas o site atual ainda usa a configuração antiga. É obrigatório publicar uma nova versão. O status do novo deploy precisa chegar a <b>READY</b> antes de prosseguir.</div>
        {bootstrapDeployRequested && <p className="positiveMessage" role="status">A Vercel aceitou o pedido de um novo deploy. Verifique se ele ficou READY no painel, pois o pedido não confirma a publicação.</p>}
        <div className="bootstrapButtons">
          {!bootstrapDeployRequested&&bootstrapVercelToken&&<button className="primary" disabled={busy} onClick={()=>void requestBootstrapRedeploy()}>{busy?'Solicitando…':'Solicitar novo deploy'}</button>}
          <a className="secondary actionLink" href="https://vercel.com/dashboard" target="_blank" rel="noopener noreferrer">Abrir Vercel</a>
        </div>
        <details className="setupHelp"><summary>Como conferir o novo deploy e continuar?</summary><ol>
          <li>Vercel → projeto → <b>Deployments</b>. Se a solicitação automática falhar, escolha <b>Redeploy</b> no último deploy de Produção.</li>
          <li>Confirme que o status é <b>READY</b> e que as variáveis existem em <b>Production</b>.</li>
          <li>Volte ao site e atualize. A autorização será reconhecida automaticamente neste navegador. Se ela expirar, basta reautorizar com o token da Vercel.</li>
          <li>Revogue o token temporário em <b>Account → Tokens</b> depois de terminar a instalação.</li>
        </ol></details>
        <button className="secondary full" onClick={()=>{setBootstrapVercelToken('');location.reload();}}>Já está READY? Verificar site</button>
      </> : bootstrapStep===0 ? <>
        <h1>Autorize esta instalação.</h1>
        <p className="muted">Use um token temporário da <b>Vercel</b> com acesso a este projeto. Não é o token do GitHub nem a senha da sua conta.</p>
        <form className="formGrid" onSubmit={e=>{e.preventDefault();setBootstrapStep(1);}}>
          <BootstrapSecretField label="Token de acesso Vercel" value={bootstrapVercelToken} onChange={setBootstrapVercelToken}
            onError={setError} placeholder="Cole seu token temporário" disabled={busy}/>
          <details className="setupHelp" open><summary>Onde conseguir o token temporário da Vercel?</summary>
            <ol><li>Entre em <a href="https://vercel.com/account/tokens" target="_blank" rel="noopener noreferrer">Vercel → Account → Tokens</a> com a conta proprietária do projeto.</li>
            <li>Toque em <b>Create Token</b> e use um nome como <b>Drilemoz Vault - instalação</b>.</li>
            <li>Selecione o escopo da <b>conta pessoal</b> (ou equipe que realmente hospeda o projeto). Escolha validade curta, se oferecida.</li>
            <li>Copie o token gerado e cole no campo acima. Ele poderá ser mostrado apenas nessa criação.</li>
            <li>Após concluir, retorne a Tokens e <b>revogue</b> o acesso temporário.</li></ol>
            <p>O token concede acesso à API da Vercel. Não o compartilhe em prints, chats ou repositórios.</p>
          </details>
          <button className="primary" disabled={bootstrapVercelToken.length<20}>Próximo: MongoDB</button>
        </form>
      </> : bootstrapStep===1 ? <>
        <h1>Conecte o MongoDB Atlas.</h1>
        <p className="muted">Cole a URI de conexão do seu cluster. A senha está dentro da URI; não é necessário preencher usuário e senha novamente.</p>
        <form className="formGrid" onSubmit={e=>{e.preventDefault();void testBootstrap();}}>
          <BootstrapSecretField label="MONGODB_URI" value={bootstrapMongoUri}
            onChange={v=>{setBootstrapMongoUri(v);setBootstrapTested(false);setBootstrapPrepared(false);setBootstrapEnvNotice('');}}
            onError={setError} placeholder="mongodb+srv://usuario:SENHA@cluster.exemplo.mongodb.net/" disabled={busy}/>
          <div className="bootstrapEnvImport">
            <input type="file" ref={bootstrapEnvRef} accept=".env,.txt,text/plain"
              aria-label="Selecionar arquivo ENV" hidden onChange={async e=>{
                const file=e.currentTarget.files?.[0];e.currentTarget.value='';
                if(file) await importBootstrapEnv(file);
              }}/>
            <button type="button" className="secondary" disabled={busy} onClick={()=>bootstrapEnvRef.current?.click()}>Importar ENV</button>
            <span className="muted">.env, .env.txt ou .txt · até 128 KiB</span>
          </div>
          {bootstrapEnvNotice&&<p className="positiveMessage" role="status">{bootstrapEnvNotice}</p>}
          <p className="bootstrapEnvHint">O arquivo é lido neste navegador. Somente MONGODB_URI e MONGODB_DB são aproveitadas; usuário e senha separados são ignorados.</p>
          <details className="setupHelp" open><summary>Onde conseguir a URI do Atlas?</summary>
            <ol><li>Entre em <a href="https://cloud.mongodb.com/" target="_blank" rel="noopener noreferrer">MongoDB Atlas</a>, abra seu projeto e o cluster.</li>
            <li>Em <b>Database Access</b>, crie ou confira um usuário com permissão <b>readWrite</b> no banco do Vault.</li>
            <li>Em <b>Clusters → Connect → Drivers</b>, escolha <b>Node.js</b> e copie a string <code>mongodb+srv://...</code>.</li>
            <li>Substitua o campo de senha pela senha atual do usuário de banco. Se ela contiver caracteres especiais, aplique URL-encoding.</li>
            <li>Em <b>Network Access</b>, garanta que o servidor autorizado consegue conectar. Não libere acesso irrestrito apenas para contornar bloqueios.</li></ol>
            <p>Se o Atlas forneceu um arquivo <code>.env</code> ou <code>.env.txt</code>, use <b>Importar ENV</b> para preencher a URI sem copiá-la manualmente. Valores não aparecem na confirmação. A URI ficará como Secret na Vercel somente quando você confirmar a instalação. Se alguma senha foi compartilhada, troque-a no Atlas primeiro.</p>
          </details>
          <div className="bootstrapButtons"><button type="button" className="secondary" onClick={()=>setBootstrapStep(0)}>Voltar</button><button className="primary" disabled={busy || bootstrapMongoUri.length<24}>{busy?'Testando…':'Testar conexão'}</button></div>
        </form>
      </> : bootstrapStep===2 ? <>
        <h1>Escolha o banco de dados.</h1>
        <p className="muted">Você pode escolher um banco existente com autorização de acesso ou criar um novo informando outro nome. O Atlas só materializa o banco quando criamos as coleções.</p>
        {bootstrapDatabases.length>0&&<div className="dbOptions"><b>Bancos acessíveis</b>
          {bootstrapDatabases.map(db=><button key={db} type="button" className={bootstrapDb===db?'dbSelected':'dbOption'} onClick={()=>{setBootstrapDb(db);setBootstrapPrepared(false);}}>{db}{bootstrapDb===db?' ✓':''}</button>)}
        </div>}
        {!bootstrapListingAvailable&&<div className="info">Seu usuário do Atlas não permite listar bancos ou não existem bancos acessíveis. Você ainda pode digitar um nome manualmente.</div>}
        <div className="formGrid">
          <Field label="Nome do banco" value={bootstrapDb} onChange={v=>{setBootstrapDb(v);setBootstrapPrepared(false);}} autoComplete="off" placeholder="drilemoz_vault"/>
          <details className="setupHelp"><summary>Como escolher ou criar o banco?</summary>
            <ol><li>Para um banco novo, use <code>drilemoz_vault</code> ou outro nome próprio, sem espaços.</li>
            <li>O usuário do Atlas precisa ter <b>readWrite</b> nesse banco para criar coleções e índices.</li>
            <li>Um banco usado por outro aplicativo não será apagado, mas o assistente recusará coleções do Vault que já contenham dados.</li></ol>
          </details>
          <div className="info">Ao continuar, serão criadas somente <code>users</code>, <code>entries</code> e <code>vault_settings</code> e seus índices. Nenhum banco será apagado.</div>
          <div className="bootstrapButtons"><button className="secondary" type="button" onClick={()=>setBootstrapStep(1)}>Voltar</button><button className="primary" type="button" disabled={busy || !/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(bootstrapDb)} onClick={()=>void prepareBootstrap()}>{busy?'Preparando…':'Criar/verificar coleções'}</button></div>
        </div>
      </> : <>
        <h1>Confira e salve.</h1>
        <p className="muted">Banco <b>{bootstrapDb}</b> preparado. As três coleções existem e foram verificadas:</p>
        <div className="preparedList">{bootstrapCollections.map(c=><div key={c}>✓ <code>{c}</code></div>)}</div>
        <p className="muted">A Vercel receberá <code>MONGODB_URI</code> (Secret), <code>MONGODB_DB</code> (Config) e, se necessário, <code>SESSION_SECRET</code> (Secret). Não é necessário criar outro token de ativação.</p>
        <details className="setupHelp" open><summary>Onde encontrar essas variáveis depois?</summary>
          <p>Abra <a href="https://vercel.com/dashboard" target="_blank" rel="noopener noreferrer">Vercel → projeto → Settings → Environment Variables</a>. Os valores Secret não poderão ser recuperados pelo painel. A permissão de ativação fica em cookie temporário protegido, somente neste navegador.</p>
        </details>
        <div className="bootstrapButtons"><button className="secondary" onClick={()=>setBootstrapStep(2)}>Voltar</button><button className="primary" disabled={busy||!bootstrapPrepared} onClick={()=>void saveBootstrap()}>{busy?'Salvando…':'Salvar configuração'}</button></div>
      </>}
    </div></main>}
    {mode==='setup'&&<main className="authwrap"><div className="panel authpanel"><span className="eyebrow">CONFIGURAÇÃO INICIAL · CONTA</span><h1>Crie seu cofre pessoal.</h1><p className="muted">Uma única conta, sem e-mail e sem celular. Use dados fictícios até concluir a auditoria de segurança.</p>
      <form onSubmit={e=>{e.preventDefault();void setupPrepare();}} className="formGrid">
        <Field label="Usuário" value={username} onChange={setUsername} placeholder="usuario" autoComplete="username"/>
        {setupAuthorized ? <div className="positiveMessage" role="status">Instalação autorizada. Nenhum segundo token é necessário.</div> :
          <div className="setupAuthorization">
            <p className="muted">Para criar a primeira conta, confirme uma vez o acesso ao projeto pela Vercel. Se acabou de concluir a instalação neste navegador, a autorização é reconhecida automaticamente.</p>
            <BootstrapSecretField label="Token temporário da Vercel" value={setupVercelToken} onChange={setSetupVercelToken}
              onError={setError} placeholder="Cole o token utilizado na instalação" disabled={busy}/>
            <button className="secondary" type="button" disabled={busy||setupVercelToken.length<20} onClick={()=>void authorizeSetup()}>{busy?'Verificando…':'Autorizar criação da conta'}</button>
            <details className="setupHelp"><summary>Onde conseguir o token da Vercel?</summary>
              <p>Em <a href="https://vercel.com/account/tokens" target="_blank" rel="noopener noreferrer">Vercel → Account → Tokens</a>. Use um token temporário com acesso ao projeto e revogue-o após a instalação.</p>
            </details>
          </div>}
        {setupNotice&&<p className="info" role="status">{setupNotice}</p>}
        <AccountSecretField label="Senha de acesso" value={loginPassword} onChange={setLoginPassword} minimum={10} maximum={256} autoComplete="new-password"/>
        <div className="info">Uma senha para entrar e abrir o cofre. Mínimo 10 caracteres. O servidor valida um hash e o navegador usa a senha para desbloquear os dados criptografados.</div>
        <button className="primary" disabled={busy||!setupAuthorized}>{busy?'Preparando…':'Gerar chave de recuperação'}</button>
      </form><button className="linkButton" type="button" onClick={()=>void startBootstrap()}>Reconfigurar conexão antes de criar a conta</button></div></main>}
    {mode==='recovery-display'&&<main className="authwrap"><div className="panel authpanel"><span className="eyebrow">CÓDIGO DE EMERGÊNCIA</span><h1>Guarde fora do celular.</h1><p className="muted">Anote em papel e guarde em local seguro. Se perder o aparelho e o e-mail, este código permite recuperar o acesso e os registros.</p>
      <div className="recoveryCode">{recoveryCode}</div><button className="secondary" onClick={()=>void copySecret(recoveryCode)}>Copiar código</button>
      <label className="checkrow"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)}/><span>Guardei o código em outro lugar e entendo que sem ele e sem a senha de acesso não existe recuperação.</span></label>
      <button className="primary full" disabled={!ack||busy} onClick={()=>void finishSetup()}>{busy?'Criando…':'Ativar cofre'}</button>
      <button className="linkButton" onClick={()=>setMode('setup')}>Voltar e alterar os dados</button></div></main>}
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
      <section className="hero"><div><span className="eyebrow">ESPAÇO PRIVADO / {username}</span><h1>Seus segredos, <em>sob seu controle.</em></h1><p>Chaves de API, senhas e notas criptografadas no navegador antes de chegar ao MongoDB.</p>
        <div className="heroActions"><button className="primary" onClick={()=>openEditor()}>＋ Novo registro</button><button className="secondary" onClick={()=>void exportBackup()} disabled={busy}>⇩ Exportar backup</button></div></div><div className="shieldArt" aria-hidden="true">⬡<span>✦</span></div></section>
      <nav className="vaultNav" aria-label="Navegação do cofre">
        <button className={section==='records'?'active':''} type="button" onClick={()=>setSection('records')}>▤ Registros</button>
        <button className={section==='settings'?'active':''} type="button" onClick={()=>setSection('settings')}>⚙ Configurações</button>
        <button className={section==='structure'?'active':''} type="button" onClick={()=>setSection('structure')}>▦ Estrutura dos dados</button>
      </nav>
      {section==='records'&&<>
      <section className="stats"><div className="stat"><small>REGISTROS</small><strong>{items.length}</strong><span>Armazenados cifrados</span></div><div className="stat"><small>CHAVES DE API</small><strong>{items.filter(x=>x.category==='api').length}</strong><span>Organizadas por projeto</span></div><div className="stat"><small>SESSÃO</small><strong className="statSafe">● Ativa</strong><span>Somente neste navegador</span></div></section>
      <section className="vaultList"><div className="sectionHeading"><div><span className="eyebrow">SEUS DADOS</span><h2>Itens protegidos</h2></div><button className="ghost" onClick={lock}>↳ Bloquear agora</button></div>
        <input className="search" placeholder="Pesquisar por nome, categoria ou projeto" value={search} onChange={e=>setSearch(e.target.value)} aria-label="Buscar registros"/>
        <div className="filters">{([['all','Todos'],['api','APIs'],['login','Logins'],['token','Tokens'],['note','Notas']] as const).map(([v,label])=><button className={filter===v?'active':''} onClick={()=>setFilter(v)} key={v}>{label}</button>)}</div>
        {filtered.length? settings.view==='cards' ? <div className="itemGrid">{filtered.map(item=><button className="itemCard" key={item.id} onClick={()=>openEditor(item)}><span className="itemIcon">{catIcon[item.category]}</span><span className="itemText"><b>{item.title}</b><small>{catLabel[item.category]} {item.account?`· ${item.account}`:''}</small></span><span className="itemArrow">›</span></button>)}</div>
          :<div className="tableScroll"><table className="recordsTable"><thead><tr><th>Registro</th><th>Tipo</th><th>Projeto</th><th>Atualizado</th><th>Ação</th></tr></thead><tbody>
            {filtered.map(item=><tr key={item.id}><td>{item.title}</td><td>{catLabel[item.category]}</td><td>{item.account||'—'}</td><td>{item.updatedAt.slice(0,10)}</td><td><button type="button" className="secondary tiny" onClick={()=>openEditor(item)}>Abrir</button></td></tr>)}
          </tbody></table></div>
          :<div className="empty"><span>◇</span><h3>{items.length?'Nenhum resultado':'Seu cofre está vazio'}</h3><p>{items.length?'Mude a pesquisa ou filtro.':'Adicione registros fictícios para testar o sistema.'}</p><button className="secondary" onClick={()=>openEditor()}>Criar registro</button></div>}
      </section>
      <section className="backupBar"><div><h3>💾 Backup independente</h3><p>Exporte registros cifrados. Guarde o arquivo e o recuperador offline separadamente do celular.</p></div><div className="backupActions"><input type="file" hidden ref={fileRef} accept="application/json,.json" onChange={async e=>{const file=e.target.files?.[0];if(file)await importBackup(file);e.target.value='';}}/><button className="secondary" onClick={()=>fileRef.current?.click()} disabled={busy}>Importar</button><button className="secondary" onClick={()=>void exportBackup()} disabled={busy}>Exportar</button></div></section>
      </>}
      {section==='settings'&&<section className="onlineSettingsSection"><div className="sectionHeading"><div><span className="eyebrow">ADMINISTRAÇÃO</span><h2>Configurações na nuvem</h2></div><button className="ghost" type="button" onClick={lock}>↳ Bloquear</button></div>
        {settingsReadFailed&&<p className="settingsError" role="alert">Preferências não carregadas. Para proteger os dados existentes, bloqueie e desbloqueie novamente o cofre antes de salvar.</p>}
        <OnlineSettingsPanel current={settings} onSave={saveSettings} saving={settingsBusy||settingsReadFailed}/>
      </section>}
      {section==='structure'&&<section className="onlineSettingsSection"><div className="sectionHeading"><div><span className="eyebrow">BANCO DE DADOS</span><h2>Estrutura no MongoDB</h2></div></div>
        <p className="muted">O MongoDB trabalha com coleções, equivalentes às tabelas de outros bancos. O painel não permite executar consultas arbitrárias nem ler segredos criptografados no servidor.</p>
        <div className="schemaGrid">
          <div className="settingsCard"><h3>users</h3><p>Identificação, hash da senha de acesso, dados de recuperação e sessões.</p><span className="schemaPill">Privado · servidor</span></div>
          <div className="settingsCard"><h3>entries</h3><p>{items.length} registro(s) abertos neste aparelho. Valores e nomes ficam cifrados antes de serem enviados.</p><span className="schemaPill">AES-GCM · navegador</span></div>
          <div className="settingsCard"><h3>vault_settings</h3><p>Preferências de aparência, tabela/cartões, bloqueio e projetos. Conteúdo cifrado no navegador.</p><span className="schemaPill">AES-GCM · navegador</span></div>
        </div>
        <div className="info" style={{marginTop:18}}>A conexão com o Atlas e a chave de sessão permanecem nas variáveis protegidas da Vercel, pois precisam existir antes do acesso a essas coleções. Essa tela mostra o modelo usado pelo sistema, não faz administração irrestrita do banco.</div>
      </section>}
      {importMsg&&<div className="notice" role="status">{importMsg}<button className="textOnly" onClick={()=>setImportMsg('')}>✕</button></div>}
      <p className="footnote">DRILEMOZ VAULT · Em desenvolvimento. Antes de confiar segredos reais: audite a implantação, teste a recuperação e mantenha backups independentes. Sem dependência de e-mail ou celular para desbloquear; as contas Vercel/Atlas continuam externas.</p>
    </main>}
    {error&&mode!=='error'&&<div className="errorToast" role="alert">{error}<button onClick={()=>setError('')} aria-label="Fechar aviso">×</button></div>}
    {editor&&mode==='open'&&<div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setEditor(null);}}><div className="modal" role="dialog" aria-modal="true" aria-label="Editar registro">
      <div className="modalTop"><div><span className="eyebrow">REGISTRO CRIPTOGRAFADO</span><h2>{items.some(it=>it.id===editor.id)?'Editar registro':'Novo registro'}</h2></div><button className="ghost tiny" onClick={()=>setEditor(null)} disabled={busy} aria-label="Fechar">✕</button></div>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void save(editor);}}>
        <Field label="Título" value={editor.title} onChange={v=>setEditor({...editor,title:v})} placeholder="Ex.: API de mapas"/>
        <label className="field"><span>Categoria</span><select value={editor.category} onChange={e=>setEditor({...editor,category:e.target.value as Category})}>{Object.entries(catLabel).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
        <label className="field"><span>Conta ou projeto (opcional)</span><input list="online-project-list" value={editor.account} autoComplete="off" maxLength={60} onChange={e=>setEditor({...editor,account:e.target.value})} placeholder="Ex.: Vigia IA"/><datalist id="online-project-list">{settings.projects.map(name=><option value={name} key={name}/>)}</datalist></label>
        <Field label="Valor protegido" value={editor.secret} onChange={v=>setEditor({...editor,secret:v})} type={showSecret?'text':'password'} autoComplete="off"/>
        <div className="inlineActions"><label className="inlineCheck"><input type="checkbox" checked={showSecret} onChange={e=>setShowSecret(e.target.checked)}/>Mostrar valor</label><button type="button" className="linkButton" onClick={()=>void copySecret(editor.secret)}>Copiar</button></div>
        <Field label="URL (opcional)" value={editor.url} onChange={v=>setEditor({...editor,url:v})} placeholder="https://..."/>
        <label className="field"><span>Observações (opcional)</span><textarea rows={3} value={editor.notes} onChange={e=>setEditor({...editor,notes:e.target.value})} maxLength={5000}/></label>
        <div className="modalActions"><button className="primary" disabled={busy}>{busy?'Salvando…':'Salvar criptografado'}</button>{items.some(it=>it.id===editor.id)&&<button type="button" className="danger" disabled={busy} onClick={()=>void remove(editor)}>Excluir</button>}</div>
      </form>
    </div></div>}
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

/** Ações explícitas para campos de infraestrutura; sem persistir ou registrar o valor. */
function BootstrapSecretField({label,value,onChange,onError,placeholder,disabled=false}:{
  label:string;value:string;onChange:(v:string)=>void;onError:(message:string)=>void;
  placeholder:string;disabled?:boolean;
}) {
  const [visible,setVisible]=useState(false);
  const inputId = useId();
  async function pasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) { onError('A área de transferência está vazia.'); return; }
      onChange(text.trim());
      onError('');
    } catch {
      onError('O navegador não autorizou o acesso à área de transferência. Use toque prolongado e Colar no campo.');
    }
  }
  return <div className="field bootstrapSecretField">
    <label htmlFor={inputId}>{label}</label>
    <input id={inputId} type={visible?'text':'password'} value={value} onChange={e=>onChange(e.target.value)}
      placeholder={placeholder} autoComplete="off" spellCheck={false} autoCapitalize="off"
      maxLength={20000} disabled={disabled}/>
    <div className="bootstrapSecretActions" aria-label={`Ações para ${label}`}>
      <button type="button" className="secondary" onClick={()=>void pasteFromClipboard()} disabled={disabled}>Colar</button>
      <button type="button" className="secondary" onClick={()=>onChange('')} disabled={disabled||!value}>Limpar</button>
      <button type="button" className="secondary" onClick={()=>setVisible(v=>!v)} disabled={disabled}>
        {visible?'Ocultar':'Mostrar'}
      </button>
    </div>
  </div>;
}
