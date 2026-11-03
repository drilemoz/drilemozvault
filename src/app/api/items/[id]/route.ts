import { NextRequest } from 'next/server';
import { entries } from '@/lib/mongo';
import { getSession } from '@/lib/auth';
import { body, json, error, noSession } from '@/lib/http';
import { isSealed } from '@/lib/validation';
export const runtime = 'nodejs';
type Params = { params: Promise<{id:string}> };
export async function PUT(req: NextRequest, ctx: Params) {
  try {
    const user = await getSession(); if (!user) return noSession();
    const { id } = await ctx.params;
    const data = await body(req);
    if (!isSealed(data) || data.id !== id) return json({error:'Registro inválido.'},400);
    const result = await (await entries()).updateOne({_id:id,ownerId:user._id},{$set:{iv:data.iv,data:data.data,updatedAt:new Date()}});
    return result.matchedCount ? json({ok:true}) : json({error:'Registro não encontrado.'},404);
  } catch(e) { return error(e); }
}
export async function DELETE(req: NextRequest, ctx: Params) {
  try {
    const user = await getSession(); if (!user) return noSession();
    await body(req);
    const {id} = await ctx.params;
    if (!/^[0-9a-f-]{36}$/.test(id)) return json({error:'ID inválido.'},400);
    const result = await (await entries()).deleteOne({_id:id,ownerId:user._id});
    return result.deletedCount ? json({ok:true}) : json({error:'Registro não encontrado.'},404);
  } catch(e) { return error(e); }
}
