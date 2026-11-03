import { NextRequest } from 'next/server';
import { entries } from '@/lib/mongo';
import { getSession } from '@/lib/auth';
import { body, json, error, noSession } from '@/lib/http';
import { isSealed } from '@/lib/validation';
export const runtime = 'nodejs';
export async function GET() {
  try {
    const user = await getSession(); if (!user) return noSession();
    const values = await (await entries()).find({ ownerId: user._id }).sort({updatedAt:-1}).limit(500).toArray();
    return json({ items: values.map((v)=>({id:v._id,iv:v.iv,data:v.data,updatedAt:v.updatedAt.toISOString()})) });
  } catch(e) { return error(e); }
}
export async function POST(req: NextRequest) {
  try {
    const user = await getSession(); if (!user) return noSession();
    const data = await body(req);
    if (!isSealed(data)) return json({ error: 'Registro cifrado inválido.' }, 400);
    const coll = await entries();
    if (await coll.countDocuments({ ownerId: user._id }, { limit: 501 }) >= 500) return json({ error: 'Limite de 500 registros do protótipo atingido.' }, 400);
    try { await coll.insertOne({ _id: data.id, ownerId: user._id, iv: data.iv, data: data.data, createdAt:new Date(), updatedAt:new Date() }); }
    catch(e) { if (typeof e === 'object' && e !== null && 'code' in e && e.code === 11000) return json({error:'Registro já existe.'},409); throw e; }
    return json({ id: data.id }, 201);
  } catch(e) { return error(e); }
}
