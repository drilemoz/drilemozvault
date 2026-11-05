from pathlib import Path
import json,re
ROOT=Path(__file__).resolve().parent.parent
p=json.loads((ROOT/'package.json').read_text())
assert p['name']=='meu-cofre' and p['version']=='0.18.4'
assert p['dependencies']['next']=='16.4.5'
assert (ROOT/'proxy.ts').is_file()
assert (ROOT/'src/lib/crypto-client.ts').is_file()
assert (ROOT/'tools/recuperar-offline.html').is_file()
assert (ROOT/'src/app/api/auth/recover/route.ts').is_file()
assert (ROOT/'src/app/api/auth/setup/route.ts').is_file()
assert (ROOT/'src/app/api/settings/route.ts').is_file()
assert (ROOT/'src/components/OnlineSettingsPanel.tsx').is_file()
assert 'encryptOnlineSettings' in (ROOT/'src/lib/crypto-client.ts').read_text()
assert (ROOT/'.env.example').is_file()
assert 'MONGODB_URI' in (ROOT/'.env.example').read_text()
assert 'SESSION_SECRET' in (ROOT/'.env.example').read_text()
assert 'NEXT_PUBLIC_MONGODB_URI' not in ''.join(x.read_text() for x in (ROOT/'src').rglob('*.ts'))
assert len(list((ROOT/'src/app/api').rglob('route.ts')))==15
assert (ROOT/'src/lib/status-diagnostics.ts').is_file()
assert (ROOT/'tests/status-diagnostics.test.mjs').is_file()
status = (ROOT/'src/app/api/status/route.ts').read_text()
assert 'classifyStatusFailure' in status and '[vault-status]' in status
assert 'reference' in status and 'category: ' not in status
assert all('no-store' in (ROOT/'src/lib/http.ts').read_text() for _ in [1])
print('Verificação estrutural: OK. Não equivale a npm build nem teste da API real.')

# Consistência explícita da versão e das correções do CI 1.
version = p['version']
assert f'v{version}' in (ROOT / 'src/app/page.tsx').read_text(), 'Cabeçalho web fora de versão'
assert version in (ROOT / 'AGENTS.md').read_text()
assert version in (ROOT / 'README.md').read_text()
assert f'## {version}' in (ROOT / 'CHANGELOG.md').read_text()
assert version in (ROOT / 'docs/VALIDATION.md').read_text()
auth = (ROOT / 'src/lib/auth.ts').read_text()
for name in ('goodPassword', 'goodUsername', 'validVerifier'):
    assert f'function {name}(s: unknown): s is string' in auth, 'Validador sem estreitamento de tipos'
assert 'new Promise<Buffer>' in auth and 'rawScrypt(value' in auth
assert 'maxmem: 256 * 1024 * 1024' in auth
print('Versão e correções do typecheck: presentes (verificação textual, não substitui TypeScript).')

# Contrato mínimo contra regressão do workflow 3. Checagem textual não substitui TS.
page=(ROOT / 'src/app/page.tsx').read_text()
for signature in ('async function loadSettings(', 'async function saveSettings('):
    assert signature in page, f'Integração de preferências ausente: {signature}'
assert "'/api/settings'" in page
assert 'await decryptOnlineSettings(' in page and 'await encryptOnlineSettings(' in page
assert 'settingsReadFailed' in page, 'Falha de leitura deve impedir sobrescrita'
print('Contrato de integração das preferências online: presente.')

# Instalação simplificada: não deve existir API de configuração remota/token da Vercel.
page=(ROOT/'src/app/page.tsx').read_text()
setup_route=(ROOT/'src/app/api/auth/setup/route.ts').read_text()
status=(ROOT/'src/app/api/status/route.ts').read_text()
assert not (ROOT/'src/app/api/bootstrap/route.ts').exists()
assert not (ROOT/'src/lib/setup-access.ts').exists()
assert "mode==='bootstrap'" not in page and 'Token temporário da Vercel' not in page
assert "mode==='setup'" in page and 'Instalar e criar conta' in page
assert 'configuredDatabase' in page and 'databaseName' in status
assert 'prepareVaultSchema(await database())' in setup_route
assert "coll.insertOne(user)" in setup_route
assert "{ _id: 'owner' }" in setup_route
assert 'SESSION_SECRET.length < 32' in setup_route
assert 'generateRecoveryCode()' in page
assert "setMode('recovery-display')" in page
assert "createVault(loginPassword,code)" in page
assert "unlockVault(data.envelope,loginPassword)" in page
assert 'rewrapVaultWithRecovery' in page
assert 'MONGODB_URI' in (ROOT/'.env.example').read_text()
assert 'SESSION_SECRET' in (ROOT/'.env.example').read_text()
assert (ROOT/'tests/installation.test.mjs').exists()
print('Instalação direta preservada: contrato textual aprovado (não substitui integração).')
# Contrato de importação inteligente e compatibilidade v1.
assert (ROOT/'src/lib/env-import.ts').is_file()
assert (ROOT/'src/components/EnvImportDialog.tsx').is_file()
assert (ROOT/'tests/env-import.test.mjs').is_file()
new_page=(ROOT/'src/app/page.tsx').read_text()
assert 'Importar ENV' in new_page and 'importEnvEntries' in new_page
assert 'Abrir configurações' in new_page and 'COFRE PESSOAL' not in new_page
assert 'service?: string' in (ROOT/'src/lib/types.ts').read_text()
assert 'project?: string' in (ROOT/'src/lib/types.ts').read_text()
assert 'decryptItem' in (ROOT/'src/lib/crypto-client.ts').read_text()
print('Interface e parser ENV preservados na 0.7.0: estrutura presente.')

