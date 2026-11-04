/**
 * Parser local para importar apenas configurações de Atlas do .env durante o bootstrap.
 * Nenhuma credencial é registrada em logs, armazenamento local ou enviada por esta função.
 */
export type AtlasEnvImport = { mongoUri: string; database?: string };
const MAX_ENV_BYTES = 128 * 1024;

export function parseAtlasEnv(content: string): AtlasEnvImport {
  if (new TextEncoder().encode(content).byteLength > MAX_ENV_BYTES) {
    throw new Error('O arquivo ENV deve ter até 128 KiB.');
  }
  const lines = content.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines.length > 400) throw new Error('O arquivo ENV tem linhas demais.');
  const found = new Map<string, string>();
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const match = /^(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=\s*(.*)$/i.exec(line);
    if (!match) continue;
    const name = match[1].toUpperCase();
    if (name !== 'MONGODB_URI' && name !== 'MONGODB_DB') continue;
    if (found.has(name)) throw new Error(`O arquivo possui ${name} duplicada.`);
    let value = match[2].trim();
    if (value.startsWith('"') || value.startsWith("'")) {
      const quote = value[0];
      if (value.length < 2 || !value.endsWith(quote)) {
        throw new Error(`O campo ${name} tem aspas incompletas.`);
      }
      value = value.slice(1, -1);
    }
    if (value.length > 20_000 || /[\0\r\n]/.test(value)) {
      throw new Error(`O campo ${name} tem formato inválido.`);
    }
    found.set(name, value);
  }
  const mongoUri = found.get('MONGODB_URI');
  if (!mongoUri) throw new Error('Não encontrei MONGODB_URI no arquivo ENV.');
  if (!/^mongodb\+srv:\/\/[^\s]+$/.test(mongoUri)) {
    throw new Error('MONGODB_URI não tem o formato MongoDB Atlas SRV esperado.');
  }
  const database = found.get('MONGODB_DB');
  if (database !== undefined && (!/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(database) ||
    ['admin', 'config', 'local', 'test'].includes(database.toLowerCase()))) {
    throw new Error('MONGODB_DB não tem um nome de banco permitido.');
  }
  return { mongoUri, ...(database !== undefined ? {database} : {}) };
}
