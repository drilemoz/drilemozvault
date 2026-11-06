# 0.18.7 — Revisão de layout móvel (06/11/2026)

- Origem: captura Android mostrando título comprimido ao lado do botão Novo e código de recuperação com controles quebrando em várias linhas.
- Ajustes isolados ao CSS e aos componentes `SecurityPanel.tsx` e `page.tsx`.
- Checagem visual com HTML ilustrativo SEM dados reais no Chromium headless em larguras 320, 345, 393 e 768 CSS px: ausência de overflow horizontal do documento; a simulação não substitui execução do Next.js/Android.
- Manter o código oculto inicialmente e ações de revelação/cópia acessíveis por nome.
- Executar `npm test`, `npm run verify:files` e validação sintática TS/TSX antes da entrega. O `npm run typecheck` integral e `npm run build` dependem da instalação das dependências reais; reportar como pendentes se não executados.

---

# 0.18.6 — Correção do workflow 30 (06/11/2026)

- Falha original confirmada: `src/lib/portable-backup.ts(54,48): TS7053`, indexação numérica de propriedade inicialmente do tipo `unknown`/`{}` em `itemValid`.
- Solução: guardar a propriedade em variável local, validar `Array.isArray` e só então indexar para comparar os endereços normalizados. Nenhum afrouxamento na validação ou alteração do formato criptografado.
- Validações desta entrega: `npm test` **136/136 aprovados**; `python3 tools/verify_project.py` **aprovado**; verificação semântica TypeScript **isolada** do arquivo `portable-backup.ts`, com dependências substituídas por declarações de tipos, **aprovada**.
- Não foi possível fazer a instalação completa das dependências do Next.js neste ambiente (`npm install --offline` encontrou pacote ausente no cache). Portanto, `npm run typecheck` integral e `npm run build` **continuam pendentes** no CI. Testes na Vercel/MongoDB e Android também continuam pendentes.

---

# 0.18.6 — Segurança e múltiplas contas (06/11/2026)

- Interface inicial: formulário e ajuda fechados; clicar **Novo** para abrir, **Cancelar** para recolher; ajuda `?` mostra dois textos de orientação.
- Salvar perguntas com zero, uma e múltiplas contas, inclusive e-mails do catálogo; impedir endereços inválidos, repetidos e mais de 20 contas. Cada pergunta usa uma resposta cifrada e um único registro.
- Editar pergunta antiga com apenas `email` e pergunta nova com vários endereços; confirmar as associações no painel **Meus e-mails**.
- Restaurar backup portátil v2 de perguntas novas e antigas, validar dados adulterados, sem mudanças em criptografia, coleções e endpoints.
- Revisar no navegador Android: responsividade de ajuda, formulário e botão Novo; testar com instância Vercel e MongoDB real após deploy. Não presumir esses testes.

---

# 0.18.4 — Organização de senhas, e-mails e importação (05/11/2026)

- Verificar no Android: Yahoo com duas contas sob um grupo; expansão, busca por usuário, detalhes, copiar usuário/e-mail, abrir site sem parâmetros.
- Conferir seleção por site, por resultados filtrados e todas; cancelar confirmações; excluir parcialmente após erro de rede sem excluir outros tipos nem repetir automaticamente.
- CSV fictício com uma nova, uma idêntica ao cofre, conflito e duas linhas repetidas no arquivo: revisão por categoria, escolha da ocorrência, seleção exclusiva e substituição somente após confirmação.
- E-mails: abrir vínculo de senha e de API, filtrar por categoria, fechar modal e retornar ao mesmo e-mail.
- Cadastro API: projeto opcional na etapa 2, persistência no registro e revisão final.
- Verificar testes unitários, estrutura e, quando houver dependências, TypeScript e build Next.js. MongoDB real e navegador físico continuam pendentes até teste efetivo.

---

# 0.18.3 — Senhas reutilizadas no celular (04/11/2026)

