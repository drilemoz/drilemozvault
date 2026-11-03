import { users } from '@/lib/mongo';
import { json, error } from '@/lib/http';
export const runtime = 'nodejs';
export async function GET() {
  try {
    const initialized = !!(await (await users()).findOne({ _id: 'owner' }, { projection: { _id: 1 } }));
    return json({ initialized });
  } catch (e) { return error(e); }
}
