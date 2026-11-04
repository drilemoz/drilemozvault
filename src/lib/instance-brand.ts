/** Identidade não secreta desta instalação; não modifica chaves nem formato do backup. */
export const DEFAULT_VAULT_NAME = 'Meu Cofre';
export const DEFAULT_VAULT_DESCRIPTION = 'Suas credenciais organizadas';
export type InstanceBrand = { vaultName: string; vaultDescription: string };

function validText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max &&
    !/[\x00-\x1f\x7f<>]/.test(value);
}

export function validateInstanceBrand(value: unknown): InstanceBrand {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Identidade do cofre inválida.');
  const candidate = value as Partial<InstanceBrand>;
  if (!validText(candidate.vaultName, 48) || !validText(candidate.vaultDescription, 100)) {
    throw new Error('Informe nome (até 48 caracteres) e descrição (até 100), sem caracteres de controle.');
  }
  return {vaultName:candidate.vaultName.trim(), vaultDescription:candidate.vaultDescription.trim()};
}

export function readInstanceBrand(source: {vaultName?: string; vaultDescription?: string} | null | undefined): InstanceBrand {
  try {return validateInstanceBrand({
    vaultName: source?.vaultName || DEFAULT_VAULT_NAME,
    vaultDescription:source?.vaultDescription || DEFAULT_VAULT_DESCRIPTION,
  });} catch {return {vaultName:DEFAULT_VAULT_NAME,vaultDescription:DEFAULT_VAULT_DESCRIPTION};}
}