- Validar visualmente Senhas → Revisar senhas reutilizadas em Android estreito: grupos recolhidos, expandir um, mostrar mais e abrir detalhes, sem rolagem lateral da página.
- Testes automatizados verificam agregação de sites/contas, ordenação e ausência de segredo no resumo; o CSS e os fontes foram analisados sintaticamente.
- Build Next.js completo e teste real em aparelho dependem do CI/dispositivo.

---

# 0.18.2 — Busca, importação CSV e sessão segura entre abas (04/11/2026)

- Novo teste `tests/import-progress.test.mjs`: progresso real, sem valores secretos em mensagens, integração do fluxo sequencial e confirmação após resposta do servidor, proteção contra retry automático, busca por lupa, campos de revelação e uso de BroadcastChannel sem credenciais.
- Testes de regressão: `node --experimental-strip-types --test tests/*.test.mjs`.
- Validador estrutural: `python3 tools/verify_project.py`.
- Análise sintática do código TypeScript/TSX e do CSS em arquivo separado. Não substitui `npm run typecheck`/`npm run build` com dependências instaladas.
- PENDENTE: execução de build Next.js com React e dependências, testes reais em Android e teste com Vercel/MongoDB Atlas. A porcentagem de importação é somente dos registros confirmados, não taxa de bytes nem previsão de término.

---

# 0.18.1 — Senhas, segurança e correção do workflow 24 (04/11/2026)

- Worklow 24 da versão 0.17.0: npm install, typecheck, 103 testes, verify:files e npm audit tiveram êxito; `next build` falhou porque a diretiva `use client` não estava no início de `src/lib/crypto-client.ts`. Correção adicionada, com teste preventivo.
- Testes locais: `node --experimental-strip-types --test tests/*.test.mjs` inclui auditoria de logins, conflitos, reutilização, TXT Google/Microsoft/GitHub, perguntas de segurança, status de códigos, AES-GCM, backup v2 e recuperador offline. Nunca usar senhas reais em fixtures.
- `tsc` isolado dos módulos `security-records`, `password-audit`, `browser-passwords` e `portable-backup` e parser TS/TSX sem erros de sintaxe. Estas verificações não equivalem a `npm run build`.
- PENDENTE: `npm run typecheck` e `npm run build` completos com Next/React instalados; testar UI móvel, importação de arquivos de diferentes exportadores, restauração em Atlas real e consulta de registros legados no navegador. A instalação npm local ficou indisponível devido à falta de dependências acessíveis.

---

# 0.17.0 — Backup v2 e recuperação entre instalações (04/11/2026)

- Testes adicionados em `tests/portable-backup.test.mjs` e `tests/backup-restore.test.mjs`: cifragem AES-GCM/PBKDF2, ausência de dados em plaintext no JSON, senha incorreta, corrupção de conteúdo, formato v1 de outra instalação, abertura em recuperador offline, IDs e limites, confirmação de substituição, sessão antiga e contrato de transação.
- Testes de transação utilizam um MongoDB simulado, sem alterar banco do usuário. O comando `npm test` e a verificação estrutural devem ser aprovados novamente antes da entrega.
- PENDENTE: execução de typecheck Next.js completo e build com dependências instaladas; teste real end-to-end com MongoDB Atlas que suporte transações, importação/restauração em browser/Android e inspeção visual da interface. Nunca declarar testes não realizados como aprovados.

---

# 0.16.0 — CSV de navegadores e associação de e-mails (04/11/2026)

- Testes locais `node --experimental-strip-types --test tests/*.test.mjs` incluem Chrome/Edge, Firefox, Safari/Apple, aspas e separadores, duplicatas, limite de registros, catálogo de e-mails, campos opcionais e ENV com diferentes e-mails por variável. Usam somente credenciais fictícias.
- Análise de sintaxe de TypeScript/TSX de todo o código e typecheck isolado dos módulos principais sem Next.js/React. **Pendente:** `npm install`, `npm run typecheck` completo, `npm run build`, auditoria, UI real no navegador e integração Vercel/Atlas.
- Verificar manualmente: selecionar CSV válido; manter senha com espaços; importar logins sem e-mail ou com e-mail; editar; associar ao catálogo; buscar por e-mail; confirmar duplicatas; importar ENV individual/agrupado; salvar/recuperar backup v1 e desbloquear; não divulgar valores nem arquivos em logs.
- Falha parcial de importação exige inspeção da lista antes de nova tentativa. CSV original em texto puro deve ser removido manualmente.

