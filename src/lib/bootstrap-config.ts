/** Validation and payloads for a one-time, Vercel-authorized bootstrap.
 * Never persist a MongoDB URI in MongoDB, project files, browser storage or logs.
 */
export type BootstrapVariable = {
  key: 'MONGODB_URI' | 'MONGODB_DB' | 'SESSION_SECRET' | 'VAULT_SETUP_TOKEN';
  value: string;
  type: 'sensitive' | 'encrypted';
  target: ['production'];
};

export function validateAtlasInput(uri: unknown, database: unknown): boolean {
  if (typeof uri !== 'string' || uri.length > 4096 || uri.length < 24 ||
      (typeof database !== 'string' || !/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(database) || ['admin', 'config', 'local', 'test'].includes(database.toLowerCase()))) return false;
  try {
    const url = new URL(uri);
    // Atlas SRV only; reject arbitrary network targets, HTTP, localhost, TLS downgrades,
    // fragments, IPs and custom ports (including SSRF against private destinations).
    if (url.protocol !== 'mongodb+srv:' || !url.hostname.endsWith('.mongodb.net') ||
        url.hostname === '.mongodb.net' || !url.username || !url.password ||
        url.port || url.hash || url.pathname !== '/' && url.pathname !== '') return false;
    for (const [key, value] of url.searchParams) {
      const option = key.toLowerCase();
      if ((option === 'tls' || option === 'ssl') && value.toLowerCase() === 'false') return false;
      if (option === 'tlsinsecure' || option === 'tlsallowinvalidcertificates' ||
          option === 'tlsallowinvalidhostnames') return false;
    }
    return true;
  } catch { return false; }
}

export function makeProductionEnv(params: {
  uri: string;
  database: string;
  setupToken: string;
  sessionSecret?: string;
}): BootstrapVariable[] {
  const values: BootstrapVariable[] = [
    { key: 'MONGODB_URI', value: params.uri, type: 'sensitive', target: ['production'] },
    { key: 'MONGODB_DB', value: params.database, type: 'encrypted', target: ['production'] },
  ];
  if (params.sessionSecret) {
    values.push({ key: 'SESSION_SECRET', value: params.sessionSecret, type: 'sensitive', target: ['production'] });
  }
  values.push({ key: 'VAULT_SETUP_TOKEN', value: params.setupToken, type: 'sensitive', target: ['production'] });
  return values;
}

export function bootstrapMetadata() {
  const projectId = process.env.VERCEL_PROJECT_ID;
  return {
    available: process.env.VERCEL === '1' &&
      (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === 'production') &&
      typeof projectId === 'string' && /^prj_[\w-]{8,128}$/.test(projectId),
  };
}