# 0.7.0: opções da apresentação e painel rápido, sem alterar banco ou backup.
assert (ROOT/'src/lib/record-view.ts').is_file()
assert (ROOT/'tests/record-view.test.mjs').is_file()
page=(ROOT/'src/app/page.tsx').read_text()
css=(ROOT/'src/app/globals.css').read_text()
settings=(ROOT/'src/components/OnlineSettingsPanel.tsx').read_text()
crypto=(ROOT/'src/lib/crypto-client.ts').read_text()
assert 'effectiveView' in page and 'expandedServices' in page and 'compactRecordRow' in page
assert 'quickRecordModal' in page and 'selectedRecord.secret' in page
assert all(value in settings for value in ("'compact'", "'cards'", "'table'"))
assert "view: 'compact'" in crypto and 'viewSelection' in crypto
assert '.compactRecordRow' in css and '.quickSecretBox' in css
assert len(list((ROOT/'src/app/api').rglob('route.ts')))==15, 'Rotas API alteradas indevidamente'
print('0.7.0: modos de visualização, grupos e detalhes rápidos presentes (checagem estática).')
# 0.8.0 — categorias, favoritos e seleção múltipla continuam dentro do registro cifrado.
assert 'favorite?: boolean' in (ROOT/'src/lib/types.ts').read_text()
assert "'config'" in (ROOT/'src/lib/types.ts').read_text()
assert 'recordWithProject' in (ROOT/'src/lib/record-view.ts').read_text()
assert 'filterRecords' in (ROOT/'src/lib/record-view.ts').read_text()
assert 'bulkDelete' in page and 'bulkMove' in page and 'toggleFavorite' in page
assert 'Filtrar por projeto' in page and 'Selecionar filtrados' in page
assert (ROOT/'tests/record-view.test.mjs').is_file()
print('0.8.0: filtros, favoritos e lote presentes (checagem estática).')

# 0.9.0: grupo ENV criptografado sem nova coleção ou endpoints.
assert (ROOT/'src/lib/env-bundles.ts').is_file()
assert (ROOT/'tests/env-bundles.test.mjs').is_file()
page=(ROOT/'src/app/page.tsx').read_text()
dialog=(ROOT/'src/components/EnvImportDialog.tsx').read_text()
assert all(k in page for k in ('planEnvImport','decodeEnvBundle','quickEnvEntry','saveGroupEdit'))
assert all(k in dialog for k in ('Um registro por serviço','Permitir selecionar duplicatas','onImport(selected.map'))
assert 'findEnvDuplicate' in (ROOT/'src/lib/env-bundles.ts').read_text()
assert len(list((ROOT/'src/app/api').rglob('route.ts')))==15
print('0.9.0: modos de importação, revisão de duplicatas e painel de grupos preservados (checagem textual).')

# 0.10.0: identidade reutilizável por instalação.
assert (ROOT/'src/lib/instance-brand.ts').is_file()
assert (ROOT/'src/components/InstanceIdentityPanel.tsx').is_file()
assert (ROOT/'src/app/api/instance/route.ts').is_file()
assert 'vaultName' in (ROOT/'src/app/api/auth/setup/route.ts').read_text()
assert 'publicInstanceBrand' in (ROOT/'src/app/api/status/route.ts').read_text()
assert 'getSession()' in (ROOT/'src/app/api/instance/route.ts').read_text()
assert 'Meu Cofre' in (ROOT/'src/app/layout.tsx').read_text()
assert 'drilemoz-vault-backup' in (ROOT/'src/lib/portable-backup.ts').read_text(), 'Formato legado deve continuar compatível'
print('0.10.0: marca pública personalizável e backup legado preservados.')