---

# 0.15.0 — Verificação de chaves com consentimento (04/11/2026)

- Testar a sugestão local de serviço, a seleção manual, a confirmação explícita para consultar e a possibilidade de ignorar a verificação.
- Verificar endpoints simulados dos seis provedores, incluindo 401 inválido, 403/429 inconclusivo, falha de rede e resposta gigante. Nenhuma chave real foi usada nos testes locais.
- Validar detecção de duplicata exata (individual e grupo ENV), confirmação de cópia e opção de salvar chave rejeitada, sem apagar registros antigos.
- Confirmar que `verification`, `verificationHistory`, `apiScopes` e `apiExpiresAt` ficam cifrados; edição do segredo/serviço invalida metadados; até 10 eventos no histórico, sem conteúdo secreto.
- **Pendente:** execução completa em CI com dependências, testes reais em ambiente de homologação e validação da interface em dispositivos.

---

# 0.14.0 — Cadastro guiado de APIs (04/11/2026)

- `npm test`: **73/73 aprovados** localmente (68 anteriores + 5 novos). Testes novos: formatos específicos, ambiguidade, desconhecidos, privacidade/integração estática e roundtrip criptografado de `accountName` separado de `project`/`account` legado.
- `npm run verify:files`: **aprovado**; versionamento, integração, rotas e documentação sincronizados.
- Análise sintática TypeScript/TSX: **34 arquivos analisados, nenhum erro sintático** com parser TypeScript global; não equivale a compilação com dependências ou teste de UI.
- `npm run typecheck`: **não concluído** (dependências Next/React/MongoDB e definições Node ausentes no ambiente, TS2307/TS2580). `npm run build` e testes reais dependem de instalar as dependências. Não considerar o CI aprovado até novo workflow executar.
- Novo componente inteiramente no navegador e sem chamadas para serviços externos. Os dados só são enviados ao backend pela API normal depois da criptografia. Sem migração, sem novas rotas e com backup v1 preservado.

---

# 0.13.1 — Correção do CI 19 (04/11/2026)

- O log `Validar Meu Cofre #19` (commit `9695b104906fdb2df97f0bbde9eeb8a2da917799`) comprova `TS2769` em `src/lib/reset-installation.ts:14` após `npm install`: o driver MongoDB inferiu `ObjectId` para `_id`, mas o cofre usa a string `owner`.
- Corrigida a consulta como `db.collection<UserRecord>('users')`, com o tipo já definido em `src/lib/types.ts`; nenhuma migração ou operação sobre o Atlas.
- A CI do workflow 19 NÃO chegou aos testes, verificação, auditoria ou build.
- **Resultados locais da 0.13.1:** `npm test`: **68/68 aprovados**, inclusive novo teste de regressão; `npm run verify:files`: **aprovado**.
- `npm install --no-audit --no-fund --fetch-retries=0 --fetch-timeout=12000`: **falhou por DNS `EAI_AGAIN`** ao consultar `registry.npmjs.org/@types/node`. Por isso, o **typecheck TypeScript completo, a auditoria npm e o build Next.js não puderam ser executados localmente**. O teste de regressão é textual e não substitui a compilação real.
- Revalidar no GitHub Actions: `npm install --no-audit --no-fund`, `npm run typecheck`, `npm test`, `npm run verify:files`, `npm audit --audit-level=high` e `npm run build`. Não foram realizados testes com MongoDB Atlas real nem acionada exclusão de dados.

---

# 0.13.0 — Validação (04/11/2026)

