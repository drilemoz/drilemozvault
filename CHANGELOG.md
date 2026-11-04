## 0.13.1 — Correção de tipagem MongoDB no workflow 19 (04/11/2026)

- Corrigida falha TS2769 do `npm run typecheck`: a busca transacional `users/owner` agora declara `UserRecord`, com `_id: string`, em vez de `Document` com `ObjectId` implícito.
- Preservados confirmação HTTP, transação atômica, sessão administrativa, coleções e formato de backup; nenhuma operação destrutiva é executada pelo build ou pelos testes.
- Acrescentado teste de regressão do tipo explícito e sincronizados metadados e documentação.
- Workflow 19 original interrompeu antes de executar testes, verificação de arquivos, auditoria ou build; o novo pacote precisa ser validado pelo CI.

## 0.13.0 — Reinício completo da instalação na mesma hospedagem (04/11/2026)

- Configurações → Avançado → Reiniciar instalação: opção visível apenas com cofre desbloqueado.
- Confirmação no modal com **Cancelar** ou **Sim, apagar e reiniciar**, sem palavra digitada nem novo token.
- Aviso de perda definitiva dos registros, conta, preferências, personalização e recuperação; backup recomendado antes do reset.
- Rota `POST /api/installation/reset` com sessão administrativa válida, verificação de Origin/JSON e confirmação explícita.
- Exclusão transacional dos documentos nas três coleções próprias, sem apagar o projeto Vercel, ENV, banco MongoDB ou coleções não relacionadas.
- Limpeza da sessão no servidor e reload completo após êxito, retornando ao primeiro cadastro.
- Testes locais simulados de confirmação, autorização, transação completa e rollback; não há reinício automático nem limpeza de dados em CI.

## 0.12.0 — Busca recolhível, filtros compactos e roteiro para instalação de teste (04/11/2026)

- Ícone de lupa antes de "Pesquisar credenciais" expande o campo com foco imediato; ao fechar, limpa o texto e o filtro de pesquisa. `Escape` também fecha a busca.
- Removida a faixa horizontal de categorias. Botão "Filtros" abre seletores Tipo, Serviço e Projeto; contador de filtros ativos e ação para limpar esses filtros.
- Painel recolhido por padrão e otimizado para telas estreitas. Mantidos favoritos, seleção múltipla, categorias e busca por variável em grupos ENV.
- Criados `.env.teste.example` e `docs/TESTE_INSTALACAO_ZERO.md` para orientar uma segunda implantação e banco separados, sem dados reais nem exclusão de registros de produção.
- Nenhuma alteração em endpoints, MongoDB, algoritmo de criptografia ou formato de backup.

## 0.11.0 — tema claro inicial e identidade visual editável (04/11/2026)

- Tema **Claro** aplicado desde a resposta HTML inicial, no login, instalação e na ausência de preferências online; preferências antigas em Preto/Sistema continuam válidas após desbloqueio.
- Configurações → Nome e aparência: cor principal com seletor/paleta e uploads de logotipo e ícone da aba. PNG/JPG/WebP são convertidos no navegador para PNG ou WebP pequenos; SVG não é aceito.
- Novos campos públicos opcionais `accentColor`, `logoImage`, `iconImage` em `users/owner`. Imagens entregues por rota dedicada, sem cache, com MIME controlado; escrita exige sessão autenticada, validação de assinatura e tamanho.
- Sem nova coleção, sem migração obrigatória e sem mudanças no protocolo de criptografia, backup v1 ou recuperação.
- Limitações: cache da aba pode atrasar favicon; build completo e testes de navegador/Atlas/produção exigem validação externa.

## 0.10.0 — Meu Cofre, identidade personalizável (04/11/2026)

- Nome público padrão alterado de Drilemoz Vault para **Meu Cofre**; pacote de aplicação e arquivos distribuíveis renomeados.
- Cadastro inicial agora aceita nome e descrição da instalação, além de usuário e senha única.
- Configurações permitem mudar nome e descrição a qualquer momento. O título aparece inclusive no login de outros aparelhos, pois os dois campos não são segredos.
- A alteração é autorizada somente para a conta administradora autenticada; não habilita registro público ou acesso entre instalações.
- Nome e descrição armazenados no documento de usuário já existente; sem nova coleção, ENV ou migração.
- Código de recuperação DV1, identidade criptográfica, nomes internos legados do backup e registros permanecem compatíveis.
- Testes de validação da marca, acesso autenticado e recuperação existentes; build Next.js completo ainda sujeito ao CI.

## 0.9.0 — importação ENV revisada e grupos protegidos (04/11/2026)

