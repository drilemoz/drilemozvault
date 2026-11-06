'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { VaultEnvelope, VaultItem, SealedRecord, OnlineSettings, SealedSettings } from '@/lib/types';
import OnlineSettingsPanel from '@/components/OnlineSettingsPanel';
import EnvImportDialog from '@/components/EnvImportDialog';
import ApiKeyWizard from '@/components/ApiKeyWizard';
import BrowserPasswordImportDialog from '@/components/BrowserPasswordImportDialog';
import EmailsPanel from '@/components/EmailsPanel';
import PasswordPanel from '@/components/PasswordPanel';
import {siteOrigin} from '@/lib/password-sites';
import SecurityPanel from '@/components/SecurityPanel';
import {validatedRecoveryCodes,normalizeSecurityAccounts,securityAccountEmails} from '@/lib/security-records';
import SecurityAccountFields from '@/components/SecurityAccountFields';
import EmailField from '@/components/EmailField';
import {emailOptions as collectEmailOptions,isValidEmail,normalizeEmail,normalizeCatalog} from '@/lib/email-catalog';
import {planBrowserImport} from '@/lib/browser-passwords';
import type {BrowserLogin} from '@/lib/browser-passwords';
import type {PasswordImportProgress} from '@/lib/import-progress';
import {canonicalVerifier,appendVerificationHistory} from '@/lib/api-verification';
import type {VerificationResult} from '@/lib/api-verification';
import type { ParsedEnvEntry } from '@/lib/env-import';
import { decodeEnvBundle, encodeEnvBundle, planEnvImport } from '@/lib/env-bundles';
import type { EnvBundleEntry, ImportMode } from '@/lib/env-bundles';
import { groupByService, isServiceGroupExpanded, filterRecords, listRecordProjects, recordWithProject, getRecordProject } from '@/lib/record-view';
import { createVault, decryptItem, encryptItem, generateRecoveryCode, recoveryVerifier, unlockRecovery, unlockVault, decryptOnlineSettings, encryptOnlineSettings, defaultOnlineSettings, rewrapVaultWithRecovery } from '@/lib/crypto-client';
import { DEFAULT_VAULT_NAME, DEFAULT_VAULT_DESCRIPTION, DEFAULT_ACCENT_COLOR, accentForeground, validateInstanceBrand } from '@/lib/instance-brand';
import type { InstanceBrand } from '@/lib/instance-brand';
import InstanceIdentityPanel from '@/components/InstanceIdentityPanel';
import BackupDialog from '@/components/BackupDialog';
import {encryptPortableBackup,readBackupFile,normalizeBackupBrand,PORTABLE_BACKUP_MAX_BYTES} from '@/lib/portable-backup';