- `node --experimental-strip-types --test tests/*.test.mjs`: **67/67 aprovados** em 04/11/2026. Incluem 5 testes do reinício (sucesso, rollback de erro, sessão inválida, contrato HTTP e modal Sim/Cancelar).
- `python3 tools/verify_project.py`: **aprovado**, incluindo a rota nova, transação e sincronização do versionamento.
- Análise sintática com TypeScript global: **34 arquivos TS/TSX sem erros sintáticos** (não é typecheck completo).
- Análise CSS com `tinycss2`: **409 regras, zero erros**.
- `npm install --offline --ignore-scripts`: **não concluído**, cache sem `@types/node` (`ENOTCACHED`). Assim, `npm run typecheck`, `npm run build` e validação real de API contra MongoDB Atlas/Vercel seguem **pendentes**.
- Os testes da exclusão são **simulações transacionais em memória** com valores fictícios. Nenhum comando apagou o banco existente.

---

# 0.12.0 — Validação (04/11/2026)

- `node --experimental-strip-types --test tests/*.test.mjs`: **62/62 aprovados** nesta entrega, incluindo três testes de contrato da UI compacta.
- `python3 tools/verify_project.py`: **aprovado** nesta entrega.
- Testes adicionais da presença de acessibilidade, estado inicial recolhido e limpeza de filtros em `tests/compact-filters.test.mjs` são **contratos estáticos**: não equivalem ao uso real em navegador.
- `npm install --offline`: **não concluído**, cache sem `@types/node` (`ENOTCACHED`). Portanto, **não** há typecheck Next.js completo, build ou validação do navegador Android/Vercel nesta entrega.
- Instalação de teste do zero: seguir `docs/TESTE_INSTALACAO_ZERO.md`, sem apagar dados da instalação principal.

---

## 0.11.0 — verificação e limites

- Alterações previstas: tema inicial Claro, seletor de cor, upload local de logotipo/ícone e endpoints públicos de imagem com escrita autenticada.
- `node --experimental-strip-types --test tests/*.test.mjs`: **59/59 testes aprovados**, incluindo identidade legada, cor/contraste, PNG, WebP com perdas e WebP sem perdas, rejeição de SVG/assinatura falsa, autenticação da edição e regressões do backup.
- `python3 tools/verify_project.py`: **aprovado**, incluindo versionamento 0.11.0 e rotas atuais.
- Parser TypeScript global: **30 arquivos TS/TSX sem erro sintático**. Parser CSS: **379 regras, zero erros**.
- Tentativa de `npm install`: **EAI_AGAIN** (sem acesso a `registry.npmjs.org`), portanto `npm run typecheck` completo e `npm run build` **não puderam ser concluídos**. `tsc --noEmit` sem dependências não é validação real do projeto.
- **Pendente de CI/dispositivo:** build Next.js, testes visuais em navegador Android, login/desbloqueio, atualização de imagens na implantação Vercel+MongoDB e comportamento de cache de favicon em navegadores reais.

## 0.10.0 — nome Meu Cofre e identidade da instalação (04/11/2026)

- Testes locais de migração de marca antiga, validação de nome e descrição, controle de acesso à edição e compatibilidade dos formatos de backup.
- `node --experimental-strip-types --test tests/*.test.mjs`: **52/52 testes aprovados**, incluindo identidade e regressões da criptografia. Não substitui teste HTTP real.
- `python3 tools/verify_project.py`: **aprovado**, incluindo rotas e compatibilidade do backup legado.
- Verificação sintática de **30 arquivos TS/TSX** via `typescript.transpileModule`: sem erros; não substitui typecheck completo.
- `npm run typecheck` **não foi concluído**: faltam dependências do projeto (`next`, `@types/node`, React etc.) neste ambiente; mensagens de módulos não encontrados não são aprovação nem diagnóstico do código. Pendentes no CI: `npm ci`, `npm run typecheck`, `npm run build`, teste real Vercel/Atlas e inspeção visual no celular.

