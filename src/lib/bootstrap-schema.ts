import type { Db, MongoClient } from 'mongodb';

/** Only collections owned by Drilemoz Vault may be prepared by the wizard. */
export const VAULT_COLLECTIONS = ['users', 'entries', 'vault_settings'] as const;
export type VaultCollection = (typeof VAULT_COLLECTIONS)[number];

/** Reserved databases must never be provisioned by this application. */
export function permittedDatabase(name: unknown): name is string {
  return typeof name === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(name) &&
    !['admin', 'config', 'local', 'test'].includes(name.toLowerCase());
}

export async function authorizedDatabases(client: MongoClient): Promise<{databases: string[]; listingAvailable: boolean}> {
  try {
    // Do not enumerate databases to which this user has no privileges.
    const response = await client.db('admin').command({ listDatabases: 1, nameOnly: true, authorizedDatabases: true });
    const raw: unknown = response.databases;
    const databases = Array.isArray(raw) ? raw
      .map((entry: unknown) => entry && typeof entry === 'object' && 'name' in entry ? (entry as {name: unknown}).name : null)
      .filter(permittedDatabase)
      .slice(0, 40) : [];
    return { databases, listingAvailable: true };
  } catch {
    // readWrite on a single db may not allow catalog listing: manual entry still works.
    return { databases: [], listingAvailable: false };
  }
}

export type VaultSchemaInspection = {
  safe: boolean;
  existing: VaultCollection[];
  reason?: 'occupied';
};

export async function inspectVaultSchema(db: Db): Promise<VaultSchemaInspection> {
  const collectionList = await db.listCollections({}, { nameOnly: true }).toArray();
  const present = new Set(collectionList.map(v => v.name));
  const existing = VAULT_COLLECTIONS.filter(n => present.has(n));
  for (const name of existing) {
    // Refuse an already provisioned/used collection, even if the _id differs from 'owner'.
    const occupied = await db.collection(name).findOne({}, { projection: { _id: 1 } });
    if (occupied) return { safe: false, existing, reason: 'occupied' };
  }
  return { safe: true, existing };
}

/** Idempotent, non-destructive schema preparation. Never drops data or collections. */
export async function prepareVaultSchema(db: Db): Promise<{collections: VaultCollection[]}> {
  const inspection = await inspectVaultSchema(db);
  if (!inspection.safe) throw new Error('Banco com dados existentes em coleções do cofre.');
  for (const name of VAULT_COLLECTIONS) {
    if (inspection.existing.includes(name)) continue;
    try { await db.createCollection(name); }
    catch (cause) {
      if (!cause || typeof cause !== 'object' || !('code' in cause) || cause.code !== 48) throw cause;
    }
  }
  // Indexes improve common owner-scoped queries; _id stays unique automatically.
  await db.collection('entries').createIndex({ ownerId: 1, updatedAt: -1 }, { name: 'owner_updated' });
  await db.collection('vault_settings').createIndex({ ownerId: 1 }, { name: 'owner_unique', unique: true });
  const check = await inspectVaultSchema(db);
  if (!check.safe || !VAULT_COLLECTIONS.every(n => check.existing.includes(n))) {
    throw new Error('Preparação das coleções incompleta.');
  }
  return { collections: [...VAULT_COLLECTIONS] };
}