type Mode = 'loading'|'setup'|'recovery-display'|'login'|'recover'|'locked'|'open'|'error';
type Category = VaultItem['category'];
const catLabel:Record<Category,string> = {api:'Chave de API',login:'Login',token:'Token',note:'Nota segura',config:'Configuração',recovery:'Códigos de recuperação',security_question:'Pergunta de segurança'};
const catIcon:Record<Category,string> = {api:'⌘',login:'◈',token:'◇',note:'▤',config:'☷',recovery:'♙',security_question:'❔'};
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
function notifyAuthTabs(event:'signed-in'|'signed-out'){if(typeof BroadcastChannel==='function'){const channel=new BroadcastChannel('meu-cofre-auth');channel.postMessage({event});channel.close();}}
export default function Page(){
  const [mode,setMode]=useState<Mode>('loading');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [username,setUsername]=useState('');
  const [vaultName,setVaultName]=useState(DEFAULT_VAULT_NAME);
  const [vaultDescription,setVaultDescription]=useState(DEFAULT_VAULT_DESCRIPTION);
  const [accentColor,setAccentColor]=useState(DEFAULT_ACCENT_COLOR);
  const [hasLogo,setHasLogo]=useState(false);
  const [hasIcon,setHasIcon]=useState(false);
  const [brandRevision,setBrandRevision]=useState(0);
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
  const [projectFilter,setProjectFilter]=useState('all');
  const [favoritesOnly,setFavoritesOnly]=useState(false);
  const [selectionMode,setSelectionMode]=useState(false);
  const [selectedIds,setSelectedIds]=useState<string[]>([]);
  const [bulkProject,setBulkProject]=useState('');
  const [search,setSearch]=useState('');
  const [searchExpanded,setSearchExpanded]=useState(false);
  const [filtersExpanded,setFiltersExpanded]=useState(false);
  const searchInputRef=useRef<HTMLInputElement|null>(null);
  const [editor,setEditor]=useState<VaultItem|null>(null);
  const [showApiWizard,setShowApiWizard]=useState(false);
  const [rechecking,setRechecking]=useState(false);
  const sessionEpochRef=useRef(0);
  const [selectedRecord,setSelectedRecord]=useState<VaultItem|null>(null);
  const [revealSelected,setRevealSelected]=useState(false);
  const [revealedGroupKeys,setRevealedGroupKeys]=useState<string[]>([]);
  const [groupEditor,setGroupEditor]=useState<{item:VaultItem;entries:EnvBundleEntry[]}|null>(null);
  const [expandedServices,setExpandedServices]=useState<Record<string,boolean>>({});
  const [isMobile,setIsMobile]=useState(false);
  const [showSecret,setShowSecret]=useState(false);
  const [showLoginPassword,setShowLoginPassword]=useState(false);
  const [showVaultPassword,setShowVaultPassword]=useState(false);
  const [showRecoveryPassword,setShowRecoveryPassword]=useState(false);
  const [importMsg,setImportMsg]=useState('');
  const [settings,setSettings]=useState<OnlineSettings>(defaultOnlineSettings);
  const [section,setSection]=useState<'records'|'passwords'|'security'|'settings'|'emails'>('records');
  const mainNavRef=useRef<HTMLElement|null>(null);
  const [showEnvImport,setShowEnvImport]=useState(false);
  const [showBrowserImport,setShowBrowserImport]=useState(false);
  const [settingsBusy,setSettingsBusy]=useState(false);
  // Impede sobrescrever preferências antigas quando a leitura ou a descriptografia falha.
  const [settingsReadFailed,setSettingsReadFailed]=useState(false);
  const [resetDialogOpen,setResetDialogOpen]=useState(false);
  const [resetBusy,setResetBusy]=useState(false);
  const fileRef=useRef<HTMLInputElement|null>(null);
  const [backupDialog,setBackupDialog]=useState<'export'|'restore'|null>(null);
  const [backupFile,setBackupFile]=useState<File|null>(null);

  useEffect(()=>{
    const query=window.matchMedia('(max-width: 640px)');
    const update=()=>setIsMobile(query.matches);
    update();query.addEventListener('change',update);
    return ()=>query.removeEventListener('change',update);
  },[]);
  useEffect(()=>{if(searchExpanded)searchInputRef.current?.focus();},[searchExpanded]);
  useEffect(()=>{
    // Em telas estreitas, mantém a aba selecionada legível sem rolar a página verticalmente.
    if(mode!=='open')return;
    const nav=mainNavRef.current;
    const selected=nav?.querySelector<HTMLButtonElement>('[aria-current="page"]');
    if(!nav||!selected||nav.scrollWidth<=nav.clientWidth)return;
    const container=nav.getBoundingClientRect();
    const activeTab=selected.getBoundingClientRect();
    nav.scrollLeft+=activeTab.left-container.left-(container.width-activeTab.width)/2;
  },[section,mode]);
  useEffect(()=>{
    if(!selectedRecord)return;
    const onKey=(event:KeyboardEvent)=>{if(event.key==='Escape')setSelectedRecord(null);};
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[selectedRecord]);

  useEffect(()=>{void (async()=>{
    try{
      const status=await call<{initialized:boolean;databaseName?:string;vaultName?:string;vaultDescription?:string;accentColor?:string;hasLogo?:boolean;hasIcon?:boolean}>('/api/status');
      setConfiguredDatabase(status.databaseName ?? '');
      setVaultName(status.vaultName || DEFAULT_VAULT_NAME);
      setVaultDescription(status.vaultDescription || DEFAULT_VAULT_DESCRIPTION);
      setAccentColor(status.accentColor || DEFAULT_ACCENT_COLOR);
      setHasLogo(!!status.hasLogo);
      setHasIcon(!!status.hasIcon);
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
  useEffect(()=>{document.title = `${vaultName} | Meu Cofre`;},[vaultName]);
  // Uma aba nova aproveita o cookie HttpOnly existente, sem copiar senha nem CryptoKey.
  // Quando outra aba entra/sai, revalidamos no servidor, nunca confiamos só no evento.
  useEffect(()=>{
    if(!['login','locked','open'].includes(mode))return;
    let checking=false;let active=true;
    async function recheckSession(){
      if(checking||document.visibilityState==='hidden')return;
      checking=true;
      try{
        const response=await fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store'});
        if(!active)return;
        if(response.ok){
          const user=await response.json() as {username:string;envelope:VaultEnvelope};
          if(!active)return;
          if(mode==='login'){fromData(user,setUsername,setEnvelope);setLoginPassword('');setMode('locked');setError('');}
        }else if(response.status===401 && (mode==='locked'||mode==='open')){
          // Apenas sessão CONFIRMADAMENTE inválida força bloqueio.
          // Rede indisponível/erro 5xx não deve apagar dados em memória.
          sessionEpochRef.current++;
          setKey(null);setItems([]);setEditor(null);setSelectedRecord(null);setShowBrowserImport(false);setShowEnvImport(false);setShowApiWizard(false);setSettings({...defaultOnlineSettings,projects:[]});setMode('login');
          setError('A sessão expirou ou foi encerrada. Entre novamente para proteger seus dados.');
        }
      }catch{ /* sem rede: não descartar a chave por uma falha temporária */ }
      finally{checking=false;}
    }
    function onFocus(){void recheckSession();}
    window.addEventListener('focus',onFocus);
    document.addEventListener('visibilitychange',onFocus);
    const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('meu-cofre-auth'):null;
    if(channel)channel.onmessage=(event:MessageEvent)=>{
      if(event.data?.event==='signed-out'){
        sessionEpochRef.current++;setKey(null);setItems([]);setEditor(null);setSelectedRecord(null);setShowBrowserImport(false);setShowEnvImport(false);setShowApiWizard(false);setSettings({...defaultOnlineSettings,projects:[]});setMode('login');setError('Sessão encerrada em outra aba.');
      }else if(event.data?.event==='signed-in')void recheckSession();
    };
    return ()=>{active=false;window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onFocus);channel?.close();};
  },[mode]);


  useEffect(()=>{
    // Não persiste tokens, senha ou chave de criptografia no navegador.
    document.documentElement.dataset.theme = mode==='open' ? settings.theme : 'light';
    return ()=>{document.documentElement.dataset.theme='light';};
  },[settings.theme,mode]);

  useEffect(()=>{
    const root=document.documentElement;
    root.style.setProperty('--brand-accent',accentColor);
    root.style.setProperty('--brand-foreground',accentForeground(accentColor));
  },[accentColor]);
  useEffect(()=>{
    if(brandRevision===0)return;
    // Atualiza favicon após salvar; a rota também responde com cache desativado.
    const link=document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if(link) link.href=`/api/brand/icon?r=${brandRevision}`;
  },[brandRevision]);

  useEffect(()=>{
    if(mode!=='open')return;
    let lastActivity = Date.now();
    const touch = () => { lastActivity = Date.now(); };
    const events = ['pointerdown','keydown','touchstart','focus'];
    events.forEach(ev=>window.addEventListener(ev,touch,{passive:true}));
    const interval = window.setInterval(()=>{
      if(Date.now()-lastActivity >= settings.autoLockMinutes*60_000){
        // Trava ao sair ou ao voltar após longo período sem atividade.
        setKey(null);setItems([]);setBackupDialog(null);setBackupFile(null);setEditor(null);setShowApiWizard(false);setSelectedRecord(null);setSelectedIds([]);setSelectionMode(false);setShowEnvImport(false);setShowBrowserImport(false);setSearch('');setSearchExpanded(false);setFiltersExpanded(false);setFilter('all');setServiceFilter('all');setProjectFilter('all');setFavoritesOnly(false);setSettings({...defaultOnlineSettings,projects:[]});setSection('records');setMode('locked');
      }
    },5_000);
    return ()=>{events.forEach(ev=>window.removeEventListener(ev,touch));window.clearInterval(interval);};
  },[mode,settings.autoLockMinutes]);

  const services=useMemo(()=>[...new Set(items.map(it=>it.service?.trim()||'Sem serviço'))].sort((a,b)=>a.localeCompare(b,'pt-BR')),[items]);
  const availableProjects=useMemo(()=>listRecordProjects(items,settings.projects),[items,settings.projects]);
  const allEmailOptions=useMemo(()=>collectEmailOptions(settings.emails??[],items.flatMap(item=>[item.email,...(item.category==='security_question'?securityAccountEmails(item):[]),...(decodeEnvBundle(item.secret)?.entries.map(entry=>entry.email)||[])])),[settings.emails,items]);
  const filtered=useMemo(()=>filterRecords(items.filter(item=>item.category!=='login'&&item.category!=='recovery'&&item.category!=='security_question'),{category:filter,service:serviceFilter,project:projectFilter,favoritesOnly,search}),
    [items,filter,serviceFilter,projectFilter,favoritesOnly,search]);
  const groupedFiltered=useMemo(()=>groupByService(filtered),[filtered]);
  // Na tela pequena, registros legados com visualização "cards" (0.6.0)
  // usam Compacta por padrão. Uma escolha explícita em Configurações prevalece.
  const effectiveView = isMobile && settings.view==='cards' && !settings.viewSelection ? 'compact' : settings.view;
  const activeFiltersCount = Number(serviceFilter!=='all')+Number(projectFilter!=='all')+Number(filter!=='all');
  const clearFacets = ()=>{setServiceFilter('all');setProjectFilter('all');setFilter('all');};
  const searchActive = Boolean(search.trim() || serviceFilter!=='all' || projectFilter!=='all' || filter!=='all' || favoritesOnly);
  const selectedSet=useMemo(()=>new Set(selectedIds),[selectedIds]);
  const selectedRows=useMemo(()=>items.filter(item=>selectedSet.has(item.id)),[items,selectedSet]);
  const toggleSelection=(id:string)=>setSelectedIds(previous=>previous.includes(id)?previous.filter(value=>value!==id):[...previous,id]);
  const stopSelection=()=>{setSelectedIds([]);setSelectionMode(false);setBulkProject('');};
  const openDetails=(item:VaultItem)=>{setSelectedRecord(item);setRevealSelected(false);setRevealedGroupKeys([]);};
  const itemCheckbox=(item:VaultItem)=>selectionMode?<input type="checkbox" className="recordSelectCheck" checked={selectedSet.has(item.id)}
    onChange={()=>toggleSelection(item.id)} disabled={busy} aria-label={`Selecionar ${item.title}`}/>:null;
  const itemFavorite=(item:VaultItem)=>!selectionMode?<button type="button" className={`favoriteButton${item.favorite?' isFavorite':''}`}
    title={item.favorite?'Retirar dos favoritos':'Adicionar aos favoritos'} aria-label={`${item.favorite?'Retirar dos favoritos':'Adicionar aos favoritos'}: ${item.title}`}
    aria-pressed={!!item.favorite} disabled={busy} onClick={()=>void toggleFavorite(item)}>{item.favorite?'★':'☆'}</button>:null;
  const viewRecord=(item:VaultItem)=>{if(selectionMode)toggleSelection(item.id);else openDetails(item);};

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
    const brand=validateInstanceBrand({vaultName,vaultDescription});
    const data=await call<{username:string;envelope:VaultEnvelope}>('/api/auth/setup','POST',{
      username,loginPassword,envelope:created.envelope,recoveryVerifier:verifier,...brand,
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
    fromData(data,setUsername,setEnvelope);notifyAuthTabs('signed-in');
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
  async function reuseSession(){await perform(async()=>{
    const user=await call<{username:string;envelope:VaultEnvelope}>('/api/auth/me');
    fromData(user,setUsername,setEnvelope);setLoginPassword('');setMode('locked');
  });}
  function goToRecovery(){
    setError('');setLoginPassword('');setVaultPassword('');setRecoveryCode('');
    setShowLoginPassword(false);setShowVaultPassword(false);setShowRecoveryPassword(false);
    setMode('recover');
  }
  function leaveRecovery(){
    setRecoveryCode('');setLoginPassword('');setShowLoginPassword(false);setShowRecoveryPassword(false);
    setMode(envelope?'locked':'login');
  }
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
    setSelectedIds(previous=>previous.filter(id=>output.some(item=>item.id===id)));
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
  async function saveInstanceBrand(next: InstanceBrand): Promise<void> {
    if (mode !== 'open') throw new Error('Entre no cofre para alterar sua identidade.');
    const brand=validateInstanceBrand(next);
    await call('/api/instance','PUT',brand);
    setVaultName(brand.vaultName);
    setVaultDescription(brand.vaultDescription);
    setAccentColor(brand.accentColor);
    setHasLogo(typeof brand.logoImage==='string');
    setHasIcon(typeof brand.iconImage==='string');
    setBrandRevision(previous=>previous+1);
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
    setSelectedIds([]);setSelectionMode(false);setKey(vaultKey);setVaultPassword('');setRecoveryCode('');setSection('records');setShowEnvImport(false);setShowBrowserImport(false);setMode('open');
  }
  async function unlock(){await perform(async()=>{
    if(!envelope) throw new Error('Não há informações de criptografia.');
    const vaultKey=unlockWithRecovery?await unlockRecovery(envelope,recoveryCode):await unlockVault(envelope,vaultPassword);
    await openWithKey(vaultKey);
  });}
  function lock(){sessionEpochRef.current++;setKey(null);setItems([]);setBackupDialog(null);setBackupFile(null);setEditor(null);setShowApiWizard(false);setSelectedRecord(null);setSelectedIds([]);setSelectionMode(false);setShowEnvImport(false);setShowBrowserImport(false);setSearch('');setSearchExpanded(false);setFiltersExpanded(false);setFilter('all');setServiceFilter('all');setProjectFilter('all');setFavoritesOnly(false);setSettingsReadFailed(false);setSettings({...defaultOnlineSettings,projects:[]});setVaultPassword('');setRecoveryCode('');setSection('records');setMode('locked');}
  async function confirmResetInstallation(){
    if(resetBusy || !resetDialogOpen || mode!=='open')return;
    setResetBusy(true);setError('');
    try {
      await call('/api/installation/reset','POST',{confirmReset:true});
      // O reload apaga chave, itens e senha da memória do navegador.
      setKey(null);setItems([]);setEnvelope(null);setLoginPassword('');setVaultPassword('');setRecoveryCode('');
      notifyAuthTabs('signed-out');window.location.replace('/');
    } catch(e) {
      setError(e instanceof Error?e.message:'Não foi possível reiniciar. Seus dados podem estar preservados; atualize o site para verificar.');
      setResetDialogOpen(false);
    } finally {setResetBusy(false);}
  }
  async function logout(){sessionEpochRef.current++;await perform(async()=>{await call('/api/auth/logout','POST',{});notifyAuthTabs('signed-out');setKey(null);setItems([]);setBackupDialog(null);setBackupFile(null);setEditor(null);setShowApiWizard(false);setSelectedRecord(null);setSelectedIds([]);setSelectionMode(false);setShowEnvImport(false);setShowBrowserImport(false);setSearch('');setSearchExpanded(false);setFiltersExpanded(false);setFilter('all');setServiceFilter('all');setProjectFilter('all');setFavoritesOnly(false);setSettingsReadFailed(false);setSettings({...defaultOnlineSettings,projects:[]});setSection('records');setMode('login');});}
  async function save(item:VaultItem,onSaved?:()=>void){await perform(async()=>{
    if(!key)throw new Error('O cofre está bloqueado.');
    if(!item.title.trim()||(!item.secret.trim()&&item.category!=='recovery'))throw new Error('Preencha o título e o valor protegido.');
    if(item.category==='recovery'&&!validatedRecoveryCodes(item.recoveryCodes))throw new Error('Conjunto de recuperação inválido.');
    if(item.category==='security_question'&&(!item.securityQuestion?.trim()||!item.secret))throw new Error('Pergunta e resposta obrigatórias.');
    if(item.email&&!isValidEmail(item.email))throw new Error('E-mail associado inválido.');
    const accounts=item.category==='security_question'?normalizeSecurityAccounts(item.securityAccountEmails??(item.email?[item.email]:[])):[];
    const exists=items.some(it=>it.id===item.id);
    const record={...item,...(item.category==='security_question'?{email:accounts[0]||undefined,securityAccountEmails:accounts.length?accounts:undefined}:{}),updatedAt:new Date().toISOString()};
    await call(exists?`/api/items/${item.id}`:'/api/items', exists?'PUT':'POST',await encryptItem(key,record));
    setItems(prev=>exists?prev.map(it=>it.id===item.id?record:it):[record,...prev]);
    setEditor(null);setSelectedRecord(null);onSaved?.();
  });}
  // Módulo de segurança utiliza promessa propagada para não afirmar sucesso quando o servidor falha.
  async function saveSecurityRecord(item:VaultItem){
    if(!key||mode!=='open')throw new Error('Desbloqueie o cofre.');
    if(!item.title.trim()||(item.category==='recovery'&&!validatedRecoveryCodes(item.recoveryCodes))||
      (item.category==='security_question'&&(!item.securityQuestion?.trim()||!item.secret)))throw new Error('Dados de segurança inválidos.');
    if(item.email&&!isValidEmail(item.email))throw new Error('E-mail inválido.');
    if(item.category==='security_question')normalizeSecurityAccounts(item.securityAccountEmails??(item.email?[item.email]:[]));
    const exists=items.some(it=>it.id===item.id);
    const record={...item,updatedAt:new Date().toISOString()};
    await call(exists?`/api/items/${item.id}`:'/api/items',exists?'PUT':'POST',await encryptItem(key,record));
    setItems(prev=>exists?prev.map(it=>it.id===item.id?record:it):[record,...prev]);
    setImportMsg('Registro de segurança criptografado e salvo.');
  }
  async function remove(item:VaultItem){
    if(!confirm(`Excluir “${item.title}”? Esta ação não pode ser desfeita.`))return;
    await perform(async()=>{await call(`/api/items/${item.id}`,'DELETE',{});setItems(prev=>prev.filter(it=>it.id!==item.id));setSelectedIds(prev=>prev.filter(id=>id!==item.id));setEditor(null);setSelectedRecord(null);});
  }
  async function toggleFavorite(item:VaultItem) {
    await perform(async()=>{
      if(!key)throw new Error('Desbloqueie o cofre.');
      const next={...item,favorite:!item.favorite,updatedAt:new Date().toISOString()};
      await call(`/api/items/${item.id}`,'PUT',await encryptItem(key,next));
      setItems(previous=>previous.map(old=>old.id===item.id?next:old));
      setSelectedRecord(old=>old?.id===item.id?next:old);
    });
  }
  async function bulkDelete() {
    if(!selectedRows.length||busy)return;
    if(!confirm(`Excluir ${selectedRows.length} registro(s) selecionado(s)? Esta ação não pode ser desfeita.`))return;
    await perform(async()=>{
      let removed=0;
      for(const item of selectedRows){
        try { await call(`/api/items/${item.id}`,'DELETE',{}); }
        catch { throw new Error(`${removed} excluído(s). Alguns registros não foram excluídos; revise a seleção antes de repetir.`); }
        removed++;
        setItems(previous=>previous.filter(old=>old.id!==item.id));
        setSelectedIds(previous=>previous.filter(id=>id!==item.id));
      }
      stopSelection();setImportMsg(`${removed} registro(s) excluído(s).`);
    });
  }
  async function deletePasswordsInBulk(rows:readonly VaultItem[],allPasswords:boolean):Promise<void>{
    const passwords=rows.filter(item=>item.category==='login'&&items.some(saved=>saved.id===item.id&&saved.category==='login'));
    if(busy||!passwords.length)throw new Error('Nenhuma senha selecionada.');
    if(!window.confirm(`Excluir permanentemente ${passwords.length} senha(s)? Faça backup cifrado antes. Esta ação não pode ser desfeita.`))throw new Error('Exclusão cancelada.');
    if(allPasswords&&window.prompt(`Você selecionou TODAS as ${passwords.length} senhas. Digite EXCLUIR para confirmar:`)!=='EXCLUIR')throw new Error('Exclusão de todas as senhas cancelada.');
    setBusy(true);setError('');
    let removed=0;
    try{
      for(const item of passwords){
        await call(`/api/items/${item.id}`,'DELETE',{});
        removed++;
        setItems(previous=>previous.filter(old=>old.id!==item.id));
        setSelectedRecord(previous=>previous?.id===item.id?null:previous);
      }
      setImportMsg(`${removed} senha(s) excluída(s).`);
    }catch{
      const message=`${removed} senha(s) excluída(s) com confirmação. Operação interrompida; revise os registros restantes antes de repetir.`;
      setError(message);throw new Error(message);
    }finally{setBusy(false);}
  }
  async function bulkMove() {
    if(!selectedRows.length||busy)return;
    const name=bulkProject.trim();
    if(name.length>60){setError('Nome do projeto: até 60 caracteres.');return;}
    if(!confirm(`Mover ${selectedRows.length} registro(s) para ${name||'Sem projeto'}?`))return;
    await perform(async()=>{
      if(!key)throw new Error('Desbloqueie o cofre.');
      let moved=0;
      for(const item of selectedRows){
        const next={...recordWithProject(item,name),updatedAt:new Date().toISOString()};
        try {await call(`/api/items/${item.id}`,'PUT',await encryptItem(key,next));}
        catch {throw new Error(`${moved} movido(s). Alguns registros não foram atualizados; confira a lista antes de repetir.`);}
        moved++;
        setItems(previous=>previous.map(old=>old.id===item.id?next:old));
        setSelectedIds(previous=>previous.filter(id=>id!==item.id));
      }
      stopSelection();setImportMsg(`${moved} registro(s) movido(s) para ${name||'Sem projeto'}.`);
    });
  }
  async function copySecret(text:string){try{await navigator.clipboard.writeText(text);setImportMsg('Copiado. A área de transferência pode ser acessada por outros aplicativos.');}catch{setImportMsg('Não foi possível copiar neste navegador.');}}
  async function exportBackup(password:string){await perform(async()=>{
    if(!envelope||!key||mode!=='open')throw new Error('Desbloqueie o cofre primeiro.');
    if(settingsReadFailed)throw new Error('As configurações atuais não puderam ser lidas. Corrija o problema antes do backup.');
    const [records,settingsResponse,rawBrand]=await Promise.all([
      call<{items:SealedRecord[]}>('/api/items'),
      call<{settings:SealedSettings|null}>('/api/settings'),
      call<InstanceBrand>('/api/instance'),
    ]);
    if(records.items.length>500)throw new Error('Número de registros excedido.');
    const decrypted=await Promise.all(records.items.map(record=>decryptItem(key,record)));
    const actualSettings=settingsResponse.settings
      ? await decryptOnlineSettings(key,settingsResponse.settings)
      : {...defaultOnlineSettings};
    const brand=normalizeBackupBrand(rawBrand);
    const output=await encryptPortableBackup({version:2,exportedAt:new Date().toISOString(),
      items:decrypted,settings:actualSettings,brand},password);
    const blob=new Blob([JSON.stringify(output)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;
    link.download=`meu-cofre-${new Date().toISOString().slice(0,10)}.vault-backup-v2.json`;
    link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1500);
    setBackupDialog(null);setBackupFile(null);
    setImportMsg('Backup v2 protegido por senha exclusiva exportado. Guarde a senha em local seguro e teste sua recuperação antes de apagar dados.');
  });}
  async function importBackup(file:File,password:string){await perform(async()=>{
    if(!key||!envelope||mode!=='open')throw new Error('Desbloqueie o cofre primeiro.');
    if(file.size>PORTABLE_BACKUP_MAX_BYTES)throw new Error('Backup excede o limite de importação de 10 MB.');
    let parsed:unknown;
    try{parsed=JSON.parse(await file.text()) as unknown;}
    catch{throw new Error('Arquivo JSON inválido ou corrompido.');}
    const restored=await readBackupFile(parsed,password);
    if(!window.confirm(`ATENÇÃO: esta restauração substituirá TODOS os ${items.length} registros existentes pelos ${restored.items.length} do backup v${restored.version}. `+
       'Preferências e catálogo de e-mails serão substituídos. A identidade visual também será restaurada nos backups v2. '+
       'A senha de acesso, código de recuperação, administrador e infraestrutura atuais serão preservados. Continuar?'))return;
    // Tudo é descriptografado, validado e recifrado ANTES da transação de substituição.
    const sealed=await Promise.all(restored.items.map(item=>encryptItem(key,item)));
    const prefs=restored.settings??{...defaultOnlineSettings};
    const encryptedPrefs=await encryptOnlineSettings(key,prefs);
    await call('/api/backup/restore','POST',{
      confirmReplace:true,items:sealed,settings:encryptedPrefs,
      ...(restored.brand?{brand:restored.brand}:{}),
    });
    await loadItems(key);
    setSettings(prefs);setSettingsReadFailed(false);
    if(restored.brand){
      setVaultName(restored.brand.vaultName);
      setVaultDescription(restored.brand.vaultDescription);
      setAccentColor(restored.brand.accentColor);
      setHasLogo(!!restored.brand.logoImage);
      setHasIcon(!!restored.brand.iconImage);
      setBrandRevision(v=>v+1);
    }
    setSearch('');setFilter('all');setServiceFilter('all');setProjectFilter('all');
    setSelectedIds([]);setSelectionMode(false);setSelectedRecord(null);setEditor(null);
    setBackupDialog(null);setBackupFile(null);
    setImportMsg(`Backup v${restored.version} restaurado: ${restored.items.length} registros. Os dados atuais foram substituídos atomicamente.`);
  });}

  /** Não persiste CSV, senhas em texto puro ou relatórios no servidor. */
  async function importBrowserEntries(rows:BrowserLogin[],replace:boolean,onProgress:(progress:PasswordImportProgress)=>void) {
    if(!key||mode!=='open')throw new Error('Desbloqueie o cofre para importar senhas.');
    const plan=planBrowserImport(rows,items,replace);
    const total=plan.operations.length;
    let saved=0;
    onProgress({completed:0,total,phase:'preparing'});
    try {
      for(const operation of plan.operations){
        // A barra representa exclusivamente envios confirmados pelo servidor.
        onProgress({completed:saved,total,phase:'encrypting'});
        const encrypted=await encryptItem(key,operation.item);
        onProgress({completed:saved,total,phase:'saving'});
        await call(operation.type==='create'?'/api/items':`/api/items/${operation.item.id}`,
          operation.type==='create'?'POST':'PUT',encrypted);
        saved++;
        onProgress({completed:saved,total,phase:'saving'});
      }
      onProgress({completed:saved,total,phase:'refreshing'});
      await loadItems(key);
    }catch{
      // Pode ter havido sucesso parcial; nunca prometer rollback ou repetir automaticamente.
      try{await loadItems(key);}catch{ /* dados locais podem exigir atualização posterior */ }
      throw new Error(`${saved} de ${total} operação(ões) confirmada(s) antes da falha. A operação pendente pode ter sido salva sem confirmação. Revise o cofre antes de tentar novamente; nenhuma operação foi repetida automaticamente.`);
    }
    setImportMsg(`${plan.created} login(s) importado(s), ${plan.replaced} atualizado(s) e ${plan.skipped} duplicata(s) ignorada(s). O CSV original continua no seu dispositivo: exclua-o com segurança.`);
  }

  async function registerEmail(email:string) {
    const normalized=normalizeEmail(email);
    if(!isValidEmail(normalized))throw new Error('E-mail inválido.');
    const previous=settings.emails??[];
    if(previous.some(it=>normalizeEmail(it.email)===normalized))return;
    await saveSettings({...settings,emails:normalizeCatalog([...previous,{email:normalized,label:''}])});
  }

  async function importEnvEntries(entries:ParsedEnvEntry[],project:string,mode:ImportMode,replace:boolean) {
    if(!key)throw new Error('Desbloqueie o cofre para importar.');
    const plan=planEnvImport(entries,project,items,mode,replace);
    if(items.length+plan.created>500)throw new Error(`Não há espaço para ${plan.created} novos registros. Disponíveis: ${500-items.length}.`);
    let saved=0;
    try {
      for(const operation of plan.operations){
        const item=operation.item;
        await call(operation.type==='create'?'/api/items':`/api/items/${item.id}`,
          operation.type==='create'?'POST':'PUT',await encryptItem(key,item));
        saved++;
      }
    }catch{
      await loadItems(key);
      throw new Error(`${saved} operação(ões) confirmada(s) antes de uma falha. Revise os registros importados antes de repetir; nenhum envio será repetido automaticamente.`);
    }
    await loadItems(key);
    setImportMsg(`${plan.included} variável(is) processada(s) em ${plan.created} novo(s) registro(s) e ${plan.updated} atualizado(s). ${plan.skipped} ignorada(s); ${plan.replaced} substituída(s).`);
  }

  async function saveGroupEdit(){
    if(!groupEditor)return;
    await perform(async()=>{
      if(!key)throw new Error('Desbloqueie o cofre.');
      const secret=encodeEnvBundle(groupEditor.entries);
      const record={...groupEditor.item,secret,updatedAt:new Date().toISOString()};
      await call(`/api/items/${record.id}`,'PUT',await encryptItem(key,record));
      setItems(prev=>prev.map(it=>it.id===record.id?record:it));
      setGroupEditor(null);
      setImportMsg('Grupo ENV atualizado.');
    });
  }

  async function reverifySaved(item:VaultItem){
    if(!key||mode!=='open'||rechecking||busy||item.category!=='api'||!canonicalVerifier(item.service||''))return;
    if(!window.confirm(`Autorizar envio temporário da chave de “${item.title}” ao servidor do Meu Cofre e ao serviço ${item.service} para verificação?`))return;
    const epoch=sessionEpochRef.current;
    setRechecking(true);setError('');
    try {
      const verified=await call<VerificationResult>('/api/verify-key','POST',{
        service:canonicalVerifier(item.service||''),secret:item.secret,consent:true,
      });
      if(!['valid','invalid','inconclusive'].includes(verified.status)||
        verified.provider!==canonicalVerifier(item.service||'')||!Number.isFinite(Date.parse(verified.checkedAt)))throw new Error('Resposta inválida.');
      if(epoch!==sessionEpochRef.current)return;
      const next:VaultItem={...item,
        verification:{status:verified.status,reason:verified.reason,provider:verified.provider,checkedAt:verified.checkedAt},
        verificationHistory:appendVerificationHistory(item.verificationHistory,verified),
        apiScopes:verified.status==='valid'?verified.scopes:undefined,
        apiExpiresAt:verified.expiresAt,
        updatedAt:new Date().toISOString(),
      };
      const sealed=await encryptItem(key,next);
      if(epoch!==sessionEpochRef.current)return;
      await call(`/api/items/${item.id}`,'PUT',sealed);
      if(epoch!==sessionEpochRef.current)return;
      setItems(prev=>prev.map(row=>row.id===item.id?next:row));
      setSelectedRecord(prev=>prev?.id===item.id?next:prev);
      setImportMsg('Verificação atualizada e armazenada criptografada.');
    }catch{setError('Não foi possível verificar ou salvar o resultado. O registro anterior foi preservado.');}
    finally{setRechecking(false);}
  }
  const openApiWizard=()=>{setError('');setShowApiWizard(true);};
  const saveWizard=(draft:Omit<VaultItem,'id'|'updatedAt'>)=>{
    void save({...draft,id:crypto.randomUUID(),updatedAt:new Date().toISOString()},()=>setShowApiWizard(false));
  };
  const openEditor=(item?:VaultItem)=>{setEditor(item?{...item}:{...blank,id:crypto.randomUUID(),updatedAt:new Date().toISOString()});setShowSecret(false);};

  return <div className="shell">
    <header className="topbar"><div className="brand"><span className="brandLogo">{hasLogo?<img src={`/api/brand/logo?r=${brandRevision}`} alt="Logotipo do cofre"/>:'⬡'}</span><span><b>{vaultName}</b><small>v0.18.7</small></span></div>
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
      <span className="eyebrow">INSTALAÇÃO INICIAL</span><h1>Configure seu cofre.</h1>
      <p className="muted">Defina seu usuário e uma única senha. O banco será preparado automaticamente.</p>
      <div className="positiveMessage" role="status">✓ MongoDB conectado{configuredDatabase?` · Banco: ${configuredDatabase}`:''}</div>
      <form onSubmit={e=>{e.preventDefault();void installVault();}} className="formGrid">
        <Field label="Nome do cofre" value={vaultName} onChange={setVaultName} placeholder="Meu Cofre" maxLength={48}/>
        <Field label="Descrição curta" value={vaultDescription} onChange={setVaultDescription} placeholder="Suas credenciais organizadas" maxLength={100}/>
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
    {mode==='login'&&<main className="authwrap"><div className="panel authpanel"><span className="eyebrow">ACESSO PRIVADO</span><h1>Bem-vindo de volta.</h1><p className="muted">{vaultDescription}</p>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void login();}}>
        <Field label="Usuário" value={username} onChange={setUsername} autoComplete="username" placeholder="Seu usuário"/>
        <RevealField label="Senha de acesso" value={loginPassword} onChange={setLoginPassword} visible={showLoginPassword} onToggle={()=>setShowLoginPassword(v=>!v)} autoComplete="current-password"/>
        <button className="primary" disabled={busy}>{busy?'Entrando…':'Entrar no cofre'}</button>
      </form><div className="authFooterActions"><button type="button" className="linkButton" onClick={goToRecovery}>Esqueci minha senha</button><button type="button" className="linkButton" disabled={busy} onClick={()=>void reuseSession()}>Já entrei em outra aba</button></div></div></main>}
    {mode==='recover'&&<main className="authwrap"><div className="panel authpanel"><span className="eyebrow">RECUPERAÇÃO OFFLINE</span><h1>Recuperar acesso.</h1><p className="muted">Use o código de recuperação para definir uma nova senha única de acesso. O código em si não será enviado ao servidor.</p>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void recoverLogin();}}>
        <RevealField label="Código de recuperação" value={recoveryCode} onChange={setRecoveryCode} visible={showRecoveryPassword} onToggle={()=>setShowRecoveryPassword(v=>!v)} autoComplete="off"/>
        <RevealField label="Nova senha de acesso (10+ caracteres)" value={loginPassword} onChange={setLoginPassword} visible={showLoginPassword} onToggle={()=>setShowLoginPassword(v=>!v)} autoComplete="new-password"/>
        <button className="primary" disabled={busy}>{busy?'Validando…':'Redefinir acesso'}</button>
      </form><button className="linkButton" onClick={leaveRecovery}>Voltar</button></div></main>}
    {mode==='locked'&&<main className="authwrap"><div className="panel authpanel"><span className="eyebrow">COFRE TRANCADO</span><h1>Desbloquear registros.</h1><p className="muted">Olá, <b>{username}</b>. A chave que descriptografa seus registros não está armazenada no servidor.</p>
      <div className="tabline"><button className={!unlockWithRecovery?'chosen':''} onClick={()=>setUnlockWithRecovery(false)}>Senha</button><button className={unlockWithRecovery?'chosen':''} onClick={()=>setUnlockWithRecovery(true)}>Código de emergência</button></div>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void unlock();}}>
        {unlockWithRecovery?<RevealField label="Código de recuperação" value={recoveryCode} onChange={setRecoveryCode} visible={showRecoveryPassword} onToggle={()=>setShowRecoveryPassword(v=>!v)} autoComplete="off"/>:<RevealField label="Senha de acesso" value={vaultPassword} onChange={setVaultPassword} visible={showVaultPassword} onToggle={()=>setShowVaultPassword(v=>!v)} autoComplete="current-password"/>}
        <button className="primary" disabled={busy}>{busy?'Descriptografando…':'Desbloquear cofre'}</button>
      </form><div className="authFooterActions"><button className="linkButton" type="button" onClick={goToRecovery}>Esqueci minha senha</button><button className="linkButton" type="button" onClick={()=>void logout()}>Sair da conta</button></div>
      <p className="muted smallText">Outra aba pode aproveitar a sessão autenticada, mas precisa desbloquear os segredos novamente.</p></div></main>}
    {mode==='open'&&<main className="dashboard">
      <nav className="vaultMainNav" ref={mainNavRef} aria-label="Áreas do cofre">
        {([['records','APIs e registros'],['passwords','🔑 Senhas'],['security','🛡 Segurança e recuperação'],['emails','✉ Meus e-mails'],['settings','⚙ Configurações']] as const).map(([name,label])=><button key={name} type="button" aria-current={section===name?'page':undefined}
          className={section===name?'selected':''} onClick={()=>{stopSelection();setFilter('all');setSearch('');setSection(name);}}>{label}</button>)}
      </nav>
      {section==='records'&&<section className="compactIntro">
        <div><span className="eyebrow">COFRE / {username}</span><h1>Meus registros</h1><p className="muted">{items.length} registros protegidos no total · senhas e recuperação têm menus próprios</p></div>
        <div className="compactActions introActionRail">
          <button className="primary" type="button" onClick={openApiWizard}>＋ Novo</button>
          <button className="secondary" type="button" onClick={()=>setShowEnvImport(true)}>↥ Importar ENV</button>
          <button className="secondary" type="button" onClick={()=>setSection('emails')}>✉ Meus e-mails</button>
        </div>
      </section>}
      {section==='records'&&<>
      <section className="vaultList">
        <div className="compactSearchHeader">
          <div className="searchHeading">
            <button type="button" className={`searchIconButton${searchExpanded?' isExpanded':''}`}
              aria-label={searchExpanded?'Fechar pesquisa e limpar busca':'Abrir pesquisa de credenciais'}
              aria-controls="vault-search-field" aria-expanded={searchExpanded}
              onClick={()=>{if(searchExpanded)setSearch('');setSearchExpanded(v=>!v);}}>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 5 5"/></svg>
            </button>
            <span>Pesquisar credenciais</span>
          </div>
          <button type="button" className={`filterExpandButton${activeFiltersCount?' hasActiveFilters':''}`}
            aria-expanded={filtersExpanded} aria-controls="vault-filter-panel"
            onClick={()=>setFiltersExpanded(value=>!value)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h16M7 12h10M10 17h4"/></svg>
            Filtros {activeFiltersCount>0&&<span className="filterActiveCount" aria-label={`${activeFiltersCount} filtros ativos`}>{activeFiltersCount}</span>}
            <span className="filterExpandChevron" aria-hidden="true">{filtersExpanded?'⌃':'⌄'}</span>
          </button>
        </div>
        {searchExpanded&&<div id="vault-search-field" className="expandSearchField">
          <input ref={searchInputRef} type="search" className="search" placeholder="Serviço, usuário, e-mail ou projeto"
            value={search} onChange={e=>setSearch(e.target.value)} aria-label="Buscar registros"
            onKeyDown={e=>{if(e.key==='Escape'){setSearch('');setSearchExpanded(false);}}}/>
          {search&&<button type="button" className="clearSearchButton" aria-label="Limpar pesquisa" onClick={()=>{setSearch('');searchInputRef.current?.focus();}}>✕</button>}
        </div>}
        {filtersExpanded&&<div id="vault-filter-panel" className="compactFiltersPanel" aria-label="Filtros dos registros">
          <label><span>Tipo</span><select aria-label="Filtrar por tipo" value={filter} onChange={e=>setFilter(e.target.value as 'all'|Category)}>
            <option value="all">Todos os tipos</option><option value="api">APIs</option>
            <option value="token">Tokens</option><option value="config">Configurações</option><option value="note">Notas seguras</option>
          </select></label>
          <label><span>Serviço</span><select aria-label="Filtrar por serviço" value={serviceFilter} onChange={e=>setServiceFilter(e.target.value)}>
            <option value="all">Todos os serviços</option>{services.map(name=><option key={name} value={name}>{name}</option>)}
          </select></label>
          <label><span>Projeto</span><select aria-label="Filtrar por projeto" value={projectFilter} onChange={e=>setProjectFilter(e.target.value)}>
            <option value="all">Todos os projetos</option><option value="__none__">Sem projeto</option>
            {availableProjects.map(name=><option key={name} value={name}>{name}</option>)}
          </select></label>
          {activeFiltersCount>0&&<button type="button" className="clearFacetButton" onClick={clearFacets}>Limpar filtros</button>}
        </div>}
        <div className="recordActionsBar recordActionRail">
          <button className={favoritesOnly?'secondary selectedFilter':'ghost'} type="button" aria-pressed={favoritesOnly} onClick={()=>setFavoritesOnly(v=>!v)}>★ Favoritos ({items.filter(item=>item.favorite&&item.category!=='login'&&item.category!=='recovery'&&item.category!=='security_question').length})</button>
          <button className={selectionMode?'secondary selectedFilter':'ghost'} type="button" aria-pressed={selectionMode} onClick={()=>selectionMode?stopSelection():(setSelectionMode(true),setSelectedIds([]))}>{selectionMode?'Cancelar seleção':'Selecionar vários'}</button>
          <span className="muted smallText">{filtered.length} registro(s) exibido(s)</span>
        </div>
        {selectionMode&&<div className="bulkPanel" aria-label="Ações em lote">
          <strong>{selectedIds.length} selecionado(s)</strong>
          <div className="bulkSelectionActions"><button className="secondary tiny" type="button" disabled={!filtered.length||busy} onClick={()=>setSelectedIds(old=>[...new Set([...old,...filtered.map(it=>it.id)])])}>Selecionar filtrados</button>
            <button className="ghost tiny" type="button" onClick={()=>setSelectedIds([])} disabled={!selectedIds.length||busy}>Desmarcar</button></div>
          <div className="bulkProjectRow"><label className="field"><span>Destino dos registros selecionados</span>
            <input list="bulk-projects" value={bulkProject} maxLength={60} onChange={e=>setBulkProject(e.target.value)} placeholder="Nome do projeto (vazio = sem projeto)"/>
            <datalist id="bulk-projects">{availableProjects.map(name=><option key={name} value={name}/>)}</datalist></label>
            <button className="secondary" type="button" disabled={!selectedRows.length||busy} onClick={()=>void bulkMove()}>Mover</button>
            <button className="danger" type="button" disabled={!selectedRows.length||busy} onClick={()=>void bulkDelete()}>Excluir selecionados</button>
          </div>
          <p className="muted smallText">Ações aplicadas apenas após confirmação. Em caso de falha, os registros restantes são preservados.</p>
        </div>}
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
                  {records.map(item=><div className="compactRecordRow" key={item.id}>
                    {itemCheckbox(item)}
                    <button type="button" className="recordRowMain" onClick={()=>viewRecord(item)}
                      aria-label={`${selectionMode?'Selecionar':'Abrir'} ${item.title} de ${service}`} disabled={busy}>
                      <span className="compactRecordIcon" aria-hidden="true">{catIcon[item.category]}</span>
                      <span className="compactRecordInfo"><strong>{item.title}</strong>
                        <small>{decodeEnvBundle(item.secret)?`${decodeEnvBundle(item.secret)!.entries.length} variáveis · Grupo ENV` :catLabel[item.category]}{getRecordProject(item)?` · ${getRecordProject(item)}`:''}</small></span>
                      <span className="compactRecordArrow" aria-hidden="true">›</span>
                    </button>{itemFavorite(item)}
                  </div>)}
                </div>}
              </section>;
            })}
          </div>
          : effectiveView==='cards' ? <div className="serviceGroups">{groupedFiltered.map(([service,records])=><section className="serviceGroup" key={service}><h3>{service} <span>{records.length}</span></h3>
            <div className="itemGrid">{records.map(item=><div className="recordCardWrap" key={item.id}>{itemCheckbox(item)}
              <button type="button" className="itemCard" onClick={()=>viewRecord(item)} disabled={busy}><span className="itemIcon">{catIcon[item.category]}</span>
                <span className="itemText"><b>{item.title}</b><small>{decodeEnvBundle(item.secret)?`${decodeEnvBundle(item.secret)!.entries.length} variáveis · Grupo ENV` :catLabel[item.category]} {getRecordProject(item)?`· ${getRecordProject(item)}`:''}</small></span><span className="itemArrow">›</span></button>{itemFavorite(item)}</div>)}</div>
          </section>)}</div>
          :<div className="tableScroll"><table className="recordsTable"><thead><tr><th>{selectionMode?'Selecionar':'Favorito'}</th><th>Registro</th><th>Tipo</th><th>Serviço</th><th>Projeto</th><th>Atualizado</th><th>Ação</th></tr></thead><tbody>
            {filtered.map(item=><tr key={item.id}><td>{itemCheckbox(item)}{itemFavorite(item)}</td><td>{item.title}</td><td>{catLabel[item.category]}</td><td>{item.service||'—'}</td><td>{getRecordProject(item)||'—'}</td><td>{item.updatedAt.slice(0,10)}</td>
              <td><button type="button" className="secondary tiny" disabled={busy} onClick={()=>viewRecord(item)}>{selectionMode?'Selecionar':'Abrir'}</button></td></tr>)}
          </tbody></table></div>
          :<div className="empty"><span>◇</span><h3>{items.length?'Nenhum resultado':'Seu cofre está vazio'}</h3><p>{items.length?'Mude a pesquisa ou filtro.':'Cadastre uma chave ou importe um arquivo ENV. Senhas ficam no menu separado.'}</p><button className="secondary" onClick={openApiWizard}>Criar registro</button></div>}
      </section>
      </>}
      {section==='passwords'&&<PasswordPanel items={items} busy={busy} onCreate={()=>{openEditor({...blank,category:'login',id:crypto.randomUUID(),updatedAt:new Date().toISOString()});}}
        onImport={()=>setShowBrowserImport(true)} onOpen={openDetails} onRemove={remove} onDeleteSelected={deletePasswordsInBulk}/>}
      {section==='security'&&<SecurityPanel items={items} emailOptions={allEmailOptions} onRegisterEmail={registerEmail}
        onSave={saveSecurityRecord} onDelete={remove} onEdit={openEditor}/>}
      {section==='emails'&&<section className="onlineSettingsSection">
        <button className="secondary tiny" type="button" onClick={()=>setSection('records')}>← Registros</button>
        <EmailsPanel current={settings} items={items} onSave={saveSettings} onOpen={openDetails} saving={settingsBusy||settingsReadFailed}/>
      </section>}
      {section==='settings'&&<section className="onlineSettingsSection"><div className="sectionHeading"><div><span className="eyebrow">PREFERÊNCIAS</span><h2>Configurações</h2></div><button className="secondary tiny" type="button" onClick={()=>setSection('records')}>← Registros</button></div>
        <InstanceIdentityPanel current={{vaultName,vaultDescription,accentColor,hasLogo,hasIcon}} onSave={saveInstanceBrand}/>
        {settingsReadFailed&&<p className="settingsError" role="alert">Preferências não carregadas. Bloqueie e desbloqueie o cofre antes de salvar.</p>}
        <OnlineSettingsPanel current={settings} onSave={saveSettings} saving={settingsBusy||settingsReadFailed}/>
        <button className="secondary" type="button" onClick={()=>setSection('emails')}>✉ Gerenciar meus e-mails</button>
        <section className="backupBar"><div><h3>Backup portátil com senha própria (v2)</h3><p>Inclui registros, e-mails, preferências, nome, cor, logotipo e ícone. Para recuperar numa nova instalação, configure primeiro um administrador e depois restaure o arquivo. A restauração substitui os dados atuais; aceita arquivos v1.</p></div><div className="backupActions"><input type="file" hidden ref={fileRef} accept="application/json,.json" onChange={e=>{const file=e.target.files?.[0];if(file){setBackupFile(file);setBackupDialog('restore');}e.target.value='';}}/><button className="secondary" type="button" onClick={()=>fileRef.current?.click()} disabled={busy}>Restaurar</button><button className="secondary" type="button" onClick={()=>setBackupDialog('export')} disabled={busy}>Exportar backup protegido</button></div></section>
        <details className="advancedDetails"><summary>Estrutura dos dados · Avançado</summary>
          <p className="muted">O MongoDB guarda documentos cifrados; esta seção não executa consultas diretas.</p>
          <div className="schemaGrid">
            <div className="settingsCard"><h3>users</h3><p>Conta, hash e dados de recuperação.</p></div>
            <div className="settingsCard"><h3>entries</h3><p>Registros criptografados e datas.</p></div>
            <div className="settingsCard"><h3>vault_settings</h3><p>Preferências criptografadas.</p></div>
          </div>
        <section className="resetDangerZone" aria-labelledby="reset-installation-heading">
          <div><span className="eyebrow resetDangerLabel">AVANÇADO · AÇÃO IRREVERSÍVEL</span>
            <h3 id="reset-installation-heading">Reiniciar instalação</h3>
            <p>Apagar todos os registros, a conta, as preferências e a personalização e voltar à instalação inicial. A conexão do MongoDB e as variáveis da Vercel serão mantidas.</p>
          </div>
          <button type="button" className="danger" disabled={busy||resetBusy} onClick={()=>setResetDialogOpen(true)}>Reiniciar do zero</button>
        </section>
        </details>

      </section>}
      {importMsg&&<div className="notice" role="status">{importMsg}<button className="textOnly" onClick={()=>setImportMsg('')}>✕</button></div>}
      <p className="footnote">{vaultName} · Dados criptografados no navegador.</p>
    </main>}
    {backupDialog&&mode==='open'&&<BackupDialog mode={backupDialog} file={backupFile} busy={busy}
      onCancel={()=>{setBackupDialog(null);setBackupFile(null);}}
      onExport={exportBackup}
      onRestore={async password=>{if(!backupFile)throw new Error('Selecione um arquivo.');await importBackup(backupFile,password);}}/>}
    {error&&mode!=='error'&&<div className="errorToast" role="alert">{error}<button onClick={()=>setError('')} aria-label="Fechar aviso">×</button></div>}
    {resetDialogOpen&&mode==='open'&&<div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!resetBusy)setResetDialogOpen(false);}}>
      <div className="modal resetConfirmModal" role="alertdialog" aria-modal="true" aria-labelledby="reset-confirm-title" aria-describedby="reset-confirm-description" onKeyDown={e=>{if(e.key==='Escape'&&!resetBusy){e.preventDefault();setResetDialogOpen(false);}}}>
        <span className="eyebrow resetDangerLabel">⚠ ATENÇÃO · PERDA DEFINITIVA</span>
        <h2 id="reset-confirm-title">Apagar tudo e reiniciar?</h2>
        <p id="reset-confirm-description">Esta ação apagará permanentemente <strong>{items.length} registro(s)</strong>, seu usuário administrador, senhas de acesso, favoritos, configurações, logotipo e código de recuperação deste cofre. <strong>Não poderá desfazer sem um backup anterior.</strong></p>
        <p className="muted smallText">O banco e os Secrets da Vercel continuarão configurados. Você voltará à tela de instalação para criar uma nova conta.</p>
        <div className="modalActions resetConfirmActions">
          <button type="button" className="secondary" autoFocus disabled={resetBusy} onClick={()=>setResetDialogOpen(false)}>Cancelar</button>
          <button type="button" className="danger" disabled={resetBusy} onClick={()=>void confirmResetInstallation()}>{resetBusy?'Apagando…':'Sim, apagar e reiniciar'}</button>
        </div>
      </div>
    </div>}
    {selectedRecord&&mode==='open'&&<div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelectedRecord(null);}}>
      <div className="modal quickRecordModal" role="dialog" aria-modal="true" aria-label={`Registro ${selectedRecord.title}`}>
        <div className="modalTop"><div><span className="eyebrow">REGISTRO PROTEGIDO</span><h2 className="quickRecordTitle">{selectedRecord.title}</h2></div>
          <button type="button" className="ghost tiny" autoFocus onClick={()=>setSelectedRecord(null)} aria-label="Fechar detalhes">✕</button></div>
        <div className="quickRecordTags"><span>{selectedRecord.service||'Sem serviço'}</span><span>{decodeEnvBundle(selectedRecord.secret)?'Grupo ENV':catLabel[selectedRecord.category]}</span>
          {selectedRecord.accountName&&<span>Conta: {selectedRecord.accountName}</span>}
          {selectedRecord.email&&<span>E-mail: {selectedRecord.email}</span>}
          {selectedRecord.loginUsername&&<span>Usuário: {selectedRecord.loginUsername}</span>}
          {getRecordProject(selectedRecord)&&<span>Projeto: {getRecordProject(selectedRecord)}</span>}</div>
        {selectedRecord.category==='login'&&<div className="quickCredentialDetails" aria-label="Dados da conta">
          {selectedRecord.url&&<div className="quickCredentialLine"><span><b>Site</b><small>{siteOrigin(selectedRecord.url)||'Endereço não navegável'}</small></span><button className="secondary tiny" type="button" disabled={!siteOrigin(selectedRecord.url)} onClick={()=>{const origin=siteOrigin(selectedRecord.url);if(origin)window.open(origin,'_blank','noopener,noreferrer');}}>Abrir site</button></div>}
          {selectedRecord.loginUsername&&<div className="quickCredentialLine"><span><b>Usuário</b><small>{selectedRecord.loginUsername}</small></span><button className="secondary tiny" type="button" onClick={()=>void copySecret(selectedRecord.loginUsername||'')}>Copiar</button></div>}
          {selectedRecord.email&&<div className="quickCredentialLine"><span><b>E-mail</b><small>{selectedRecord.email}</small></span><button className="secondary tiny" type="button" onClick={()=>void copySecret(selectedRecord.email||'')}>Copiar</button></div>}
        </div>}
        <button type="button" className="secondary tiny quickFavoriteAction" aria-pressed={!!selectedRecord.favorite}
          onClick={()=>void toggleFavorite(selectedRecord)} disabled={busy}>
          {selectedRecord.favorite?'★ Remover dos favoritos':'☆ Adicionar aos favoritos'}
        </button>
        {selectedRecord.category==='recovery'?<p className="muted">Use Segurança e recuperação para exibir e atualizar os códigos.</p>: decodeEnvBundle(selectedRecord.secret) ?
          <div className="quickEnvGroup" aria-label="Variáveis do grupo ENV">
            <p className="muted smallText">{decodeEnvBundle(selectedRecord.secret)!.entries.length} variáveis criptografadas neste grupo. Mostre ou copie cada valor separadamente.</p>
            {decodeEnvBundle(selectedRecord.secret)!.entries.map(entry=><div className="quickEnvEntry" key={entry.name}>
              <strong>{entry.name}</strong>{entry.email&&<small className="muted">E-mail: {entry.email}</small>}<code className="quickSecretValue">{revealedGroupKeys.includes(entry.name)?entry.value:'••••••••••••'}</code>
              <div className="quickSecretActions"><button type="button" className="secondary tiny" onClick={()=>setRevealedGroupKeys(keys=>keys.includes(entry.name)?keys.filter(k=>k!==entry.name):[...keys,entry.name])}>{revealedGroupKeys.includes(entry.name)?'Ocultar':'Mostrar'}</button>
                <button type="button" className="secondary tiny" onClick={()=>void copySecret(entry.value)}>Copiar</button></div>
            </div>)}
          </div> : <div className="quickSecretBox"><span className="quickSecretLabel">Valor protegido</span>
            <code className="quickSecretValue">{revealSelected?selectedRecord.secret:'••••••••••••••'}</code>
            <div className="quickSecretActions"><button type="button" className="secondary tiny" aria-pressed={revealSelected}
              onClick={()=>setRevealSelected(v=>!v)}>{revealSelected?'Ocultar':'Mostrar'}</button>
              <button type="button" className="secondary tiny" onClick={()=>void copySecret(selectedRecord.secret)}>Copiar</button></div>
          </div>}
        {selectedRecord.category==='api'&&<div className="apiVerifyPanel" aria-label="Estado da verificação da chave">
          <strong>Verificação da chave</strong>
          <p className="muted smallText">{selectedRecord.verification?`${selectedRecord.verification.status==='valid'?'Autenticada':selectedRecord.verification.status==='invalid'?'Rejeitada':'Inconclusiva'} em ${selectedRecord.verification.checkedAt.slice(0,16).replace('T',' ')} UTC`:'Não verificada'}. A validade pode mudar.</p>
          {selectedRecord.apiExpiresAt&&<p className="muted smallText">Expiração informada: {selectedRecord.apiExpiresAt.slice(0,10)}</p>}
          {selectedRecord.apiScopes?.length? <p className="muted smallText">Escopos informados: {selectedRecord.apiScopes.join(', ')}</p>:null}
          {selectedRecord.verificationHistory?.length? <details><summary>Histórico de verificações ({selectedRecord.verificationHistory.length})</summary>
            <ul className="apiVerifyHistory">{[...selectedRecord.verificationHistory].reverse().map((event,i)=><li key={`${event.checkedAt}-${i}`}>{event.checkedAt.slice(0,16).replace('T',' ')} UTC · {event.provider} · {event.status==='valid'?'Autenticada':event.status==='invalid'?'Rejeitada':'Inconclusiva'}</li>)}</ul>
          </details>:null}
          {canonicalVerifier(selectedRecord.service||'')&&<button type="button" className="secondary tiny" disabled={busy||rechecking} onClick={()=>void reverifySaved(selectedRecord)}>
            {rechecking?'Verificando…':'Verificar novamente (com autorização)'}</button>}
        </div>}
        {selectedRecord.notes&&<details className="quickNotes"><summary>Observações</summary><p>{selectedRecord.notes}</p></details>}
        <div className="quickRecordFooter"><button type="button" className="primary" onClick={()=>{const item=selectedRecord;const group=decodeEnvBundle(item.secret);setSelectedRecord(null);setRevealedGroupKeys([]);if(group)setGroupEditor({item,entries:group.entries});else openEditor(item);}}>{decodeEnvBundle(selectedRecord.secret)?'Editar grupo':'Editar registro'}</button>
          <button type="button" className="danger" disabled={busy} onClick={()=>void remove(selectedRecord)}>Excluir</button></div>
      </div>
    </div>}
    {groupEditor&&mode==='open'&&<div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setGroupEditor(null);}}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`Editar grupo ${groupEditor.item.service}`}>
        <div className="modalTop"><div><span className="eyebrow">GRUPO ENV CRIPTOGRAFADO</span><h2>Editar {groupEditor.item.service}</h2></div>
          <button type="button" className="ghost tiny" disabled={busy} onClick={()=>setGroupEditor(null)}>✕</button></div>
        <p className="muted smallText">Altere os valores individualmente. A atualização cifra novamente todo o grupo e mantém os nomes das variáveis.</p>
        <form className="formGrid" onSubmit={e=>{e.preventDefault();void saveGroupEdit();}}>
          {groupEditor.entries.map((entry,index)=><div className="field" key={entry.name}><span>{entry.name}</span>
            <div className="groupEditRow"><input type={revealedGroupKeys.includes(entry.name)?'text':'password'} value={entry.value} maxLength={8000} autoComplete="off" spellCheck={false}
              onChange={e=>{const value=e.target.value;setGroupEditor(prev=>prev?{...prev,entries:prev.entries.map((row,i)=>i===index?{...row,value}:row)}:null);}}/>
              <button type="button" className="secondary tiny" onClick={()=>setRevealedGroupKeys(keys=>keys.includes(entry.name)?keys.filter(k=>k!==entry.name):[...keys,entry.name])}>{revealedGroupKeys.includes(entry.name)?'Ocultar':'Mostrar'}</button></div>
            <EmailField label={`E-mail de ${entry.name}`} value={entry.email||''} options={allEmailOptions} onRegister={registerEmail} disabled={busy}
              onChange={value=>setGroupEditor(prev=>prev?{...prev,entries:prev.entries.map((row,i)=>i===index?{...row,email:value||undefined}:row)}:null)}/></div>)}
          <div className="modalActions"><button type="submit" className="primary" disabled={busy||groupEditor.entries.some(e=>!e.value.trim())}>Salvar grupo cifrado</button>
            <button type="button" className="secondary" disabled={busy} onClick={()=>setGroupEditor(null)}>Cancelar</button></div>
        </form>
      </div>
    </div>}
    {editor&&mode==='open'&&<div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)setEditor(null);}}><div className="modal" role="dialog" aria-modal="true" aria-label="Editar registro">
      <div className="modalTop"><div><span className="eyebrow">REGISTRO CRIPTOGRAFADO</span><h2>{items.some(it=>it.id===editor.id)?'Editar registro':'Novo registro'}</h2></div><button className="ghost tiny" onClick={()=>setEditor(null)} disabled={busy} aria-label="Fechar">✕</button></div>
      <form className="formGrid" onSubmit={e=>{e.preventDefault();void save(editor);}}>
        <Field label="Título" value={editor.title} onChange={v=>setEditor({...editor,title:v})} placeholder="Ex.: API de mapas"/>
        <label className="inlineCheck"><input type="checkbox" checked={!!editor.favorite} onChange={e=>setEditor({...editor,favorite:e.target.checked})}/>★ Favorito</label>
        <label className="field"><span>Categoria</span><select value={editor.category} disabled={editor.category==='security_question'} onChange={e=>setEditor({...editor,category:e.target.value as Category,...(e.target.value!=='api'?{verification:undefined,verificationHistory:undefined,apiScopes:undefined,apiExpiresAt:undefined}:{})})}>{Object.entries(catLabel).filter(([v])=>!['recovery','security_question'].includes(v)||v===editor.category).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
        <label className="field"><span>Conta (opcional)</span><input value={editor.accountName||''} autoComplete="off" maxLength={60} onChange={e=>setEditor({...editor,accountName:e.target.value})} placeholder="Ex.: Conta pessoal"/></label>
        {editor.category==='security_question'&&<Field label="Pergunta de segurança" value={editor.securityQuestion||''} onChange={v=>setEditor({...editor,securityQuestion:v})} maxLength={250}/>}
        {editor.category==='login'&&<Field label="Usuário de login (opcional, diferente do e-mail)" value={editor.loginUsername||''} onChange={v=>setEditor({...editor,loginUsername:v})} placeholder="Ex.: apelido123" maxLength={254}/>}
        {editor.category==='security_question'?<SecurityAccountFields value={securityAccountEmails(editor)}
          onChange={accounts=>setEditor({...editor,email:accounts.find(v=>v.trim())||'',securityAccountEmails:accounts})}
          options={allEmailOptions} onRegister={registerEmail} disabled={busy}/>
          :<EmailField value={editor.email||''} onChange={v=>setEditor({...editor,email:v})} options={allEmailOptions} onRegister={registerEmail} disabled={busy}/>}
        <div className="editorColumns"><label className="field"><span>Serviço (opcional)</span><input list="service-list" value={editor.service||''} autoComplete="off" maxLength={60} onChange={e=>setEditor({...editor,service:e.target.value,verification:undefined,verificationHistory:undefined,apiScopes:undefined,apiExpiresAt:undefined})} placeholder="Ex.: GitHub"/><datalist id="service-list">{[...new Set(['GitHub','Cloudflare / R2','MongoDB','Cloudinary','Vercel','OpenRouter',...items.map(it=>it.service).filter((it):it is string=>Boolean(it))])].map(name=><option value={name} key={name}/>)}</datalist></label>
        <label className="field"><span>Projeto (opcional)</span><input list="online-project-list" value={editor.project??editor.account} autoComplete="off" maxLength={60} onChange={e=>setEditor({...editor,project:e.target.value,account:e.target.value})} placeholder="Ex.: Vigia IA"/><datalist id="online-project-list">{[...new Set([...settings.projects,...items.map(it=>it.project||it.account).filter(Boolean)])].map(name=><option value={name} key={name}/>)}</datalist></label></div>
        {editor.category!=='recovery'&&<div className="field"><label htmlFor="record-secret">{editor.category==='security_question'?'Resposta protegida':'Valor protegido'}</label><div className="recordSecretInput">
          <input id="record-secret" type={showSecret?'text':'password'} value={editor.secret} onChange={e=>setEditor({...editor,secret:e.target.value,verification:undefined,verificationHistory:undefined,apiScopes:undefined,apiExpiresAt:undefined})} autoComplete="off" spellCheck={false} maxLength={8000}/>
          <button type="button" className="secondary tiny" onClick={()=>setShowSecret(v=>!v)} aria-label={showSecret?'Ocultar valor':'Mostrar valor'}>{showSecret?'Ocultar':'Mostrar'}</button>
          <button type="button" className="secondary tiny" disabled={!editor.secret} onClick={()=>void copySecret(editor.secret)}>Copiar</button>
        </div></div>}
        <details className="optionalNotes"><summary>Observações (opcional)</summary><label className="field"><span>Observações</span><textarea rows={3} value={editor.notes} onChange={e=>setEditor({...editor,notes:e.target.value})} maxLength={5000}/></label></details>
        <div className="modalActions"><button className="primary" disabled={busy}>{busy?'Salvando…':'Salvar criptografado'}</button>{items.some(it=>it.id===editor.id)&&<button type="button" className="danger" disabled={busy} onClick={()=>void remove(editor)}>Excluir</button>}</div>
      </form>
    </div></div>}
    {showApiWizard&&mode==='open'&&<ApiKeyWizard existingItems={items} existingServices={services.filter(s=>s!=='Sem serviço')} existingProjects={availableProjects} emailOptions={allEmailOptions} onRegisterEmail={registerEmail}
      busy={busy} error={error} onClose={()=>setShowApiWizard(false)} onManual={()=>{setShowApiWizard(false);openEditor();}} onSave={saveWizard}/>}
    {showEnvImport&&mode==='open'&&<EnvImportDialog existing={items} emailOptions={allEmailOptions} onRegisterEmail={registerEmail} onClose={()=>setShowEnvImport(false)} onImport={importEnvEntries}/>}
    {showBrowserImport&&mode==='open'&&<BrowserPasswordImportDialog existing={items} emailOptions={allEmailOptions} onRegisterEmail={registerEmail} onClose={()=>setShowBrowserImport(false)} onImport={importBrowserEntries}/>}

  </div>;
}
function Field({label,value,onChange,type='text',placeholder,autoComplete,maxLength=20000}:{label:string;value:string;onChange:(s:string)=>void;type?:string;placeholder?:string;autoComplete?:string;maxLength?:number}){
  return <label className="field"><span>{label}</span><input value={value} onChange={e=>onChange(e.target.value)} type={type} placeholder={placeholder} autoComplete={autoComplete??'off'} spellCheck={false} maxLength={maxLength}/></label>;
}


function RevealField({label,value,onChange,visible,onToggle,autoComplete}:{label:string;value:string;onChange:(s:string)=>void;visible:boolean;onToggle:()=>void;autoComplete:string}){
  return <label className="field"><span>{label}</span><span className="revealFieldWrap"><input type={visible?'text':'password'} value={value} onChange={e=>onChange(e.target.value)} autoComplete={autoComplete} spellCheck={false} maxLength={256}/>
    <button type="button" className="revealFieldButton" aria-label={visible?`Ocultar ${label}`:`Mostrar ${label}`} aria-pressed={visible} onClick={onToggle} title={visible?'Ocultar':'Mostrar'}>{visible?'Ocultar':'Mostrar'}</button></span></label>;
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