## 0.9.0 — importação ENV com grupos e revisão (04/11/2026)

- `node --experimental-strip-types --test tests/*.test.mjs`: **48/48 testes locais aprovados** (dados fictícios, duplicatas, agrupamento/mesclagem, substituição, limite de tamanho, cifra e filtros).
- `tsc --noEmit --strict` isolado nos módulos `env-bundles.ts`, `env-import.ts`, `record-view.ts` e `types.ts`: **aprovado**.
- `tools/verify_project.py`: verificação estrutural/versionamento após atualizar o pacote.
- Sintaxe TypeScript/TSX, integridade ZIP e ausência de credenciais reais: verificação local antes de entregar.
- `npm run typecheck`, `npm run build`, auditoria npm e interface em dispositivo real: **pendentes do GitHub Actions/aparelho**, porque o ambiente não contém dependências Next/React instaladas.

## 0.8.0 — Organização inteligente (04/11/2026)

- Favoritos persistidos no registro cifrado, filtro por projeto, seleção múltipla e categoria Configuração implementados.
- `node --experimental-strip-types --test tests/*.test.mjs`: **38/38 testes aprovados** (criptografia, favoritos, filtros, movimentação, classificação ENV e compatibilidade).
- `python3 tools/verify_project.py`: **aprovado** (verificação estrutural e versionamento, não um build).
- Parser TypeScript/TSX: **24 arquivos sem erros sintáticos**; typecheck isolado de `record-view.ts`, `env-import.ts`, `crypto-client.ts` e `types.ts` aprovado com `tsc --strict`.
- `npm install --offline`: **não concluído**, `ENOTCACHED` (`@types/node` ausente do cache). Portanto `npm run typecheck` completo, `npm audit`, `npm run build` e validação visual no Android **pendentes do GitHub Actions/aparelho**.

## 0.7.0 — verificação local (04/11/2026)

- `node --experimental-strip-types --test tests/*.test.mjs`: testes de criptografia, ENV, agrupamento e preferências (resultado observado nesta execução: **34/34 aprovados**).
- `python3 tools/verify_project.py`: estrutura, versionamento, componentes e integração intactos (a executar após empacotamento).
- Análise sintática TypeScript/TSX com parser TypeScript global: **26 arquivos sem erros sintáticos**.
- O teste real de interação, acessibilidade e aparência no Chrome Android permanece pendente.
- `npm run typecheck`, `npm audit` e `npm run build`: não executados neste ambiente por dependências ausentes. Rodar em GitHub Actions antes de considerar a versão aprovada.
- O arquivo ENV pessoal enviado pelo usuário foi usado apenas como referência anteriormente; nenhuma credencial dele foi usada nos testes ou no ZIP.

## 0.6.0 — verificações desta entrega (04/11/2026)

- `node --experimental-strip-types --test tests/*.test.mjs`: **30/30 testes aprovados**, incluindo 7 testes específicos do parser/importação e um teste de compatibilidade de registros antigos.
- Arquivo ENV real usado apenas em leitura local para contar 21 nomes e conferir agrupamentos, sem publicar valores, salvar fixtures ou incluir no ZIP.
- `python3 tools/verify_project.py`: consistência estrutural e versão.
- TypeScript/TSX: **23 fontes analisadas sem erros sintáticos** por `transpileModule`; módulo `env-import.ts` aprovado isoladamente por `tsc --strict` (não equivale ao typecheck do Next.js).
- `npm install --offline`: bloqueado por falta de pacotes no cache (`ENOTCACHED`). Tentativa normal: falhou por DNS (`EAI_AGAIN` no registry.npmjs.org). Assim, **não executados** `npm run typecheck` completo, `npm audit` e `npm run build`. Devem passar no GitHub Actions antes de publicar.

## 0.5.0 — instalação em uma tela (04/11/2026)

