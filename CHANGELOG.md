## 0.2.2 — diagnóstico seguro de inicialização (03/11/2026)

- `/api/status` agora emite referência aleatória e registra apenas categoria sanitizada em logs Vercel, sem URI, mensagens, stack ou credenciais.
- A tela de indisponibilidade exibe orientações de configuração, rede e logs, sem afirmar uma causa que a captura não comprova.
- Incluídos testes de classificação de erro, privacidade e ausência de exposição da categoria na resposta pública.
- Preservados login, código de recuperação, coleções, criptografia, backups, formatos e Secrets.
- Diagnóstico real da Vercel/Atlas permanece pendente de acesso aos logs de produção; build e typecheck precisam de execução no CI.

## 0.2.1 — correção da integração online (03/11/2026)

- Corrigidos os dois erros TS2552 do workflow 3 em `src/app/page.tsx`: definições ausentes de `loadSettings` e `saveSettings`.
- Carregamento faz GET `/api/settings` e descriptografa preferências com a chave local; ausência de configurações usa padrão sem escrita.
- Salvamento cifra no navegador, faz PUT `/api/settings` e só atualiza o estado após resposta de sucesso.
- Bloqueia sobrescrita de preferências se a carga falhar, até um novo desbloqueio.
- Preservados `users`, `entries`, `vault_settings`, esquema de backups, autenticação e variáveis da Vercel.
- Testes completos de TypeScript e build ainda dependem do CI.

## 0.2.0 — configurações online criptografadas (03/11/2026)

- O Drilemoz Vault passa da fase de demonstração para desenvolvimento contínuo. Não significa aprovação para dados reais.
- Implementada a coleção `vault_settings` (um documento por dono) contendo somente configuração cifrada no navegador por AES-GCM.
- Novo painel de administração com tema Claro/Preto/Sistema, cartões ou tabela, bloqueio por inatividade e nomes de projetos.
- Preferências protegidas no servidor por sessão autorizada, escrita JSON de mesma origem e validação conservadora do envelope cifrado.
- `MONGODB_URI`, `MONGODB_DB`, `SESSION_SECRET` e `VAULT_SETUP_TOKEN` continuam obrigatoriamente nas variáveis da Vercel.
- Exportação inclui as preferências cifradas no JSON de backup; importação pergunta antes de substituí-las.
- Novos testes de criptografia de configurações, validação, adulteração e recuperação offline da chave.
- Nenhum segredo de MongoDB, Vercel ou GitHub incluído no código-fonte.
- Compilação Next.js, teste autenticado da API e auditoria de infraestrutura ainda pendentes no CI.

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
