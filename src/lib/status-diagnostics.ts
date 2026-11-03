/**
 * Categorias internas para diagnosticar /api/status nos logs da Vercel.
 * Nunca incluir uri, hostname, usuário, senha, mensagem de exceção ou stack.
 */
export type StatusFailureKind =
  | 'MONGODB_ENV_MISSING'
  | 'MONGODB_URI_FORMAT'
  | 'MONGODB_AUTH'
  | 'MONGODB_CONNECTIVITY'
  | 'MONGODB_UNCLASSIFIED';

export function classifyStatusFailure(
  cause: unknown,
  config: { uri?: string; database?: string },
): StatusFailureKind {
  if (!config.uri?.trim() || !config.database?.trim()) return 'MONGODB_ENV_MISSING';
  if (!/^mongodb(?:\+srv)?:\/\//.test(config.uri)) return 'MONGODB_URI_FORMAT';
  if (!cause || typeof cause !== 'object') return 'MONGODB_UNCLASSIFIED';
  const failure = cause as { name?: unknown; code?: unknown; codeName?: unknown };
  if (failure.code === 18 || failure.code === 8000 || failure.codeName === 'AuthenticationFailed') {
    return 'MONGODB_AUTH';
  }
  if (failure.name === 'MongoParseError') return 'MONGODB_URI_FORMAT';
  if (typeof failure.name === 'string' && /^(?:MongoServerSelectionError|MongoNetworkError|MongoNetworkTimeoutError|MongoTimeoutError)$/.test(failure.name)) {
    // Não é possível distinguir firewall/IP não autorizado de DNS, porta ou cluster fora do ar só pelo nome.
    return 'MONGODB_CONNECTIVITY';
  }
  return 'MONGODB_UNCLASSIFIED';
}
