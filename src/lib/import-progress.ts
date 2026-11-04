/** Progresso por operações realmente confirmadas; sem estimativa por tempo. */
export type PasswordImportPhase = 'preparing' | 'encrypting' | 'saving' | 'refreshing';
export type PasswordImportProgress = {completed:number;total:number;phase:PasswordImportPhase};
export function confirmedPercent({completed,total}:PasswordImportProgress):number{
  if(!Number.isSafeInteger(total)||total<=0||!Number.isSafeInteger(completed))return 0;
  return Math.max(0,Math.min(100,Math.floor(100*completed/total)));
}
export function progressLabel(phase:PasswordImportPhase):string{
  return {preparing:'Preparando importação',encrypting:'Criptografando no navegador',saving:'Salvando registro no cofre',refreshing:'Conferindo registros salvos'}[phase];
}