# 0.11.0: identidade visual opcional, tema claro e API de imagens protegida por formato.
assert (ROOT/'src/lib/brand-image-server.ts').is_file()
assert (ROOT/'src/app/api/brand/[asset]/route.ts').is_file()
assert (ROOT/'tests/brand-appearance.test.mjs').is_file()
assert 'data-theme="light"' in (ROOT/'src/app/layout.tsx').read_text()
assert "theme: 'light'" in (ROOT/'src/lib/crypto-client.ts').read_text()
assert "mode==='open' ? settings.theme : 'light'" in (ROOT/'src/app/page.tsx').read_text()
assert "getSession()" in (ROOT/'src/app/api/instance/route.ts').read_text()
assert "validateBrandImages(values)" in (ROOT/'src/app/api/instance/route.ts').read_text()
assert 'drilemoz-vault-backup' in (ROOT/'src/lib/portable-backup.ts').read_text()
print('0.11.0: identidade visual pública, escrita autenticada, tema inicial claro e backup preservado.')

# 0.12.0: os filtros só aparecem quando solicitados; sem chips horizontais.
assert 'searchExpanded' in page and 'filtersExpanded' in page
assert 'aria-controls="vault-search-field"' in page
assert 'aria-controls="vault-filter-panel"' in page
assert 'activeFiltersCount' in page and 'clearFacets' in page
assert 'className="filters"' not in page
assert '.compactFiltersPanel' in css and '.searchIconButton' in css
assert (ROOT/'docs/REINICIAR_INSTALACAO.md').is_file()
assert (ROOT/'tests/reset-installation.test.mjs').is_file()
print('0.13.0: pesquisa compacta preservada e reinício administrativo documentado.')

# Reinício não pode depender de arquivo ENV de teste, URL ou token Vercel.
reset=(ROOT/'src/app/api/installation/reset/route.ts').read_text()
logic=(ROOT/'src/lib/reset-installation.ts').read_text()
assert 'getSession()' in reset and 'await body(req)' in reset
assert 'confirmReset !== true' in reset and 'clearSession(response)' in reset
assert 'withTransaction' in logic and 'session.endSession()' in logic
assert "db.collection<UserRecord>('users').findOne({ _id: 'owner' }" in logic, 'Regressão: coleção users deve declarar _id string no MongoDB 7'
assert all(f"db.collection('{name}').deleteMany" in logic for name in ('entries','vault_settings','users'))
assert 'resetDialogOpen' in page and 'Sim, apagar e reiniciar' in page and 'Cancelar' in page
assert (ROOT/'docs/REINICIAR_INSTALACAO.md').is_file()
assert not (ROOT/'.env.teste.example').exists()
print('0.13.0: fluxo destrutivo exige confirmação e transação e preserva infraestrutura.')

# 0.14.0: assistente só em memória e novos metadados dentro do registro cifrado.
assert (ROOT/'src/components/ApiKeyWizard.tsx').is_file()
assert (ROOT/'src/lib/api-key-detection.ts').is_file()
assert (ROOT/'tests/api-key-detection.test.mjs').is_file()
page=(ROOT/'src/app/page.tsx').read_text()
assert 'showApiWizard' in page and 'ApiKeyWizard' in page and 'saveWizard' in page
assert 'accountName?: string' in (ROOT/'src/lib/types.ts').read_text()
assert 'account:project.trim()' in (ROOT/'src/components/ApiKeyWizard.tsx').read_text()
assert 'await encryptItem(key,record)' in page
assert len(list((ROOT/'src/app/api').rglob('route.ts')))==15
print('0.14.0: assistente local cifrado preserva registros, backup e API existentes.')

# 0.15.0: novo endpoint é estritamente opcional, autenticado e baseado em allowlist.
shared=(ROOT/'src/lib/api-verification.ts').read_text()
server=(ROOT/'src/lib/api-verification-server.ts').read_text()
route=(ROOT/'src/app/api/verify-key/route.ts').read_text()
wizard=(ROOT/'src/components/ApiKeyWizard.tsx').read_text()
assert (ROOT/'tests/api-verification.test.mjs').exists()
assert all(name in server for name in ('https://api.github.com/user','https://api.openai.com/v1/models','https://openrouter.ai/api/v1/key'))
assert "redirect:'error'" in server and "method:'GET'" in server
assert "await getSession()" in route and 'body(req,9000)' in route and 'data.consent!==true' in route
assert 'findKeyDuplicates' in wizard and 'allowDuplicate' in wizard and 'verificationMeta' in wizard
assert 'reverifySaved' in page and 'appendVerificationHistory' in page
assert 'verificationHistory?: VerificationEvent[]' in (ROOT/'src/lib/types.ts').read_text()
assert len(list((ROOT/'src/app/api').rglob('route.ts')))==15
print('0.15.0: verificação opcional, metadados cifrados, histórico e proteção contra duplicatas preservados.')

