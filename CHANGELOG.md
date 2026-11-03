# Histórico

## 0.1.1 — 03/11/2026

- Corrigidos os sete erros TS2345/TS2322/TS2554 do workflow 1 em autenticação e scrypt.
- As verificações de tipos agora estreitam `unknown` para `string` após validação efetiva.
- `passwordDigest` conserva os parâmetros scrypt existentes sem usar o overload incompatível de `promisify`.
- Sem alteração de estrutura do MongoDB, formato dos envelopes cifrados, backup, tokens ou Secrets.
- Validação completa `npm run typecheck`, `npm test`, `npm audit` e `npm run build` pendente do CI.

## 0.1.0 — 03/11/2026

- Interface responsiva, dashboard, filtros, categorias e gestão de registros cifrados.
- Configuração inicial de conta única sem e-mail/SMS, login com scrypt e bloqueio básico de tentativas.
- Criptografia no navegador com PBKDF2-HMAC-SHA256 e AES-256-GCM; recuperação por código offline via HKDF.
- Banco MongoDB Atlas, APIs Next.js, cookies HTTP-only e políticas de segurança de browser.
- Exportação/restauração de backup criptografado na mesma conta e recuperador HTML independente.
- Testes unitários de criptografia, verificação estrutural e workflow CI.
- Build Next.js e testes de deploy pendentes; uso limitado a credenciais fictícias.
