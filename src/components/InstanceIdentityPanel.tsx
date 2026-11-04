'use client';
import {useEffect,useState} from 'react';
import type {InstanceBrand,PublicInstanceBrand} from '@/lib/instance-brand';
import {BRAND_IMAGE_MAX_BYTES,DEFAULT_ACCENT_COLOR,validateInstanceBrand} from '@/lib/instance-brand';

type Props={current:PublicInstanceBrand;onSave:(value:InstanceBrand)=>Promise<void>};
const palette=['#137461','#2157a5','#7b39a0','#ae3a4c','#ac5919','#35485d'];

/** A conversão ocorre somente no navegador: nunca envia o arquivo original. */
export async function processBrandImage(file:File,kind:'logo'|'icon'):Promise<string>{
  if(file.size>2_000_000 || !['image/png','image/jpeg','image/webp'].includes(file.type)){
    throw new Error('Selecione PNG, JPG ou WebP de até 2 MB.');
  }
  const url=URL.createObjectURL(file);
  try{
    const img=await new Promise<HTMLImageElement>((resolve,reject)=>{
      const element=new Image();element.onload=()=>resolve(element);element.onerror=()=>reject(new Error('Não foi possível ler a imagem.'));
      element.src=url;
    });
    if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth>4096||img.naturalHeight>4096){
      throw new Error('Dimensões não permitidas. Use imagem de até 4096 px.');
    }
    const sizes=kind==='icon'?[64,48,32]:[192,160,128,96,72];
    for(const size of sizes){
      const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
      const ctx=canvas.getContext('2d');if(!ctx)throw new Error('O navegador não permite preparar imagens.');
      const ratio=Math.min(size/img.naturalWidth,size/img.naturalHeight);
      const w=Math.max(1,Math.round(img.naturalWidth*ratio));
      const h=Math.max(1,Math.round(img.naturalHeight*ratio));
      ctx.clearRect(0,0,size,size);
      ctx.drawImage(img,Math.floor((size-w)/2),Math.floor((size-h)/2),w,h);
      for(const quality of (kind==='icon'?[1]:[.82,.65,.48])){
        const encoded=canvas.toDataURL(kind==='icon'?'image/png':'image/webp',quality);
        // Browsers sem suporte a WebP retornam PNG; ambos são permitidos.
        const base64=encoded.split(',')[1] ?? '';
        const size=base64.length*3/4-(base64.endsWith('==')?2:base64.endsWith('=')?1:0);
        if(/^data:image\/(?:webp|png);base64,/.test(encoded) && size<=BRAND_IMAGE_MAX_BYTES){
          return encoded;
        }
      }
    }
    throw new Error('A imagem continua grande após a compactação. Escolha outra imagem.');
  }finally{URL.revokeObjectURL(url);}
}

