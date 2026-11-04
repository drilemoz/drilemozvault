'use client';
import { useMemo, useRef, useState } from 'react';
import type { VaultItem } from '@/lib/types';
import { MAX_ENV_SIZE, parseEnvText } from '@/lib/env-import';
import { findEnvDuplicate } from '@/lib/env-bundles';
import type { ImportMode } from '@/lib/env-bundles';
import type { EnvCategory, ParsedEnvEntry, ParsedEnv } from '@/lib/env-import';
import {isValidEmail,normalizeEmail} from '@/lib/email-catalog';
import EmailField from './EmailField';

type Row = ParsedEnvEntry & { group: string; selected: boolean };
type Props = {
  existing: VaultItem[];
  emailOptions: readonly string[];
  onRegisterEmail: (email:string)=>Promise<void>;
  onClose: () => void;
  onImport: (entries: ParsedEnvEntry[], project: string, mode: ImportMode, replace: boolean) => Promise<void>;
};
const labels: Record<EnvCategory,string> = {
  api:'Chave de API', login:'Login/Conexão', token:'Token/Secret', note:'Nota segura', config:'Configuração',
};
export default function EnvImportDialog({existing,emailOptions,onRegisterEmail,onClose,onImport}:Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [input,setInput] = useState('');
  const [rows,setRows] = useState<Row[]>([]);
  const [meta,setMeta] = useState<Omit<ParsedEnv,'entries'>|null>(null);
  const [project,setProject] = useState('');
  const [commonEmail,setCommonEmail] = useState('');
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  const [mode,setMode] = useState<ImportMode>('individual');
  const [allowReplace,setAllowReplace] = useState(false);
  const remaining = Math.max(0,500-existing.length);
  const groups=useMemo(()=>{
    const map=new Map<string,Row[]>();
    for(const row of rows){const group=row.service.trim()||'Sem serviço';map.set(group,[...(map.get(group)??[]),row]);}
    return [...map.entries()];
  },[rows]);
  const duplicates = rows.filter(row=>findEnvDuplicate(row.name,project,existing));
  const selected = rows.filter(row=>row.selected && (allowReplace || !findEnvDuplicate(row.name,project,existing)));
  const replacing = selected.filter(row=>findEnvDuplicate(row.name,project,existing));

  function applyParsed(parsed: ParsedEnv) {
    setRows(parsed.entries.map(row=>({...row,group:row.service,selected:true})));
    setMeta({projectHint:parsed.projectHint,skippedLines:parsed.skippedLines,duplicateNames:parsed.duplicateNames});
    setProject(parsed.projectHint);
    setAllowReplace(false);
    setInput(''); // elimina o texto original do editor após interpretação
    setError('');
  }
  async function parseFile(file:File) {
    setError('');
    try {
      if (file.size>MAX_ENV_SIZE) throw new Error('Arquivo muito grande (máximo 128 KiB).');
      applyParsed(parseEnvText(await file.text()));
    } catch(e) {setError(e instanceof Error?e.message:'Arquivo ENV inválido.');}
  }
  function parseText() {
    try { applyParsed(parseEnvText(input)); }
    catch(e) {setError(e instanceof Error?e.message:'Texto ENV inválido.');}
  }
  function updateRow(name:string, change:Partial<Row>) {
    setRows(old=>old.map(row=>row.name===name?{...row,...change}:row));
  }
  async function confirm() {
    if (!selected.length || saving) return;
    if (project.trim().length>60) {setError('Nome do projeto: máximo de 60 caracteres.');return;}
    if (mode==='individual' && selected.length-replacing.length>remaining) {setError(`Espaço disponível: ${remaining} registros. Selecione menos variáveis.`);return;}
    if (selected.some(row=>row.email&&!isValidEmail(row.email))) {setError('Revise os e-mails associados inválidos.');return;}
    if (selected.some(row=>!row.service.trim()||row.service.trim().length>60)) {
      setError('Informe um serviço com 1 a 60 caracteres para cada variável selecionada.');return;
    }
    if(replacing.length && !window.confirm(`Substituir o conteúdo de ${replacing.length} variável(is) já cadastrada(s)? Esta operação não pode ser desfeita sem backup.`))return;
    setSaving(true);setError('');
    try {
      // Dados brutos só deixam este componente para serem cifrados pelo navegador.
      await onImport(selected.map(({name,value,service,category,email})=>({name,value,service:service.trim(),category,...(email?{email:normalizeEmail(email)}:{})})),project.trim(),mode,allowReplace);
      setRows([]);setInput('');onClose();
    } catch(e) {
      setError(e instanceof Error?e.message:'Falha ao importar. Confira os registros carregados antes de tentar novamente.');
    } finally {setSaving(false);}
  }
  return <div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!saving)onClose();}}>
    <section className="modal envImportModal" role="dialog" aria-modal="true" aria-labelledby="env-import-title">
      <div className="modalTop"><div><span className="eyebrow">IMPORTAÇÃO LOCAL</span><h2 id="env-import-title">Importar credenciais</h2></div>
        <button type="button" className="ghost tiny" disabled={saving} onClick={onClose} aria-label="Fechar importação">✕</button></div>
      <p className="muted">Selecione um arquivo ENV ou cole seu conteúdo. O sistema separa as chaves por serviço antes de salvar.</p>
      {!meta ? <>
        <div className="importSourceActions">
          <input ref={fileInput} type="file" hidden accept=".env,.txt,text/plain" onChange={e=>{const file=e.target.files?.[0];if(file)void parseFile(file);e.target.value='';}}/>
          <button type="button" className="primary" onClick={()=>fileInput.current?.click()}>↥ Selecionar arquivo</button>
          <span className="muted">.env, .env.txt, .txt · até 128 KiB</span>
        </div>
        <label className="field" htmlFor="env-raw-text"><span>Ou cole o texto ENV</span>
          <textarea id="env-raw-text" rows={5} value={input} onChange={e=>setInput(e.target.value)} autoComplete="off" spellCheck={false} placeholder={'GITHUB_TOKEN=valor\nMONGODB_URI=valor'}/>
        </label>
        <p className="muted smallText">Os valores ficam somente na memória desta página e não são mostrados na prévia. Nada é enviado antes da confirmação.</p>
        <button type="button" className="secondary" disabled={!input.trim()} onClick={parseText}>Analisar texto</button>
      </> : <>
        <div className="importSummary">
          <strong>{rows.length} variáveis encontradas · {groups.length} grupos</strong>
          <span className="muted">{selected.length} selecionadas · {duplicates.length} já cadastradas{meta.duplicateNames?` · ${meta.duplicateNames} duplicadas no arquivo`:''}{meta.skippedLines?` · ${meta.skippedLines} linhas ignoradas`:''}</span>
        </div>
        <label className="field"><span>Projeto para esses registros (opcional)</span>
          <input maxLength={60} value={project} onChange={e=>setProject(e.target.value)} autoComplete="off" placeholder="Ex.: AL Sistemas"/>
        </label>
        <div className="browserBulkEmail"><EmailField label="E-mail comum (opcional)" hint="Pode associar o mesmo e-mail a todas as variáveis selecionadas. E-mails individuais podem ser ajustados abaixo." value={commonEmail} onChange={setCommonEmail} options={emailOptions} onRegister={onRegisterEmail} disabled={saving}/>
          <button type="button" className="secondary tiny" disabled={!isValidEmail(commonEmail)||saving} onClick={()=>setRows(rows=>rows.map(row=>row.selected?{...row,email:normalizeEmail(commonEmail)}:row))}>Aplicar aos selecionados</button></div>
        <fieldset className="envImportModes"><legend>Como salvar</legend>
          <label><input type="radio" name="env-import-mode" checked={mode==='individual'} onChange={()=>setMode('individual')}/> Um registro por variável</label>
          <label><input type="radio" name="env-import-mode" checked={mode==='grouped'} onChange={()=>setMode('grouped')}/> Um registro por serviço (grupo ENV)</label>
          <p className="muted smallText">{mode==='grouped'?'Cada serviço vira um grupo protegido com cada chave disponível para Mostrar e Copiar separadamente. Grupos existentes recebem apenas variáveis novas.':'Cada chave é um registro independente e continua aparecendo sob o serviço correspondente.'}</p>
        </fieldset>
        {duplicates.length>0&&<div className="envDuplicateReview">
          <strong>{duplicates.length} duplicata(s) encontrada(s) neste projeto</strong>
          <label><input type="checkbox" checked={allowReplace} onChange={e=>{setAllowReplace(e.target.checked);if(e.target.checked)setRows(old=>old.map(row=>findEnvDuplicate(row.name,project,existing)?{...row,selected:false}:row));}}/> Permitir selecionar duplicatas para substituir valores</label>
          <p className="muted smallText">Por padrão nenhuma variável existente é sobrescrita. A substituição só ocorrerá após seleção individual e confirmação.</p>
        </div>}
        <div className="importSelectionActions">
          <button type="button" className="ghost tiny" onClick={()=>setRows(r=>r.map(x=>({...x,selected:!findEnvDuplicate(x.name,project,existing)})))}>Marcar todos</button>
          <button type="button" className="ghost tiny" onClick={()=>setRows(r=>r.map(x=>({...x,selected:false})))}>Desmarcar</button>
        </div>
        <div className="importGroups">
          {groups.map(([group,records])=><details key={group} className="importGroup" open={groups.length<=3?true:undefined}>
            <summary><span>{group}</span><span className="muted">{records.length} {records.length===1?'variável':'variáveis'}</span></summary>
            {records.map(row=>{
              const duplicate=findEnvDuplicate(row.name,project,existing);
              return <div key={row.name} className={`importEntry${duplicate?' importDuplicate':''}`}>
                <label className="importEntryTitle"><input type="checkbox" checked={row.selected&&(!duplicate||allowReplace)} disabled={!!duplicate&&!allowReplace} onChange={e=>updateRow(row.name,{selected:e.target.checked})}/>
                  <code>{row.name}</code></label>
                {duplicate&&<small className="muted">Já existe {findEnvDuplicate(row.name,project,existing)?.title.startsWith('ENV · ')?'em um grupo':'como registro'} neste projeto. {allowReplace?'Marque para substituir após confirmar.':'Preservada por padrão.'}</small>}
                  <div className="importEntryFields">
                    <label>Serviço<input maxLength={60} aria-label={`Serviço de ${row.name}`} value={row.service} onChange={e=>updateRow(row.name,{service:e.target.value})}/></label>
                    <label>Tipo<select aria-label={`Tipo de ${row.name}`} value={row.category} onChange={e=>updateRow(row.name,{category:e.target.value as EnvCategory})}>
                      {Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
                    </select></label>
                  </div>
                  <EmailField label={`E-mail de ${row.name} (opcional)`} value={row.email||''} options={emailOptions} onRegister={onRegisterEmail} onChange={value=>updateRow(row.name,{email:value})} disabled={saving}/>
              </div>;
            })}
          </details>)}
        </div>
        <p className="muted smallText">Prévia sem valores. {mode==='grouped'?'Será criado ou atualizado um grupo por serviço.':'Um registro por variável.'} Duplicatas são preservadas por padrão; revise o tipo e serviço antes de salvar.</p>
        <div className="modalActions importFooter">
          <button type="button" className="secondary" disabled={saving} onClick={()=>{setRows([]);setMeta(null);setError('');}}>Voltar</button>
          <button type="button" className="primary" disabled={saving||selected.length===0||(mode==='individual'&&selected.length-replacing.length>remaining)||selected.some(row=>row.email&&!isValidEmail(row.email))} onClick={()=>void confirm()}>
            {saving?'Criptografando e salvando…':`Importar ${selected.length} ${selected.length===1?'variável':'variáveis'}`}
          </button>
        </div>
      </>}
      {error&&<p role="alert" className="settingsError">{error}</p>}
    </section>
  </div>;
}
