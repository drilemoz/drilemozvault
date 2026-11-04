import { NextRequest } from 'next/server';
import { clearSession, getSession } from '@/lib/auth';
import { database } from '@/lib/mongo';
import { body, error, json, noSession } from '@/lib/http';
import { resetVaultInstallation } from '@/lib/reset-installation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Só o administrador autenticado pode confirmar o reinício pelo próprio site. */
export async function POST(req: NextRequest) {
  try {
    const user = await getSession();
    if (!user) return noSession();
    const data = await body(req); // Valida Origin, Content-Type e tamanho contra CSRF.
    if (data.confirmReset !== true || Object.keys(data).length !== 1) {
      return json({ error: 'Confirmação explícita obrigatória.' }, 400);
    }
    await resetVaultInstallation(await database(), user.sessionVersion);
    const response = json({ ok: true, initialized: false });
    clearSession(response);
    return response;
  } catch (cause) {
    return error(cause);
  }
}