- Instalação usa exclusivamente os dados `MONGODB_URI`, `MONGODB_DB` e `SESSION_SECRET` já disponíveis no backend.
- Preparação automática das coleções, inicialização atômica do proprietário por `_id` único e bloqueio a bancos já ocupados.
- Testes locais Node de contrato, preparação de coleções, criptografia e diagnóstico: **22/22 aprovados**. Verificador estrutural Python: **aprovado**. Análise sintática TS/TSX: **23 arquivos sem erros**. Essas verificações não equivalem ao typecheck Next.js completo.
- Não houve chamada real de API à Vercel, MongoDB Atlas ou alteração de coleção de produção. `npm run typecheck`, `npm audit`, `npm run build` e teste real dependem da execução CI.
- Risco de primeira reivindicação sem autenticação: não expor a página de cadastro antes de criar o usuário em um acesso restrito.

# Registro de validação — v0.4.4 (04/11/2026)

- Removida exigência de `VAULT_SETUP_TOKEN` em cadastro; token Vercel continua conferido com projeto real antes de emitir autorização.
- Cookie temporário tem assinatura HMAC e expiração, é limitado ao projeto, `HttpOnly`, `SameSite Strict` e `Secure` em produção.
- O código de recuperação não é gerado antes da autorização. Conta única, senha única, recuperação e backups preservados.
- **Testes executados:** `npm test` **37/37 aprovados**; `python3 tools/verify_project.py` **aprovado**; análise sintática de **27 arquivos TypeScript/TSX** sem erros com o compilador global. `npm install --offline` não conseguiu instalar `@types/node` (`ENOTCACHED`). Portanto `npm run typecheck`, `npm audit` e `npm run build` permanecem pendentes no CI. Integração real Vercel/Atlas não executada.

---

# Registro anterior — v0.4.3 (04/11/2026)

- Cadastro com uma senha, login com desbloqueio automático, compatibilidade com contas legadas e recuperação em duas fases incluídos no código.
- Testes criptográficos da troca de senha preservando dados e backup v1: **32/32 aprovados** com `npm test`, incluindo testes de contrato da tela e da API de recuperação.
- `python3 tools/verify_project.py`: **aprovado**. Análise sintática: **27 arquivos TypeScript/TSX** sem erros de parsing pelo TypeScript global. `npm run typecheck`, `npm run build`, auditoria de dependências e integração MongoDB/Vercel: **pendentes do CI** (dependências do projeto não instaladas aqui).

---

# Registro de validação — v0.4.2 (04/11/2026)

- Modificações: contador de caracteres e Mostrar/Ocultar na criação da conta; mínimo de login e cofre reduzido para 10, mantendo máximo de 256; backend e criptografia sincronizados.
- Testes Node de criptografia e bootstrap: **27/27 aprovados**.
- `python3 tools/verify_project.py`: **aprovado**.
- Análise de sintaxe TypeScript/TSX: **24 arquivos sem erros sintáticos** (não equivale a `npm run typecheck`).
- `npm run typecheck`: **não concluído** — faltam `next`, `mongodb` e `@types/node` no ambiente. `npm run build` e `npm audit`: **pendentes do CI** com dependências instaladas.
- Segurança: nenhuma credencial real foi incluída, nem alteradas as coleções ou o formato dos backups. Versão não auditada para segredos reais.

---

# Registro de validação — v0.4.1 (04/11/2026)

- `npm test`: **26/26 testes aprovados**, incluindo 6 casos de parser/UI da importação ENV.
- Verificação sintática com compilador TypeScript 5.8.3 disponível no ambiente: **24 arquivos TypeScript/TSX sem erro sintático** (não equivale a typecheck completo).
- `python3 tools/verify_project.py`: **aprovado**, incluindo os contratos da importação local.
- `npm run typecheck`, `npm run build`, `npm audit` e integração real com Vercel/MongoDB **pendentes**, ainda não executados nesta entrega por ausência das dependências npm no ambiente de preparação.
- Nenhuma credencial real incluída no código/ZIP; somente exemplos fictícios. **Não liberado para segredos reais sem auditoria.**

