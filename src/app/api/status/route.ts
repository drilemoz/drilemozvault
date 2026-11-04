import { randomUUID } from 'node:crypto';
import { users } from '@/lib/mongo';
import { json } from '@/lib/http';
import { classifyStatusFailure } from '@/lib/status-diagnostics';
import { readInstanceBrand } from '@/lib/instance-brand';

export const runtime = 'nodejs';
export async function GET() {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    return json({error:'SESSION_SECRET não configurado na hospedagem (mínimo de 32 caracteres).'},503);
  }
  try {
    const account = await (await users()).findOne({ _id: 'owner' }, { projection: { _id: 1, vaultName: 1, vaultDescription: 1 } });
    return json({ initialized:!!account, databaseName: process.env.MONGODB_DB, ...readInstanceBrand(account) });
  } catch (cause) {
    const reference = randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase();
    const category = classifyStatusFailure(cause, {
      uri: process.env.MONGODB_URI,
      database: process.env.MONGODB_DB,
    });
    // Diagnóstico controlado: não registrar exceptions, stack, hostnames nem ENV.
    console.warn(`[vault-status] reference=${reference} category=${category}`);
    return json({
      error: 'Operação indisponível. Verifique a configuração ou tente novamente.',
      reference,
    }, 503);
  }
}