export default function InstanceIdentityPanel({current,onSave}:Props){
  const [form,setForm]=useState<InstanceBrand>({vaultName:current.vaultName,vaultDescription:current.vaultDescription,accentColor:current.accentColor});
  const [initial,setInitial]=useState<InstanceBrand|null>(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [imageBusy,setImageBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    void (async()=>{
      try{
        const response=await fetch('/api/instance',{cache:'no-store',credentials:'same-origin'});
        if(!response.ok)throw new Error('Não foi possível carregar a identidade visual atual.');
        const data=validateInstanceBrand(await response.json());
        if(active){setForm(data);setInitial(data);setMessage('');}
      }catch(e){if(active)setMessage(e instanceof Error?e.message:'Falha ao carregar imagens.');}
    })();
    return ()=>{active=false;};
  },[]);
  async function setImage(file:File|undefined,kind:'logoImage'|'iconImage'){
    if(!file)return;
    setImageBusy(true);setMessage('');
    try{const encoded=await processBrandImage(file,kind==='logoImage'?'logo':'icon');setForm(p=>({...p,[kind]:encoded}));}
    catch(e){setMessage(e instanceof Error?e.message:'Não foi possível processar a imagem.');}
    finally{setImageBusy(false);}
  }
  async function save(){
    if(busy||imageBusy||!initial)return;
    setBusy(true);setMessage('');
    try{
      const valid=validateInstanceBrand(form);
      await onSave(valid);
      setInitial(valid);setMessage('Identidade visual atualizada.');
    }catch(e){setMessage(e instanceof Error?e.message:'Não foi possível salvar.');}
    finally{setBusy(false);}
  }
  const dirty=Boolean(initial && JSON.stringify(form)!==JSON.stringify(initial));
  return <section className="settingsCard settingWide instanceIdentity">
    <span className="eyebrow">IDENTIDADE DA INSTALAÇÃO</span>
    <h3>Nome e aparência</h3>
    <p className="muted">Personalize nome, descrição, cor, logotipo e ícone do navegador. As imagens são públicas; não envie capturas contendo senhas ou chaves.</p>
    <div className="identityFields">
      <label className="field"><span>Nome do cofre</span><input value={form.vaultName} maxLength={48} onChange={e=>setForm({...form,vaultName:e.target.value})} placeholder="Meu Cofre"/><small className="muted">{form.vaultName.length}/48 caracteres</small></label>
      <label className="field"><span>Descrição curta</span><input value={form.vaultDescription} maxLength={100} onChange={e=>setForm({...form,vaultDescription:e.target.value})} placeholder="Suas credenciais organizadas"/><small className="muted">{form.vaultDescription.length}/100 caracteres</small></label>
    </div>
    <div className="identityColorGroup">
      <label className="field brandColorField"><span>Cor principal</span><span className="brandColorPicker"><input type="color" value={form.accentColor||DEFAULT_ACCENT_COLOR} aria-label="Selecionar cor principal" onChange={e=>setForm({...form,accentColor:e.target.value})}/><code>{form.accentColor}</code></span></label>
      <div className="brandPalette" aria-label="Cores sugeridas">{palette.map(color=><button key={color} type="button" className={form.accentColor===color?'chosen':''} style={{background:color}} title={color} aria-label={`Usar cor ${color}`} aria-pressed={form.accentColor===color} onClick={()=>setForm({...form,accentColor:color})}/>)}</div>
    </div>
    <div className="identityImageGrid">
      {([['logoImage','Logotipo','Cabeçalho e login'],['iconImage','Ícone','Aba do navegador']] as const).map(([field,title,help])=><div className="identityImageCard" key={field}>
        <div className="identityImagePreview">{form[field]?<img src={form[field]??undefined} alt={`Prévia de ${title.toLowerCase()}`}/>:<span aria-hidden="true">⬡</span>}</div>
        <div className="identityImageControls"><strong>{title}</strong><small className="muted">{help} · PNG, JPG ou WebP</small>
          <label className="identityUpload">Escolher imagem<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy||imageBusy||!initial} onChange={e=>{void setImage(e.target.files?.[0],field);e.target.value='';}}/></label>
          {form[field]&&<button className="linkButton" type="button" disabled={busy||imageBusy} onClick={()=>setForm({...form,[field]:null})}>Remover imagem</button>}
        </div>
      </div>) }
    </div>
    <p className="muted smallText">As imagens são reduzidas automaticamente e limitadas a 64 KB cada. O ícone pode demorar a mudar em abas antigas devido ao cache do navegador.</p>
    <div className="settingsFooter"><p className="muted">As mudanças aparecem no login e cabeçalho sem redeploy.</p><button className="primary" type="button" disabled={!initial||busy||imageBusy||!dirty} onClick={()=>void save()}>{busy?'Salvando…':imageBusy?'Preparando imagem…':'Salvar aparência'}</button></div>
    {message&&<p role="status" className="muted">{message}</p>}
  </section>;
}
