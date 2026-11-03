import { MongoClient, Db } from 'mongodb';
import type { UserRecord, StoredRecord, StoredSettings } from './types';
let clientPromise: Promise<MongoClient> | null = null;
export async function database(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  const name = process.env.MONGODB_DB;
  if (!uri || !name) throw new Error('MongoDB não configurado.');
  if (!/^mongodb(\+srv)?:\/\//.test(uri)) throw new Error('URI do MongoDB inválida.');
  if (!clientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 5,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 8000,
      waitQueueTimeoutMS: 8000,
    });
    clientPromise = client.connect().catch((error: unknown) => { clientPromise = null; throw error; });
  }
  const client = await clientPromise;
  return client.db(name);
}
export async function users() { return (await database()).collection<UserRecord>('users'); }
export async function entries() { return (await database()).collection<StoredRecord>('entries'); }

export async function onlineSettings() { return (await database()).collection<StoredSettings>('vault_settings'); }