- Adicionados dois formatos de importação: registros individuais ou grupos criptografados por serviço.
- Revisão de duplicatas individuais e agrupadas, sem substituição por padrão; substituição requer seleção explícita e confirmação.
- Pacotes ENV com edição e ações Mostrar/Ocultar/Copiar para cada variável, além de mesclagem não destrutiva de novos nomes.
- Reconhecimento ampliado de serviços e pesquisa/filtro por nomes de variáveis agrupadas (nunca por valores secretos).
- Limite de 12 KiB verificado antes da gravação; sem nova coleção MongoDB e sem migração do backup v1.
- Testes e documentação sincronizados; typecheck completo e build dependem do GitHub Actions.

## 0.8.0 — Favoritos, projetos e ações em lote (04/11/2026)

- Favoritos por registro, filtro e ordenação priorizando os favoritos.
- Filtro por projeto com compatibilidade do campo legado `account`, e suporte a registros sem projeto.
- Seleção múltipla com mover ou excluir registros, confirmação e tratamento de falhas parciais.
- Categoria `config` para variáveis ENV não secretas, sem remover `note` dos registros existentes.
- Sem novas coleções, rotas API ou alteração do formato criptográfico ou backup v1.
- Build Next.js e testes no Android ainda pendentes.

## 0.7.0 — lista compacta e detalhes rápidos (04/11/2026)

- Novo modo Compacta com serviços recolhíveis e linhas de menor altura, sem truncar nomes longos em uma única linha.
- Primeira seção aberta por padrão; pesquisa/filtros expandem grupos pertinentes. Cartões e Tabela permanecem disponíveis.
- No celular, preferências legadas de cartões usam Compacta até o usuário salvar escolha explícita; modo salvo de Tabela permanece.
- Novo painel rápido de valores, com Mostrar/Ocultar, Copiar, Editar e Excluir. Valores ocultos por padrão no painel.
- Preferências cifradas aceitam `compact` e marcador opcional de escolha explícita sem migração das coleções ou backup v1.
- Testes de grupos e preferências, documentação e verificador estrutural atualizados. Build completo Next.js permanece pendente de CI.

## 0.6.0 — tela compacta e importador inteligente de ENV (04/11/2026)

- Cabeçalho compacto; engrenagem ao lado de Bloquear. Removidos selo Cofre pessoal, frase promocional longa e painéis redundantes da página inicial.
- Botões Novo e Importar ENV na tela de registros, com busca, filtro e agrupamento por serviço.
- Cadastro: serviço e projeto separados, URL removida do formulário sem perder URLs antigas, valor protegido com Mostrar/Ocultar e Copiar integrados.
- Importação de arquivo ENV/texto: reconhecimento de serviços por prefixos, prévia por grupos com seleção, correção de serviço/tipo/projeto e proteção contra duplicatas.
- Parser somente no navegador, até 128 KiB/150 variáveis, sem incluir valores na prévia. Registros criptografados individualmente antes da persistência.
- Configurações preservadas; backup/restauração e estrutura MongoDB movidos para Configurações/Avançado. Backup v1 compatível.
- Testes unitários para parser, classificação de serviços, duplicatas, limites, formulário e compatibilidade de dados.
- Typecheck completo/compilação Next.js e teste real no navegador continuam dependentes do CI/ambiente implantado.

## 0.5.0 — instalação única e direta (04/11/2026)

- Substituído o assistente de infraestrutura de cinco etapas por cadastro inicial único: nome de usuário, senha única e confirmação do banco configurado.
- Preparação automática e não destrutiva das três coleções e índices ao criar a primeira conta.
- Código de recuperação exibido apenas depois que a conta foi persistida com sucesso.
- Excluídos endpoints e componentes legados de bootstrap remoto e token de autorização da Vercel; URI, nome do banco e segredo de sessão continuam na hospedagem.
- Instalação só aceita o primeiro documento `users/owner`; em site público ainda vazio, o primeiro visitante pode criar a conta. Restringir acesso à implantação antes de instalar.
- Login, cifragem e backups v1 existentes mantidos. Typecheck e build completo pendentes no CI.

## 0.4.4 — instalação sem segundo token (04/11/2026)

- Removido o campo `VAULT_SETUP_TOKEN` do cadastro e a dependência dessa ENV na API.
- Após validar o token Vercel na instalação, o servidor emite cookie temporário `HttpOnly`, `SameSite=Strict`, assinado com `SESSION_SECRET`, restrito ao projeto e com duração de até 48 horas. Cookie não contém tokens da Vercel nem credenciais Atlas.
- Cadastro só gera a chave de recuperação depois de confirmar autorização no servidor.
- Instalações iniciadas em versões anteriores podem reautorizar a criação com um token Vercel, sem recriar banco ou coleções.
- Ao criar a conta, o cookie temporário é apagado e outras tentativas são bloqueadas pela existência do administrador.
- Mantidos login com uma senha, recuperação offline, criptografia, backup e configurações online; CI completo e teste real Vercel/Atlas continuam pendentes.

