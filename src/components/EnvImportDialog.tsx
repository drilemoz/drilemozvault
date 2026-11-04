'use client';
import { useMemo, useRef, useState } from 'react';
import type { VaultItem } from '@/lib/types';
import { isDuplicateEnv, MAX_ENV_SIZE, parseEnvText } from '@/lib/env-import';
import type { EnvCategory, ParsedEnvEntry, ParsedEnv } from '@/lib/env-import';

type Row = ParsedEnvEntry & { group: string; selected: boolean };
type Props = {
  existing: VaultItem[];
  onClose: () => void;
  onImport: (entries: ParsedEnvEntry[], project: string) => Promise<void>;
};
const labels: Record<EnvCategory,string> = {
  api:'Chave de API', login:'Login/Conexão', token:'Token/Secret', note:'Configuração',
};
export default function EnvImportDialog({existing,onClose,onImport}:Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [input,setInput] = useState('');
  const [rows,setRows] = useState<Row[]>([]);
  const [meta,setMeta] = useState<Omit<ParsedEnv,'entries'>|null>(null);
  const [project,setProject] = useState('');
  const [error,setError] = useState('');
  const [saving,setSaving] = useState(false);
  const remaining = Math.max(0,500-existing.length);
  const groups=useMemo(()=>{
    const map=new Map<string,Row[]>();
    for(const row of rows) map.set(row.group,[...(map.get(row.group)??[]),row]);
    return [...map.entries()];
  },[rows]);
  const duplicates = rows.filter(row=>isDuplicateEnv(row.name,project,existing));
  const eligible = rows.filter(row=>!isDuplicateEnv(row.name,project,existing));
  const selected = eligible.filter(row=>row.selected);

  function applyParsed(parsed: ParsedEnv) {
    setRows(parsed.entries.map(row=>({...row,group:row.service,selected:true})));
    setMeta({projectHint:parsed.projectHint,skippedLines:parsed.skippedLines,duplicateNames:parsed.duplicateNames});
    setProject(parsed.projectHint);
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
    if (selected.length>remaining) {setError(`Espaço disponível: ${remaining} registros. Selecione menos variáveis.`);return;}
    if (selected.some(row=>!row.service.trim()||row.service.trim().length>60)) {
      setError('Informe um serviço com 1 a 60 caracteres para cada variável selecionada.');return;
    }
    setSaving(true);setError('');
    try {
      // Dados brutos só deixam este componente para serem cifrados pelo navegador.
      await onImport(selected.map(({name,value,service,category})=>({name,value,service:service.trim(),category})),project.trim());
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
        <div className="importSelectionActions">
          <button type="button" className="ghost tiny" onClick={()=>setRows(r=>r.map(x=>({...x,selected:true})))}>Marcar todos</button>
          <button type="button" className="ghost tiny" onClick={()=>setRows(r=>r.map(x=>({...x,selected:false})))}>Desmarcar</button>
        </div>
        <div className="importGroups">
          {groups.map(([group,records])=><details key={group} className="importGroup" open={groups.length<=3?true:undefined}>
            <summary><span>{group}</span><span className="muted">{records.length} {records.length===1?'variável':'variáveis'}</span></summary>
            {records.map(row=>{
              const duplicate=isDuplicateEnv(row.name,project,existing);
              return <div key={row.name} className={`importEntry${duplicate?' importDuplicate':''}`}>
                <label className="importEntryTitle"><input type="checkbox" checked={row.selected&&!duplicate} disabled={duplicate} onChange={e=>updateRow(row.name,{selected:e.target.checked})}/>
                  <code>{row.name}</code></label>
                {duplicate?<small className="muted">Já existe neste projeto; não será substituída.</small>:
                  <div className="importEntryFields">
                    <label>Serviço<input maxLength={60} aria-label={`Serviço de ${row.name}`} value={row.service} onChange={e=>updateRow(row.name,{service:e.target.value})}/></label>
                    <label>Tipo<select aria-label={`Tipo de ${row.name}`} value={row.category} onChange={e=>updateRow(row.name,{category:e.target.value as EnvCategory})}>
                      {Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
                    </select></label>
                  </div>}
              </div>;
            })}
          </details>)}
        </div>
        <p className="muted smallText">Prévia sem valores. Um registro por variável selecionada; nomes existentes no projeto serão preservados. Pode corrigir serviço e tipo antes de importar.</p>
        <div className="modalActions importFooter">
          <button type="button" className="secondary" disabled={saving} onClick={()=>{setRows([]);setMeta(null);setError('');}}>Voltar</button>
          <button type="button" className="primary" disabled={saving||selected.length===0||selected.length>remaining} onClick={()=>void confirm()}>
            {saving?'Criptografando e salvando…':`Importar ${selected.length} ${selected.length===1?'registro':'registros'}`}
          </button>
        </div>
      </>}
      {error&&<p role="alert" className="settingsError">{error}</p>}
    </section>
  </div>;
}
