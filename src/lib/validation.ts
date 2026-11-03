import type { VaultEnvelope, SealedRecord, SealedSettings } from './types';
const b64 = /^[A-Za-z0-9_-]+$/;
function base64url(v: unknown, max = 4096): v is string { return typeof v === 'string' && v.length > 10 && v.length <= max && b64.test(v); }
function wrapped(v: unknown) {
  if (!v || typeof v !== 'object') return false;
  const x = v as Record<string, unknown>;
  return base64url(x.salt, 80) && base64url(x.iv, 80) && base64url(x.data, 120);
}
export function isEnvelope(v: unknown): v is VaultEnvelope {
  if (!v || typeof v !== 'object') return false;
  const x = v as Record<string, unknown>;
  return x.version === 1 && wrapped(x.password) && wrapped(x.recovery);
}
export function isSealed(v: unknown): v is SealedRecord {
  if (!v || typeof v !== 'object') return false;
  const x = v as Record<string, unknown>;
  return typeof x.id === 'string' && /^[0-9a-f-]{36}$/.test(x.id)
    && base64url(x.iv, 80) && base64url(x.data, 25000);
}

export function isSealedSettings(v: unknown): v is SealedSettings {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const x = v as Record<string, unknown>;
  return base64url(x.iv, 80) && base64url(x.data, 25000);
}
