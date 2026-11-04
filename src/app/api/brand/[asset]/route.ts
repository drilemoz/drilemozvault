import { NextRequest, NextResponse } from 'next/server';
import { users } from '@/lib/mongo';
import { decodeBrandImage } from '@/lib/brand-image-server';

export const runtime='nodejs';
export const dynamic='force-dynamic';
/** Arquivos públicos, nunca SVG/HTML. Impede cache de imagens removidas. */
export async function GET(req:NextRequest,context:{params:Promise<{asset:string}>}){
  const {asset}=await context.params;
  if(asset!=='logo' && asset!=='icon')return new Response(null,{status:404});
  try{
    const key=asset==='logo'?'logoImage':'iconImage';
    const account=await (await users()).findOne({_id:'owner'},{projection:{[key]:1}});
    const encoded=account?.[key];
    if(typeof encoded!=='string'){
      if(asset==='icon')return NextResponse.redirect(new URL('/icon.svg',req.url),307);
      return new Response(null,{status:404});
    }
    const {mime,bytes}=decodeBrandImage(encoded,asset);
    return new Response(new Uint8Array(bytes),{headers:{'Content-Type':mime,'Content-Length':String(bytes.length),
      'Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'none'; sandbox"}});
  }catch{return new Response(null,{status:404,headers:{'Cache-Control':'no-store'}});}
}
