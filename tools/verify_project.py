from pathlib import Path
import json,re
ROOT=Path(__file__).resolve().parent.parent
p=json.loads((ROOT/'package.json').read_text())
assert p['name']=='drilemoz-vault' and p['version']=='0.6.0'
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
assert len(list((ROOT/'src/app/api').rglob('route.ts')))==10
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
print('Interface compacta e parser ENV 0.6.0: estrutura presente.')
