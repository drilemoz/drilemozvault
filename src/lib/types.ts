export type WrappedKey = { salt: string; iv: string; data: string };
export type VaultEnvelope = {
  version: 1;
  password: WrappedKey;
  recovery: WrappedKey;
};
import type {VerificationEvent} from './api-verification';
export type VaultItem = {
  id: string;
  title: string;
  category: 'api' | 'login' | 'token' | 'note' | 'config' | 'recovery' | 'security_question';
  account: string; // legado: conta/projeto dos registros v1
  service?: string; // fornecedor, opcional para preservar backups v1
  email?: string; // endereço associado, armazenado cifrado; não é a identidade autenticada do cofre
  recoveryCodes?: Array<{value:string;status:'available'|'used'|'revoked'}>; // códigos de uso único, cifrados com o registro
  securityQuestion?: string; // pergunta do serviço, sem substituir autenticação forte
  securityAccountEmails?: string[]; // várias contas associadas à mesma pergunta, cifradas com o registro
  loginUsername?: string; // usuário de login distinto de e-mail e apelido da conta
  accountName?: string; // apelido da conta: cifrado e distinto do campo legado account/projeto
  project?: string; // nome do projeto, diferente do serviço
  verification?: VerificationEvent; // resultado mais recente, nunca tratado como verificação permanente
  verificationHistory?: VerificationEvent[]; // últimas 10 tentativas; sem segredo nem payload bruto
  apiScopes?: string[]; // somente quando o provedor disponibilizar; acesso real pode ser mais restrito
  apiExpiresAt?: string; // opcional; não inventar data de expiração
  favorite?: boolean; // opcional e cifrado: registros antigos continuam válidos
  secret: string;
  url: string;
  notes: string;
  updatedAt: string;
};
export type SealedRecord = { id: string; iv: string; data: string; updatedAt?: string };
export type UserRecord = {
  _id: string;
  username: string;
  vaultName?: string; // identidade pública personalizável por instalação
  vaultDescription?: string;
  accentColor?: string;
  logoImage?: string;
  iconImage?: string;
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

/** Preferências do usuário cifradas no navegador. Nunca enviar em texto puro ao MongoDB. */
export type OnlineSettings = {
  version: 1;
  theme: 'dark' | 'light' | 'system';
  view: 'compact' | 'cards' | 'table';
  /** Marcador opcional: distingue cartões salvos antes do modo compacto de uma escolha explícita. */
  viewSelection?: 'explicit';
  autoLockMinutes: 1 | 5 | 10 | 15 | 30;
  projects: string[];
  emails?: import('./email-catalog').SavedEmail[]; // catálogo compartilhado cifrado (opcional em backups v1)
};
export type SealedSettings = { iv: string; data: string; updatedAt?: string };
export type StoredSettings = {
  _id: string;
  ownerId: string;
  iv: string;
  data: string;
  updatedAt: Date;
};
