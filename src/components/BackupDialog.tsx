'use client';
import {useState} from 'react';

type Props={
  mode:'export'|'restore';file?:File|null;busy:boolean;
  onCancel:()=>void;
  onExport:(password:string)=>Promise<void>;
  onRestore:(password:string)=>Promise<void>;
};
/** O campo da senha só existe enquanto o diálogo está aberto; nunca persistir. */
export default function BackupDialog({mode,file,busy,onCancel,onExport,onRestore}:Props){
  const [password,setPassword]=useState('');
  const [confirmation,setConfirmation]=useState('');
  const isExport=mode==='export';
  const valid=isExport?password.length>=12&&password.length<=256&&password===confirmation:password.length>0;
  return <div className="modalBackdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onCancel();}}>
    <div className="modal backupPasswordModal" role="dialog" aria-modal="true" aria-labelledby="backup-dialog-title"
      onKeyDown={e=>{if(e.key==='Escape'&&!busy){e.preventDefault();onCancel();}}}>
      <span className="eyebrow">BACKUP CRIPTOGRAFADO PORTÁTIL</span>
      <h2 id="backup-dialog-title">{isExport?'Proteger arquivo de backup':'Restaurar arquivo de backup'}</h2>
      <p className="muted">{isExport
        ?'Escolha uma senha exclusiva do arquivo, diferente da senha de acesso ao cofre. Sem ela, não será possível recuperar este backup. Os dados são cifrados neste navegador.'
        :'A restauração substitui TODOS os registros e preferências atuais. Backups v2 exigem a senha exclusiva; backups v1 exigem a senha ou o código de recuperação da instalação original.'}</p>
      {!isExport&&file&&<p className="muted smallText">Arquivo selecionado: {file.name}</p>}
      <form className="formGrid" onSubmit={e=>{e.preventDefault();if(!valid||busy)return;
        if(isExport)void onExport(password);else void onRestore(password);
      }}>
        <label className="field"><span>{isExport?'Senha exclusiva do backup':'Senha do backup ou do cofre de origem'}</span>
          <input type="password" autoComplete="new-password" spellCheck={false} value={password}
            minLength={isExport?12:1} maxLength={256} required autoFocus disabled={busy}
            onChange={e=>setPassword(e.target.value)} placeholder={isExport?'12 caracteres ou mais':'Informe a senha do arquivo'}/>
        </label>
        {isExport&&<label className="field"><span>Repita a senha do backup</span>
          <input type="password" autoComplete="new-password" spellCheck={false} value={confirmation}
            minLength={12} maxLength={256} required disabled={busy}
            onChange={e=>setConfirmation(e.target.value)} placeholder="Repita a senha exclusiva"/></label>}
        {isExport&&confirmation&&password!==confirmation&&<p className="muted">As senhas não coincidem.</p>}
        <div className="modalActions"><button type="button" className="secondary" disabled={busy} onClick={onCancel}>Cancelar</button>
          <button type="submit" className="primary" disabled={busy||!valid}>{busy?'Processando…':isExport?'Criar backup':'Descriptografar e revisar'}</button></div>
      </form>
      <p className="muted smallText">O arquivo é recuperável por qualquer ferramenta compatível com o formato e a senha correta; não existe bloqueio técnico absoluto a outro aplicativo.</p>
    </div>
  </div>;
}
