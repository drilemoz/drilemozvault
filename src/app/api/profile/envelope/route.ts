import { NextRequest } from 'next/server';
import { users } from '@/lib/mongo';
import { getSession } from '@/lib/auth';
import { body, json, error, noSession } from '@/lib/http';
import { isEnvelope } from '@/lib/validation';
export const runtime = 'nodejs';
export async function PUT(req: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return noSession();
    const data = await body(req);
    if (!isEnvelope(data.envelope)) return json({ error: 'Envelope inválido.' }, 400);
    // A chave de recuperação antiga deve permanecer válida quando a senha mestra muda.
    if (JSON.stringify(data.envelope.recovery) !== JSON.stringify(user.envelope.recovery)) return json({error:'A chave de recuperação não pode ser alterada nesta operação.'}, 400);
    await (await users()).updateOne({ _id: user._id }, { $set: { envelope: data.envelope } });
    return json({ ok: true });
  } catch (e) { return error(e); }
}