---

# Registro de validação — v0.4.0 (04/11/2026)

- `node --experimental-strip-types --test tests/*.test.mjs`: **20/20 testes aprovados** (base anterior e novos testes de criação/listagem segura de coleções).
- `python3 tools/verify_project.py`: **aprovado** após atualizar os contratos para a versão 0.4.0.
- Análise sintática: **23 arquivos TypeScript/TSX sem diagnósticos de sintaxe** com o compilador TypeScript disponível. Módulos `bootstrap-config.ts` e `bootstrap-schema.ts` passaram em typecheck isolado com declarações mínimas simuladas do MongoDB e do ambiente Node. Isso não equivale ao build completo.
- `npm install --offline`: falhou com **ENOTCACHED** para `@types/node`, sem dependências disponíveis no cache. Portanto `npm run typecheck`, `npm audit`, `npm run build` e teste real Vercel/Atlas **não puderam ser realizados aqui**.
- A API só confirma que recebeu uma **solicitação** de deploy. Não executou chamadas Vercel nem MongoDB reais neste ambiente; nenhum ambiente de produção foi alterado.
- **Não aprovado para armazenar segredos reais** sem auditoria e correção dos riscos de rede, ataques de instalação, CSP/dependências e recuperação.

---

# Registro de validação — v0.3.0 (03/11/2026)

## Nova instalação guiada

- `node --experimental-strip-types --test tests/*.test.mjs`: **14/14 testes aprovados** (8 anteriores e 6 do bootstrap).
- `tsc` global, módulo independente `bootstrap-config.ts` com stub de `process`: **verificação semântica aprovada**.
- Transpilação sintática TypeScript/TSX global: **24 arquivos sem erros de sintaxe**. `python3 tools/verify_project.py`: **aprovado**.
- `npm install --offline`: **não executável** (`ENOTCACHED` para `@types/node`). Portanto `npm run typecheck`, `npm audit`, `npm run build` e integração real com Vercel/Atlas: **pendentes** do CI e de testes em ambiente autorizado. Validação obrigatória no workflow.
- Nenhum token Vercel, senha/URI Atlas ou valor `VAULT_SETUP_TOKEN` real foi incluído no projeto. Os exemplos em testes são fictícios.
- **Não liberado para senhas reais**: ainda requer auditoria, controle de abuso e solução de rede para o Atlas.

---

# Registro de validação — v0.2.2 (03/11/2026)

## Tela Serviço indisponível / diagnóstico

- Inspeção do código da v0.2.1: `GET /api/status` consulta `users().findOne` e qualquer exceção era convertida no erro HTTP 503 genérico; screenshot sozinho não diferencia ENV ausente, autenticação, IP, DNS ou cluster.
- Implementados: identificação aleatória pública, categoria restrita a logs Vercel, mensagem genérica e checklist de investigação sem credenciais.
- `node --experimental-strip-types --test tests/*.test.mjs`: **8/8 testes aprovados** (4 criptografia existentes; 4 testes de diagnóstico/privacy).
- `python3 tools/verify_project.py`: **aprovado**.
- Transpilação sintática TypeScript/TSX com compilador global: **aprovada** (não substitui `tsc --noEmit`).
- `npm run typecheck`, `npm run build`, `npm audit`, Vercel Logs e conexão Atlas real: **não executados** neste ambiente.
- Não foi alterada a configuração de rede Atlas, Secrets ou domínio publicado. Sem evidência para afirmar que o erro da captura tenha sido resolvido no servidor.

---

# Registro de validação — v0.2.1 (03/11/2026)

## Workflow 3 (versão 0.2.0)

- `npm install --no-audit --no-fund`: **aprovado** (42 dependências adicionadas).
- `npm run typecheck`: **falhou** com dois TS2552 em `src/app/page.tsx`, nas chamadas a `loadSettings` (linha 123) e `saveSettings` (linha 242).
- Testes, auditoria de dependências e `next build`: **não executados** pelo CI devido ao typecheck.

