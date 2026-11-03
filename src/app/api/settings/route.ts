import { NextRequest } from 'next/server';
import { onlineSettings } from '@/lib/mongo';
import { getSession } from '@/lib/auth';
import { body, error, json, noSession } from '@/lib/http';
import { isSealedSettings } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** A API só recebe bytes cifrados. Preferências, nomes de projetos e chave não são visíveis ao servidor. */
export async function GET() {
  try {
    const user = await getSession();
    if (!user) return noSession();
    const doc = await (await onlineSettings()).findOne({ _id: user._id, ownerId: user._id });
    return json({ settings: doc ? {iv:doc.iv, data:doc.data, updatedAt:doc.updatedAt.toISOString()} : null });
  } catch (e) { return error(e); }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return noSession();
    const data = await body(req);
    if (!isSealedSettings(data)) return json({error:'Configurações criptografadas inválidas.'},400);
    await (await onlineSettings()).updateOne(
      { _id:user._id, ownerId:user._id },
      { $set:{iv:data.iv,data:data.data,updatedAt:new Date()}, $setOnInsert:{ownerId:user._id} },
      {upsert:true},
    );
    return json({ok:true});
  } catch (e) { return error(e); }
}
