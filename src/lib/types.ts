export type WrappedKey = { salt: string; iv: string; data: string };
export type VaultEnvelope = {
  version: 1;
  password: WrappedKey;
  recovery: WrappedKey;
};
export type VaultItem = {
  id: string;
  title: string;
  category: 'api' | 'login' | 'token' | 'note';
  account: string;
  secret: string;
  url: string;
  notes: string;
  updatedAt: string;
};
export type SealedRecord = { id: string; iv: string; data: string; updatedAt?: string };
export type UserRecord = {
  _id: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  recoveryVerifierHash: string;
  envelope: VaultEnvelope;
  failedAttempts: number;
  lockUntil: Date | null;
  sessionVersion: number;
  createdAt: Date;
};
export type StoredRecord = {
  _id: string;
  ownerId: string;
  iv: string;
  data: string;
  createdAt: Date;
  updatedAt: Date;
};
