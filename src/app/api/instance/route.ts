import { NextRequest } from 'next/server';
import { getSession } from '@/lib/auth';
import { users } from '@/lib/mongo';
import { body, json, error, noSession } from '@/lib/http';
import { validateInstanceBrand } from '@/lib/instance-brand';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Identidade pública do cofre, mas alteração restrita ao dono autenticado. */
export async function PUT(req: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return noSession();
    const values = validateInstanceBrand(await body(req));
    const result = await (await users()).updateOne({_id:user._id}, {$set:values});
    if (result.matchedCount !== 1) return noSession();
    return json({ok:true,...values});
  } catch(e) {return error(e);}
}
