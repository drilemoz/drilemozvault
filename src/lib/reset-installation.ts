import type { Db } from 'mongodb';
import type { UserRecord } from './types';

/** Exclui somente os dados do Meu Cofre na base já configurada, sem apagar coleções ou ENV.
 * A transação impede um reinício parcial se ocorrer erro em qualquer exclusão.
 * Não executar sem validar uma sessão de administrador na rota HTTP.
 */
export async function resetVaultInstallation(db: Db, expectedSessionVersion: number): Promise<void> {
  if (!Number.isSafeInteger(expectedSessionVersion) || expectedSessionVersion < 1) {
    throw new Error('Sessão de administrador inválida.');
  }
  const session = db.client.startSession();
  try {
    await session.withTransaction(async () => {
      // users/owner usa _id string (não ObjectId): manter a coleção tipada.
      const owner = await db.collection<UserRecord>('users').findOne({ _id: 'owner' },
        { projection: { _id: 1, sessionVersion: 1 }, session });
      if (!owner || owner.sessionVersion !== expectedSessionVersion) {
        throw new Error('A sessão administrativa não é mais válida.');
      }
      // Não remover outras bases, coleções ou secrets da hospedagem.
      // A conta é excluída POR ÚLTIMO dentro da mesma transação.
      await db.collection('entries').deleteMany({}, { session });
      await db.collection('vault_settings').deleteMany({}, { session });
      await db.collection('users').deleteMany({}, { session });
    }, {
      readConcern: { level: 'snapshot' },
      writeConcern: { w: 'majority' },
    });
  } finally {
    await session.endSession();
  }
}