# 0.16.0: integra importação local CSV e e-mails cifrados, mantendo formato v1.
assert (ROOT/'src/lib/browser-passwords.ts').exists()
assert (ROOT/'src/lib/email-catalog.ts').exists()
assert (ROOT/'src/components/BrowserPasswordImportDialog.tsx').exists()
assert (ROOT/'src/components/EmailsPanel.tsx').exists()
assert (ROOT/'tests/browser-passwords.test.mjs').exists()
types=(ROOT/'src/lib/types.ts').read_text()
assert 'email?: string' in types and 'loginUsername?: string' in types
assert 'emails?:' in types
page=(ROOT/'src/app/page.tsx').read_text()
for name in ('importBrowserEntries','showBrowserImport','EmailsPanel','registerEmail','EmailField'):
    assert name in page
assert "version:1" in (ROOT/'src/lib/crypto-client.ts').read_text()
print('0.16.0: importador CSV e e-mails cifrados integrados, backup v1 preservado.')

# 0.17.0: backup v2 portátil e restauração atômica autenticada.
assert (ROOT/'src/lib/portable-backup.ts').is_file()
assert (ROOT/'src/lib/restore-backup.ts').is_file()
assert (ROOT/'src/app/api/backup/restore/route.ts').is_file()
assert (ROOT/'src/components/BackupDialog.tsx').is_file()
assert (ROOT/'tests/portable-backup.test.mjs').is_file()
assert (ROOT/'tests/backup-restore.test.mjs').is_file()
backup=(ROOT/'src/lib/portable-backup.ts').read_text()
restore=(ROOT/'src/lib/restore-backup.ts').read_text()
route=(ROOT/'src/app/api/backup/restore/route.ts').read_text()
page=(ROOT/'src/app/page.tsx').read_text()
assert all(x in backup for x in ('meu-cofre-portable-backup','AES-256-GCM','PBKDF2','readBackupFile','drilemoz-vault-backup'))
assert all(x in restore for x in ('withTransaction','ownerSessionVersion','deleteMany','insertMany','vault_settings','validateRestoreInput'))
assert all(x in route for x in ('getSession()','body(req,12_000_000)','validateRestoreInput','replaceVaultFromBackup'))
assert all(x in page for x in ('encryptPortableBackup','readBackupFile','BackupDialog','confirmReplace:true'))
assert 'meu-cofre-portable-backup' in (ROOT/'tools/recuperar-offline.html').read_text()
print('0.17.0: formatos v1/v2, validação de senha, recriptografia e transação autenticada presentes.')

# 0.18.1: menu de senhas separado, recuperação e correção efetiva do erro Turbopack.
crypto_client=(ROOT/'src/lib/crypto-client.ts').read_text()
assert crypto_client.startswith("'use client';\n"), 'Diretiva use client precisa ser primeira expressão (workflow 24)'
page=(ROOT/'src/app/page.tsx').read_text()
assert "section==='passwords'" in page and "section==='security'" in page
assert all((ROOT/file).is_file() for file in ('src/lib/password-audit.ts','src/lib/security-records.ts',
  'src/components/PasswordPanel.tsx','src/components/SecurityPanel.tsx',
  'tests/security-recovery.test.mjs','tests/password-audit.test.mjs'))
assert 'recoveryCodes?' in (ROOT/'src/lib/types.ts').read_text()
assert 'securityQuestion?' in (ROOT/'src/lib/types.ts').read_text()
assert 'recoveryCodes' in (ROOT/'tools/recuperar-offline.html').read_text()
print('0.18.2: senhas, segurança, recuperação e interface responsiva preservados.')

# 0.18.2: progresso confirmado de importação, busca por lupa e sessão compartilhada por cookie.
assert (ROOT/'src/lib/import-progress.ts').exists()
assert (ROOT/'tests/import-progress.test.mjs').exists()
assert all(needle in page for needle in ('onProgress({completed:saved,total','async function reuseSession(', 'function RevealField(', 'meu-cofre-auth'))
assert all(needle in (ROOT/'src/components/PasswordPanel.tsx').read_text() for needle in ('searchOpen','aria-expanded={searchOpen}', 'passwordSearchControls'))
assert all(needle in (ROOT/'src/components/BrowserPasswordImportDialog.tsx').read_text() for needle in ('importProgressScreen','confirmedPercent(progress)','dialogRef.current?.scrollTo'))
print('0.18.2: progresso real, busca recolhível e revalidação entre abas presentes.')

assert 'reuseGroup' in (ROOT/'src/components/PasswordPanel.tsx').read_text()
assert 'summarizeReusedPasswords' in (ROOT/'src/lib/password-audit.ts').read_text()
print('0.18.3: revisão compacta de senhas reutilizadas presente.')