## 0.4.3 — senha única para acesso e cofre (04/11/2026)

- Cadastro exige apenas token de ativação, usuário e uma senha de 10 a 256 caracteres, com contador e Mostrar/Ocultar.
- Login bem-sucedido usa a mesma senha para autenticar e desbloquear localmente os registros, sem segunda solicitação para novas contas.
- O backend armazena apenas hash scrypt, enquanto o navegador usa PBKDF2 com salt diferente para proteger a chave AES-GCM.
- Recuperação pelo código offline reembrulha a chave com a nova senha; hash de login e envelope são atualizados juntos.
- Contas anteriores com duas senhas continuam aceitas pelo desbloqueio legado; o esquema, os registros e o backup v1 permanecem compatíveis.
- Testes criptográficos e de contratos adicionados; build Next.js completo ainda requer o CI.

## 0.4.2 — campos de ativação e senhas (04/11/2026)

- Token de ativação, senha de login e senha do cofre com contagem de caracteres e ação Mostrar/Ocultar independente.
- Exigência mínima de ambas as senhas ajustada para 10 caracteres; máximo de cadastro 256, sem impor teto de 10.
- Política alinhada na interface, validação do backend, criação da chave cifrada e recuperação de login.
- Novos testes criptográficos para mínimo de 10, rejeição de 9 e 257, e preservação de recuperação offline.
- Sem migração de chaves, alteração no banco, credenciais incorporadas ou nova dependência.
- Testes Next.js completos e revisão de segurança ainda pendentes do CI.

## 0.4.1 — importação ENV e ações de campos protegidos (04/11/2026)

- Etapa Token Vercel: botões Colar, Limpar, Mostrar e Ocultar, com leitura de clipboard mediante permissão e fallback manual.
- Etapa MongoDB: os mesmos controles para `MONGODB_URI` e novo botão Importar ENV (`.env`, `.env.txt`, `.txt`), usando apenas `MONGODB_URI` e `MONGODB_DB`.
- Importação inteiramente local, limitada a 128 KiB, sem enviar arquivo/segredos ao servidor; confirmação antes de sobrescrever campos preenchidos.
- Novos testes para formato de arquivo Atlas, segurança, duplicatas e interface; esquema MongoDB, endpoints, backups e criptografia preservados.
- Typecheck completo, build Next.js e verificação visual/mobile reais ainda dependem do CI/ambiente.

## 0.4.0 — instalação com ajuda, banco selecionável e coleções automáticas (04/11/2026)

- Assistente com 5 etapas, ajuda contextual e links oficiais para obter o token Vercel e a URI MongoDB Atlas.
- Teste da conexão e listagem restrita a bancos autorizados, com entrada manual quando a listagem não é permitida.
- Criação não destrutiva das coleções `users`, `entries`, `vault_settings` e seus índices; recusa banco com registros nas coleções do cofre.
- Gravação de ENV na Vercel, token de ativação exibido uma vez e opção de solicitar um novo deploy de Produção.
- Pedido de deploy não é confundido com READY; opção de redeploy manual sempre disponível.
- Compatibilidade do formato cifrado e dos backups preservada; nenhum segredo real incluído.
- Typecheck completo, build Next.js, integração Vercel/Atlas e auditoria de segurança continuam pendentes no CI/produção.

## 0.3.0 — instalação guiada pela web (03/11/2026)

- Assistente de infraestrutura acessível quando a conexão MongoDB ainda não está configurada; orientações também disponíveis quando o serviço está indisponível ou antes de criar a conta.
- Autorização temporária pelo token Vercel verificado para o ID **da própria implantação**, sem salvar PAT no navegador, banco ou código.
- Entrada da URI Atlas SRV e nome de banco, teste de conexão, verificação de ausência de administrador e gravação das ENV na Vercel com Secret/Config e Production.
- Geração de token único de ativação, exibido uma vez; `SESSION_SECRET` é gerado somente quando ausente, para não invalidar sessões existentes.
- Após salvar ENV, exige redeploy de Produção. Conta e recuperação offline permanecem no fluxo original após o redeploy.
- O MongoDB continua guardando dados e preferências cifrados, mas **não sua própria URI**; essa configuração de infraestrutura é um segredo externo de bootstrap.
- Regras contra destinos arbitrários de conexão e registro de dados secretos no ZIP; testes unitários adicionais.
- Testes Next.js completos, API real Vercel/Atlas e auditoria de segurança ainda pendentes.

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