## Correção 0.2.1

- Implementadas ambas as funções com uso de `/api/settings` e `encryptOnlineSettings` / `decryptOnlineSettings`.
- Ao falhar a leitura/decriptação, a interface impede salvar o estado padrão por cima do registro existente.
- Verificação estrutural e testes de criptografia devem ser executados localmente; `npm run typecheck`, `npm audit`, `npm run build` e integração real Vercel/Atlas permanecem pendentes do próximo workflow.

---

# Registro de validação — v0.2.0 (03/11/2026)

## Configuração online / coleções

- Implementada coleção `vault_settings` com GET/PUT de dados cifrados e autenticação de sessão.
- Novo painel de configurações para tema, visualização tabela/cartões, bloqueio por inatividade e nomes de projetos.
- Backups passam a incluir opcionalmente as configurações criptografadas; a restauração exige confirmação antes de substituí-las.
- `node --test tests/crypto.test.mjs`: **4/4 testes aprovados**, incluindo preferências online, recuperação da chave, rejeição de parâmetros inválidos e ciphertext alterado.
- `python3 tools/verify_project.py`: verificação estrutural aprovada.
- `TypeScript transpileModule`: análise sintática dos arquivos `.ts` e `.tsx` aprovada; não equivale a `tsc` completo.
- `npm run typecheck`, `npm run build`, `npm audit`, testes de integração MongoDB/Vercel: **pendentes** do CI.
- Não foi feito deploy, teste de navegação em Android nem auditoria independente. **Ainda não há liberação para guardar senhas reais.**

---

# Registro de validação — v0.1.1

## Workflow 1 (versão 0.1.0)

- `npm install`: **aprovado** (42 pacotes instalados).
- `npm run typecheck`: **falhou** com 7 erros em `auth/login/route.ts`, `auth/recover/route.ts`, `auth/setup/route.ts` e `lib/auth.ts`.
- Testes, auditoria e build não foram executados no workflow 1, que parou no typecheck.

## Correção 0.1.1 e validação local

- Type guards para os campos de autenticação e `scrypt` tipado com callback corrigidos no código.
- `python3 tools/verify_project.py`: **aprovado**.
- `node --test tests/crypto.test.mjs`: **2/2 aprovados**, cobrindo criptografia e recuperação.
- `npm install --offline`: **não foi possível** por falta dos pacotes no cache local (`ENOTCACHED`).
- `npm run typecheck`, `npm run build` e `npm audit`: **pendentes do GitHub Actions**, pois as dependências Next.js não estão instaladas aqui.
- Não foi executado deploy na Vercel nem conexão real com o Atlas. Uso restrito a registros fictícios até revisão de segurança.

## Histórico da versão inicial

# Registro de validação — v0.1.0

## Executado localmente

- `tsc` isolado do módulo de criptografia do navegador: passou.
- Testes executáveis em Node (`npm run test:crypto`): **2/2 passaram**, cobrindo AES-256-GCM, PBKDF2, HKDF, desbloqueio por senha e código de recuperação, rejeição de códigos incorretos e alteração do ciphertext.
- `python3 tools/verify_project.py`: passou, incluindo estrutura e ausência de URI pública de MongoDB.
- `node --check` do JavaScript do recuperador offline: passou.
- Auditoria do arquivo ZIP e busca de credenciais realistas no código: pendentes do empacotamento final.

## Não executado neste ambiente

- `npm install`, `npm run typecheck` completo, `npm run build`, `npm audit`: sem conectividade com registry.npmjs.org.
- Teste de implantação na Vercel Hobby, conexão no MongoDB Atlas e leitura/gravação reais via API.
- Testes com navegador real e verificação de CSP/nonce durante renderização.
- Auditoria de código, pentest, verificação de rede isolada Atlas e homologação para credenciais reais.

**Conclusão:** Protótipo para testes somente com dados fictícios. Não aprovado para guardar segredos reais.
