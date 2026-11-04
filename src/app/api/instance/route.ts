import { NextRequest } from 'next/server';
import { getSession } from '@/lib/auth';
import { users } from '@/lib/mongo';
import { body, json, error, noSession } from '@/lib/http';
import { readInstanceBrand, validateInstanceBrand } from '@/lib/instance-brand';
import { validateBrandImages } from '@/lib/brand-image-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Imagens públicas de marca, mas edição restrita ao dono autenticado. */
export async function GET() {
  try {
    const user=await getSession();
    if (!user) return noSession();
    const account=await (await users()).findOne({_id:user._id}, {projection:{vaultName:1,vaultDescription:1,accentColor:1,logoImage:1,iconImage:1}});
    if (!account) return noSession();
    return json(readInstanceBrand(account));
  } catch(e) {return error(e);}
}

export async function PUT(req: NextRequest) {
  try {
    const user=await getSession();
    if (!user) return noSession();
    const values=validateInstanceBrand(await body(req,192_000));
    validateBrandImages(values);
    const set:Record<string,string>={vaultName:values.vaultName,vaultDescription:values.vaultDescription,accentColor:values.accentColor};
    const unset:Record<string,1>={};
    for(const field of ['logoImage','iconImage'] as const){
      if(typeof values[field]==='string')set[field]=values[field];
      if(values[field]===null)unset[field]=1;
    }
    const change=Object.keys(unset).length?{$set:set,$unset:unset}:{$set:set};
    const result=await (await users()).updateOne({_id:user._id},change);
    if(result.matchedCount!==1)return noSession();
    return json({ok:true});
  } catch(e) {
    if(e instanceof Error && /^(Imagem inválida|Imagem maior|PNG inválido|WebP inválido|Formato WebP inválido|Dimensões de imagem inválidas|Escolha uma cor|Informe nome)/.test(e.message)){
      return json({error:e.message},400);
    }
    return error(e);
  }
}
