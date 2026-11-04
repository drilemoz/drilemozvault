'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {VaultItem} from '@/lib/types';
import {MAX_CSV_BYTES,parseBrowserPasswords,findBrowserDuplicate,browserDuplicateStatus,browserPasswordReused} from '@/lib/browser-passwords';
import type {BrowserLogin,BrowserParseResult} from '@/lib/browser-passwords';
import {isValidEmail,normalizeEmail} from '@/lib/email-catalog';
import {loginIdentity} from '@/lib/password-audit';
import EmailField from './EmailField';
import {confirmedPercent,progressLabel} from '@/lib/import-progress';
import type {PasswordImportProgress} from '@/lib/import-progress';

type Row=BrowserLogin&{selected:boolean};
type Props={existing:readonly VaultItem[];emailOptions:readonly string[];onRegisterEmail:(email:string)=>Promise<void>;
  onImport:(rows:BrowserLogin[],replace:boolean,onProgress:(progress:PasswordImportProgress)=>void)=>Promise<void>;onClose:()=>void};
export default function BrowserPasswordImportDialog({existing,emailOptions,onRegisterEmail,onImport,onClose}:Props){
  const fileInput=useRef<HTMLInputElement>(null);
  const dialogRef=useRef<HTMLElement>(null);
  const [rows,setRows]=useState<Row[]>([]);const [meta,setMeta]=useState<BrowserParseResult|null>(null);
  const [replace,setReplace]=useState(false);const [saving,setSaving]=useState(false);const [error,setError]=useState('');
  const [progress,setProgress]=useState<PasswordImportProgress|null>(null);
  const [elapsed,setElapsed]=useState(0);
  useEffect(()=>{
    if(!saving)return;
    dialogRef.current?.scrollTo({top:0,behavior:'auto'});
    setElapsed(0);
    const start=Date.now();
    const ticker=window.setInterval(()=>setElapsed(Math.floor((Date.now()-start)/1000)),1000);
    return ()=>window.clearInterval(ticker);
  },[saving]);
  const [applyEmail,setApplyEmail]=useState('');const [visibleCount,setVisibleCount]=useState(60);
  const selected=useMemo(()=>{
    const identities=new Set<string>();
    return rows.filter(r=>r.selected&&(browserDuplicateStatus(r,existing)==='new'||replace&&browserDuplicateStatus(r,existing)==='conflict'))
      .filter(row=>{const id=loginIdentity(row)||`linha:${row.sourceRow}`;if(identities.has(id))return false;identities.add(id);return true;});
  },[rows,existing,replace]);
  const duplicates=useMemo(()=>rows.filter(r=>findBrowserDuplicate(r,existing)),[rows,existing]);
  const duplicateWithinFile=useMemo(()=>rows.filter((row,i)=>rows.slice(0,i).some(prior=>!!loginIdentity(prior) && loginIdentity(prior)===loginIdentity(row))),[rows]);
  const reusedCount=useMemo(()=>rows.filter(row=>browserPasswordReused(row,existing)).length,[rows,existing]);
  const newCount=selected.filter(r=>!findBrowserDuplicate(r,existing)).length;
  const quota=500-existing.length;
  async function loadFile(file:File){
    setError('');setRows([]);setMeta(null);setReplace(false);setVisibleCount(60);
    try{
      if(file.size>MAX_CSV_BYTES)throw new Error('CSV maior que 2 MiB.');
      if(!/\.csv$/i.test(file.name))throw new Error('Selecione um arquivo .csv exportado de um navegador.');
      const parsed=parseBrowserPasswords(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      setRows(parsed.rows.map(row=>({...row,selected:browserDuplicateStatus(row,existing)==='new'})));
      // Só metadados permanecem separadamente; os segredos são mantidos apenas no estado transitório.
      setMeta({rows:[],ignored:parsed.ignored,columns:parsed.columns});
    }catch(e){setError(e instanceof Error?e.message:'Arquivo não reconhecido.');}
  }
  function update(index:number,fields:Partial<Row>){setRows(old=>old.map(row=>row.sourceRow===index?{...row,...fields}:row));}
  async function submit(){
    if(saving||selected.length===0)return;
    if(newCount>quota){setError(`Espaço insuficiente: ${quota} vagas livres. Desmarque alguns registros.`);return;}
    if(selected.some(row=>row.email&&!isValidEmail(row.email))){setError('Revise os e-mails inválidos antes de importar.');return;}
    if(replace&&selected.some(row=>findBrowserDuplicate(row,existing))&&
      !window.confirm('Substituir senhas dos registros selecionados que já existem? Guarde um backup criptografado antes de continuar.'))return;
    setSaving(true);setError('');setProgress({completed:0,total:selected.length,phase:'preparing'});
    try{
      await onImport(selected.map(({selected:_,...row})=>row),replace,setProgress);
      setRows([]);setMeta(null);onClose();
    }catch(e){setError(e instanceof Error?e.message:'Falha na importação. Revise os registros antes de repetir.');}
    finally{setSaving(false);setProgress(null);}
  }
  function setAll(active:boolean){setRows(r=>r.map(x=>({...x,selected:active&&(browserDuplicateStatus(x,existing)==='new'||replace&&browserDuplicateStatus(x,existing)==='conflict')})));}
  return <div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!saving)onClose();}}>
    <section ref={dialogRef} className="modal browserImportModal" role="dialog" aria-modal="true" aria-labelledby="browser-import-title">
      <div className="modalTop"><div><span className="eyebrow">CSV LOCAL · SENHAS</span><h2 id="browser-import-title">Importar senhas do navegador</h2></div>
        <button className="ghost tiny" type="button" disabled={saving} onClick={onClose} aria-label="Fechar">✕</button></div>
      {saving&&progress?<div className="importProgressScreen" role="status" aria-live="polite" aria-atomic="true">
        <div className="importProgressIcon" aria-hidden="true">🔒</div>
        <h3>Importando senhas</h3>
        <strong className="importProgressPercent">{confirmedPercent(progress)}%</strong>
        <progress className="importProgressBar" max={100} value={confirmedPercent(progress)} aria-label="Progresso da importação"/>
        <p className="muted">{progressLabel(progress.phase)}</p>
        <p className="muted smallText">{progress.completed} de {progress.total} registro(s) confirmado(s) · {elapsed}s decorridos</p>
        {elapsed>=25&&<p className="importProgressWarning">Aguardando resposta do servidor. Não repita a operação; algumas senhas podem já ter sido salvas.</p>}
        <p className="muted smallText">A porcentagem conta somente registros confirmados pelo servidor. Não feche esta aba enquanto a importação estiver em andamento.</p>
      </div>:<>
      <p className="muted">Compatível com exportações CSV de Chrome/Google, Edge, Firefox e Safari/Senhas da Apple que contenham as colunas de login. O arquivo não é enviado para análise no servidor; as senhas não aparecem na prévia.</p>
      <p className="apiWizardWarning"><strong>Atenção:</strong> o CSV exportado contém senhas em texto puro. Exclua-o com segurança depois de conferir a importação; ele não é apagado automaticamente do aparelho.</p>
      <input type="file" hidden ref={fileInput} accept=".csv,text/csv" onChange={e=>{const file=e.target.files?.[0];if(file)void loadFile(file);e.target.value='';}}/>
      <div className="importSourceActions"><button className="primary" type="button" disabled={saving} onClick={()=>fileInput.current?.click()}>↥ Selecionar CSV</button><span className="muted smallText">Máximo 2 MiB e 2.500 linhas · até 500 registros no cofre</span></div>
      {meta&&<>
        <div className="importSummary"><strong>{rows.length} senhas encontradas · {selected.length} selecionadas</strong><span className="muted">{duplicates.length} cadastros já existentes · {duplicateWithinFile.length} repetidas no arquivo · {reusedCount} senhas reutilizadas · {meta.ignored} linhas ignoradas · {quota} vagas disponíveis</span></div>
        <p className="muted smallText">Duplicatas são reconhecidas localmente pelo domínio e usuário: valores idênticos são ignorados; senhas diferentes exigem revisão e confirmação. Reutilização entre contas é sinalizada, não excluída. Atribua um e-mail diferente ao login apenas quando souber a qual conta pertence.</p>
        {duplicates.length>0&&<label className="inlineCheck"><input type="checkbox" checked={replace} disabled={saving} onChange={e=>{setReplace(e.target.checked);setRows(old=>old.map(row=>({...row,selected:browserDuplicateStatus(row,existing)==='new'})));}}/>Permitir selecionar registros existentes para substituir a senha (com confirmação)</label>}
        <div className="importSelectionActions"><button className="ghost tiny" type="button" onClick={()=>setAll(true)}>Marcar disponíveis</button><button className="ghost tiny" type="button" onClick={()=>setRows(old=>{let left=Math.max(0,quota);return old.map(row=>{
            if(browserDuplicateStatus(row,existing)==='identical'||!replace&&findBrowserDuplicate(row,existing))return {...row,selected:false};
            const duplicate=!!findBrowserDuplicate(row,existing);
            if(!duplicate&&left<=0)return {...row,selected:false};
            if(!duplicate)left--;
            return {...row,selected:true};
          });})}>Selecionar até {Math.max(0,quota)} vagas</button>
          <button className="ghost tiny" type="button" onClick={()=>setAll(false)}>Desmarcar todos</button></div>
        <div className="browserBulkEmail"><EmailField label="E-mail para atribuir a vários registros (opcional)" hint="Não altera as senhas. Use Aplicar para preencher os e-mails dos registros selecionados." value={applyEmail} onChange={setApplyEmail} options={emailOptions} onRegister={onRegisterEmail} disabled={saving}/>
          <button type="button" className="secondary tiny" disabled={saving||!isValidEmail(applyEmail)} onClick={()=>setRows(old=>old.map(row=>row.selected?{...row,email:normalizeEmail(applyEmail)}:row))}>Aplicar aos selecionados</button></div>
        <div className="browserImportList" aria-label="Prévia de senhas sem valores">
          {rows.slice(0,visibleCount).map(row=>{
            const duplicate=findBrowserDuplicate(row,existing);
            const status=browserDuplicateStatus(row,existing);
            const reused=browserPasswordReused(row,existing);
            return <div className="browserImportRow" key={row.sourceRow}>
              <label className="browserImportTitle"><input type="checkbox" checked={row.selected&&(!duplicate||replace)} disabled={saving||status==='identical'||status==='conflict'&&!replace} onChange={e=>update(row.sourceRow,{selected:e.target.checked})}/>
                <span><b>{row.title}</b><small className="muted">{row.url||'Sem URL'} · Usuário: {row.loginUsername||'não informado'}{status==='identical'?' · Já cadastrado (mesma senha)':status==='conflict'?' · Conflito: senha diferente':''}{duplicateWithinFile.some(r=>r.sourceRow===row.sourceRow)?' · Repetida no CSV':''}{reused?' · Senha reutilizada em outra conta':''}</small></span></label>
              <EmailField label="E-mail vinculado" value={row.email} options={emailOptions} onRegister={onRegisterEmail} disabled={saving} onChange={v=>update(row.sourceRow,{email:v})}/>
            </div>;
          })}
          {visibleCount<rows.length&&<button type="button" className="secondary" onClick={()=>setVisibleCount(v=>v+60)}>Mostrar mais ({rows.length-visibleCount} restantes)</button>}
        </div>
        <p className="muted smallText">Prévia oculta os valores. Se algum e-mail estiver em branco, ele poderá ser associado após a importação na edição do registro.</p>
        <div className="modalActions"><button className="secondary" type="button" disabled={saving} onClick={()=>{setMeta(null);setRows([]);setError('');}}>Voltar</button>
          <button className="primary" type="button" disabled={saving||!selected.length||newCount>quota||selected.some(row=>row.email&&!isValidEmail(row.email))} onClick={()=>void submit()}>{saving?'Salvando…':`Importar ${selected.length} senha(s)`}</button></div>
      </>}
      </>}
      {error&&<p className="settingsError" role="alert">{error}</p>}
    </section>
  </div>;
}
