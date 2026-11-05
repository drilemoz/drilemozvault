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
  const [reviewFilter,setReviewFilter]=useState<'all'|'new'|'identical'|'conflict'|'file'>('all');
  const selected=useMemo(()=>{
    const identities=new Set<string>();
    return rows.filter(r=>r.selected&&(browserDuplicateStatus(r,existing)==='new'||replace&&browserDuplicateStatus(r,existing)==='conflict'))
      .filter(row=>{const id=loginIdentity(row)||`linha:${row.sourceRow}`;if(identities.has(id))return false;identities.add(id);return true;});
  },[rows,existing,replace]);
  const duplicates=useMemo(()=>rows.filter(r=>findBrowserDuplicate(r,existing)),[rows,existing]);
  const duplicateWithinFile=useMemo(()=>{
    const seen=new Set<string>();const repeats=new Set<number>();
    for(const row of rows){const id=loginIdentity(row);if(id&&seen.has(id))repeats.add(row.sourceRow);else if(id)seen.add(id);}
    return repeats;
  },[rows]);
  const reviewCounts=useMemo(()=>({
    new:rows.filter(r=>browserDuplicateStatus(r,existing)==='new'&&!duplicateWithinFile.has(r.sourceRow)).length,
    identical:rows.filter(r=>browserDuplicateStatus(r,existing)==='identical').length,
    conflict:rows.filter(r=>browserDuplicateStatus(r,existing)==='conflict').length,
    file:duplicateWithinFile.size,
  }),[rows,existing,duplicateWithinFile]);
  const visibleRows=rows.filter(row=>reviewFilter==='all'||(reviewFilter==='file'?duplicateWithinFile.has(row.sourceRow):browserDuplicateStatus(row,existing)===reviewFilter&&(reviewFilter!=='new'||!duplicateWithinFile.has(row.sourceRow))));
  const reusedCount=useMemo(()=>rows.filter(row=>browserPasswordReused(row,existing)).length,[rows,existing]);
  const newCount=selected.filter(r=>!findBrowserDuplicate(r,existing)).length;
  const quota=500-existing.length;
  async function loadFile(file:File){
    setError('');setRows([]);setMeta(null);setReplace(false);setVisibleCount(60);setReviewFilter('all');
    try{
      if(file.size>MAX_CSV_BYTES)throw new Error('CSV maior que 2 MiB.');
      if(!/\.csv$/i.test(file.name))throw new Error('Selecione um arquivo .csv exportado de um navegador.');
      const parsed=parseBrowserPasswords(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()));
      const seen=new Set<string>();
      setRows(parsed.rows.map(row=>{const id=loginIdentity(row);const first=!id||!seen.has(id);if(id)seen.add(id);
        return {...row,selected:first&&browserDuplicateStatus(row,existing)==='new'};
      }));
      // Só metadados permanecem separadamente; os segredos são mantidos apenas no estado transitório.
      setMeta({rows:[],ignored:parsed.ignored,columns:parsed.columns});
    }catch(e){setError(e instanceof Error?e.message:'Arquivo não reconhecido.');}
  }
  function update(index:number,fields:Partial<Row>){setRows(old=>{
    const target=old.find(row=>row.sourceRow===index);
    const identity=target?loginIdentity(target):'';
    return old.map(row=>row.sourceRow===index?{...row,...fields}:
      fields.selected&&identity&&loginIdentity(row)===identity?{...row,selected:false}:row);
  });}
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
  function setAll(active:boolean){setRows(old=>{
    const seen=new Set<string>();return old.map(row=>{
      const id=loginIdentity(row);const first=!id||!seen.has(id);if(id)seen.add(id);
      return {...row,selected:active&&first&&(browserDuplicateStatus(row,existing)==='new'||replace&&browserDuplicateStatus(row,existing)==='conflict')};
    });
  });}
  function selectWithinQuota(){setRows(old=>{
    let free=Math.max(0,quota);const seen=new Set<string>();
    return old.map(row=>{
      const id=loginIdentity(row);const first=!id||!seen.has(id);if(id)seen.add(id);
      const status=browserDuplicateStatus(row,existing);
      const allowed=first&&(status==='new'||replace&&status==='conflict');
      const selected=allowed&&(status!=='new'||free>0);
      if(selected&&status==='new')free--;
      return {...row,selected};
    });
  });}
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
        <div className="importSummary"><strong>{rows.length} senhas encontradas · {selected.length} selecionadas</strong>
          <span className="muted">{reviewCounts.new} novas · {reviewCounts.identical} idênticas no cofre · {reviewCounts.conflict} conflitos · {reviewCounts.file} repetidas no CSV · {reusedCount} reutilizações · {meta.ignored} linhas ignoradas · {quota} vagas disponíveis</span></div>
        <div className="importReviewFilters" aria-label="Revisar importação">
          {([['all','Todas',rows.length],['new','Novas',reviewCounts.new],['identical','Já cadastradas',reviewCounts.identical],['conflict','Conflitos',reviewCounts.conflict],['file','Repetidas no CSV',reviewCounts.file]] as const).map(([kind,label,count])=><button type="button" key={kind} className={reviewFilter===kind?'secondary selectedFilter':'ghost'} aria-pressed={reviewFilter===kind} disabled={saving} onClick={()=>{setReviewFilter(kind);setVisibleCount(60);}}>{label} ({count})</button>)}
        </div>
        {reviewCounts.identical>0&&<p className="muted smallText">As {reviewCounts.identical} senhas idênticas já salvas no cofre estão desmarcadas e não serão importadas novamente.</p>}
        {reviewCounts.file>0&&<p className="muted smallText">Registros repetidos no próprio CSV ficam desmarcados inicialmente. Você pode escolher outra ocorrência, mas apenas uma por site e usuário será importada.</p>}
        <p className="muted smallText">Duplicatas são reconhecidas localmente pelo domínio e usuário: valores idênticos são ignorados; senhas diferentes exigem revisão e confirmação. Reutilização entre contas é sinalizada, não excluída. Atribua um e-mail diferente ao login apenas quando souber a qual conta pertence.</p>
        {duplicates.length>0&&<label className="inlineCheck"><input type="checkbox" checked={replace} disabled={saving} onChange={e=>{setReplace(e.target.checked);setRows(old=>old.map(row=>({...row,selected:browserDuplicateStatus(row,existing)==='new'})));}}/>Permitir selecionar registros existentes para substituir a senha (com confirmação)</label>}
        <div className="importSelectionActions"><button className="ghost tiny" type="button" onClick={()=>setAll(true)}>Marcar disponíveis</button><button className="ghost tiny" type="button" onClick={selectWithinQuota}>Selecionar até {Math.max(0,quota)} vagas</button>
          <button className="ghost tiny" type="button" onClick={()=>setAll(false)}>Desmarcar todos</button>
          {reviewCounts.file>0&&<button className="ghost tiny" type="button" onClick={()=>setRows(old=>old.map(row=>duplicateWithinFile.has(row.sourceRow)?{...row,selected:false}:row))}>Desmarcar repetidas no CSV</button>}</div>
        <div className="browserBulkEmail"><EmailField label="E-mail para atribuir a vários registros (opcional)" hint="Não altera as senhas. Use Aplicar para preencher os e-mails dos registros selecionados." value={applyEmail} onChange={setApplyEmail} options={emailOptions} onRegister={onRegisterEmail} disabled={saving}/>
          <button type="button" className="secondary tiny" disabled={saving||!isValidEmail(applyEmail)} onClick={()=>setRows(old=>old.map(row=>row.selected?{...row,email:normalizeEmail(applyEmail)}:row))}>Aplicar aos selecionados</button></div>
        <div className="browserImportList" aria-label="Prévia de senhas sem valores">
          {visibleRows.slice(0,visibleCount).map(row=>{
            const duplicate=findBrowserDuplicate(row,existing);
            const status=browserDuplicateStatus(row,existing);
            const reused=browserPasswordReused(row,existing);
            return <div className="browserImportRow" key={row.sourceRow}>
              <label className="browserImportTitle"><input type="checkbox" checked={row.selected&&(!duplicate||replace)} disabled={saving||status==='identical'||status==='conflict'&&!replace} onChange={e=>update(row.sourceRow,{selected:e.target.checked})}/>
                <span><b>{row.title}</b><small className="muted">{row.url||'Sem URL'} · Usuário: {row.loginUsername||'não informado'}{status==='identical'?' · Já cadastrado (mesma senha)':status==='conflict'?' · Conflito: senha diferente':''}{duplicateWithinFile.has(row.sourceRow)?' · Repetida no CSV (escolha apenas uma)':''}{reused?' · Senha reutilizada em outra conta':''}</small></span></label>
              <EmailField label="E-mail vinculado" value={row.email} options={emailOptions} onRegister={onRegisterEmail} disabled={saving} onChange={v=>update(row.sourceRow,{email:v})}/>
            </div>;
          })}
          {visibleRows.length===0&&<p className="muted">Nenhuma senha nesta categoria.</p>}
          {visibleCount<visibleRows.length&&<button type="button" className="secondary" onClick={()=>setVisibleCount(v=>v+60)}>Mostrar mais ({visibleRows.length-visibleCount} restantes)</button>}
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
