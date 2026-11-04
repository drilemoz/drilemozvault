from pathlib import Path
import json,re
ROOT=Path(__file__).resolve().parent.parent
p=json.loads((ROOT/'package.json').read_text())
assert p['name']=='drilemoz-vault' and p['version']=='0.4.4'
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
assert len(list((ROOT/'src/app/api').rglob('route.ts')))==11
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

# Instalação guiada obrigatoriamente sem credenciais embutidas.
bootstrap=(ROOT/'src/app/api/bootstrap/route.ts').read_text()
page=(ROOT/'src/app/page.tsx').read_text()
assert (ROOT/'src/lib/bootstrap-schema.ts').exists()
assert (ROOT/'tests/bootstrap-schema.test.mjs').exists()
assert (ROOT/'src/lib/bootstrap-config.ts').exists() and (ROOT/'tests/bootstrap.test.mjs').exists()
assert 'process.env.VERCEL_PROJECT_ID' in bootstrap
assert 'project.id === projectId' in bootstrap and 'await alreadyHasOwner()' in bootstrap
assert 'validateAtlasInput' in bootstrap and 'makeProductionEnv' in bootstrap
assert 'SESSION_SECRET' in (ROOT/'src/lib/bootstrap-config.ts').read_text()
assert 'setSetupAccess' in bootstrap and "action === 'authorize'" in bootstrap
assert 'prepareVaultSchema' in bootstrap and 'authorizedDatabases' in bootstrap
assert "mode==='bootstrap'" in page and 'Onde conseguir o token temporário' in page
assert 'VERCEL_PROJECT_ID' in (ROOT/'README.md').read_text()
print('Contrato do assistente de infraestrutura 0.4.4: presente (inspeção textual).')

# Bootstrap 0.4.1: parser restrito e controles presentes em ambas as etapas.
env_parser = (ROOT/'src/lib/bootstrap-env.ts').read_text()
assert 'parseAtlasEnv' in env_parser and 'MONGODB_URI' in env_parser and 'MONGODB_DB' in env_parser
assert 'MAX_ENV_BYTES = 128 * 1024' in env_parser
assert (ROOT/'tests/bootstrap-env.test.mjs').exists()
assert "<BootstrapSecretField label=\"Token de acesso Vercel\"" in page
assert "<BootstrapSecretField label=\"MONGODB_URI\"" in page
assert 'Importar ENV' in page and 'navigator.clipboard.readText()' in page
print('Importador ENV e ações protegidas 0.4.1: presentes (verificação textual).')

# Conta 0.4.3: um único campo de senha para cadastro e uso criptográfico.
page = (ROOT/'src/app/page.tsx').read_text()
auth = (ROOT/'src/lib/auth.ts').read_text()
crypto = (ROOT/'src/lib/crypto-client.ts').read_text()
setup = page.split("{mode==='setup'")[1].split("{mode==='recovery-display'")[0]
assert setup.count('<AccountSecretField label=') == 1, 'Somente a senha única no cadastro'
assert 'accountSecretCount' in page and 'accountSecretReveal' in page
assert setup.count('minimum={10}') == 1
assert 'setupAuthorized' in setup and 'Autorizar criação da conta' in setup
assert "loginPassword===vaultPassword" not in page
assert "createVault(loginPassword,recoveryCode)" in page
assert "unlockVault(data.envelope,loginPassword)" in page
assert 'rewrapVaultWithRecovery' in page and 'rewrapVaultWithRecovery' in crypto
assert "action:'prepare'" in page and "action:'commit'" in page
assert 'envelope: data.newEnvelope' in (ROOT/'src/app/api/auth/recover/route.ts').read_text()
assert "s.length >= 10 && s.length <= 256" in auth
assert "passphrase.length < 10 || passphrase.length > 256" in crypto
assert 'VAULT / v0.4.4' in page
print('Senha única de acesso, desbloqueio e recuperação: contratos verificados (inspeção textual).')
