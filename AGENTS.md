# Meu Cofre — regras da versão 0.18.7

- Corrigir a apresentação móvel de Segurança e recuperação: botão Novo separado do título, ajuda `?` acessível, lista compacta e códigos com ações por ícone rotuladas para leitores de tela.
- Manter os códigos ocultos por padrão; ações Mostrar/Ocultar, Copiar, situação Disponível/Utilizado/Revogado, edição, exclusão e criptografia sem regressões.
- Em celular, a navegação horizontal deve manter a aba ativa visível sem rolar o documento inteiro ou criar overflow lateral; continuar acessível por toque/teclado.
- Preservar formatos de dados, backup v1/v2, KDF, APIs, coleções e histórico da versão 0.18.6; sincronizar versão, testes e documentação.
- Não confundir renderização simulada com testes do aplicativo no Android, e não declarar build Next.js/typecheck integral sem execução.

---

# Meu Cofre — regras da versão 0.18.6

- Corrigir a falha TS7053 no backup portátil, mantendo validação rigorosa de `securityAccountEmails` como lista antes do acesso por índice. Os registros antigos e novos devem permanecer compatíveis com exportação/restauração v1/v2.
- Não alterar KDF, cifragem, APIs, formatos de dados nem o funcionamento da UI da 0.18.5.
- Validar com testes e `npm run typecheck` quando disponível; nunca declarar build sem executá-lo.


- Em Segurança e recuperação, mostrar só o botão **Novo** e a lista por padrão; abrir o editor apenas por ação explícita e recolher a ajuda sob o botão `?` acessível.
- Perguntas de segurança aceitam vários e-mails de contas associadas a um mesmo par pergunta/resposta. Guardar os vínculos cifrados em `securityAccountEmails`, mantendo `email` principal para compatibilidade com versões anteriores, backups e Meus e-mails. Não duplicar registros nem disparar cadastros automáticos externos.
- Rejeitar e-mails inválidos/duplicados; máximo 20 contas por pergunta, preservando o limite de 12 KiB/registro. Não alterar as APIs de armazenamento, recuperação ou autenticação do cofre.
- Atualizar interface, testes e SemVer. A validação de navegador móvel e com MongoDB real requer teste após deploy.

---

# Meu Cofre — regras da versão 0.18.4

- Senhas agrupadas visualmente por site sem mudar a identidade de detecção de duplicatas de login. Não exibir senha nos grupos.
- Exclusões múltiplas limitadas à categoria login; todas exigem confirmação reforçada e execução sequencial com diagnóstico de sucesso parcial. Nenhuma operação automática de limpeza.
- Importação CSV: uma ocorrência por identidade, duplicatas existentes idênticas nunca selecionadas, conflitos só com consentimento e exclusão nunca implícita.
- Vínculos de e-mail abrem o detalhe sem revelar segredos. Navegar a sites apenas por origem HTTP/HTTPS segura (sem caminhos, queries ou credenciais).
- Nome do projeto na etapa Serviço/projeto do assistente de API, mantendo registro e backup legados.
- Sincronizar versão, testes e documentação; build real e navegador mobile continuam necessários.

---

# Meu Cofre — regras da versão 0.18.3

- Grupos de senhas reutilizadas devem permanecer compactos por padrão, com prévia de até três sites, detalhes individuais e paginação progressiva de oito registros.
- Nunca exibir senha nem hash em resumos; auditoria continua local e não exclui ou altera automaticamente senhas.
- Preserve as funções existentes e sincronize SemVer, interface, documentação e testes. Build real depende do CI.

---

# Meu Cofre — regras da versão 0.18.2

- O menu Senhas usa pesquisa recolhível por lupa (com foco e limpeza ao fechar) e mantém auditoria de duplicatas completamente local.
- Progresso na importação CSV corresponde a **operações confirmadas pelo servidor**, nunca a tempo estimado. Se a conexão falhar, informar sucesso parcial/ambiguidade e exigir revisão; não repetir requisições nem excluir registros automaticamente. No modal, rolar ao topo ao iniciar para tornar a barra visível no Android.
- Senhas e chaves nunca são compartilhadas entre abas, persistidas em localStorage/sessionStorage ou enviadas no BroadcastChannel. O cookie HttpOnly de sessão pode ser reaproveitado em outra aba após revalidação `/api/auth/me`, mas a nova aba precisa desbloquear a chave novamente.
- A revalidação apenas apaga a memória na confirmação de HTTP 401 ou evento explícito de logout; não invalidar o cofre por falha de rede/5xx. Exibir opções Mostrar/Ocultar e recuperação no login e no desbloqueio.
- Atualizar SemVer e demais referências em cada entrega. Manter CI/typecheck/build como pendentes quando não executados.

---


- O menu **Senhas** concentra cadastros `login`, importação CSV, revisão de duplicatas e alertas de reutilização; as áreas de APIs/registros, e-mails, segurança/recuperação e configurações permanecem separadas.
- Duplicatas de credenciais são identificadas localmente após descriptografar o cofre: mesmo domínio/usuário pode ser cópia idêntica ou conflito. Não eliminar automaticamente registros existentes; exigir confirmação e preservar notas e histórico até revisão. Senhas reutilizadas entre contas distintas não são duplicatas passíveis de exclusão.
- A importação CSV mantém segredos somente em memória no navegador e só envia registros cifrados. Mesmo em modo de substituição, credenciais já idênticas são ignoradas. Duplicatas no próprio CSV são identificadas conservadoramente.
- Códigos de recuperação externos são **fornecidos pelo serviço**, nunca gerados pelo Meu Cofre. Importação TXT explícita com limite de 32 KiB, validação por provedor, até 100 códigos por conjunto e prévia apenas da contagem. Status disponível/usado/revogado requer ação manual.
- Perguntas e respostas de segurança são registros opcionais cifrados, não autenticadores do Meu Cofre. TOTP/QR e captura automática de contas não foram implementados; não prometer verificação de validade de códigos externos.
- Usar as categorias opcionais `recovery` e `security_question` no `VaultItem` sem novas coleções MongoDB. Preservar backup portátil v2, importação v1, recuperação offline, limite de 12 KiB/registro, código de recuperação do cofre e backups anteriores.
- Corrigir o erro do workflow 24 garantindo `'use client'` como **primeira expressão** de `src/lib/crypto-client.ts`, antes de qualquer `import`. Registrar build completo como pendente até sua execução real em CI.

---

# Meu Cofre — regras da versão 0.17.0

- A exportação padrão deve ser **v2 portátil**, criptografada localmente com senha exclusiva de 12 a 256 caracteres, PBKDF2-SHA-256 (600 mil iterações), salt aleatório e AES-256-GCM com IV aleatório. Nunca incluir senha, código de recuperação, hash, envelope de autenticação nem plaintext no JSON exportado.
- Incluir no backup v2 **todos os registros cifrados na exportação**, preferências (incluindo e-mails), nome, descrição, cor, logotipo e ícone. Validar tudo antes de gerar; não exportar silenciosamente dados parciais quando preferências/registros não puderem ser descriptografados.
- Backups v1 `drilemoz-vault-backup` permanecem LEGÍVEIS usando senha/código da instalação de origem, inclusive em outra instalação. Não modificar identificadores ou derivação v1.
- Em uma nova instalação o administrador cria uma conta e código de recuperação próprios primeiro. A importação v2 usa sua senha exclusiva para descriptografar localmente e recriptografa todos os registros com a chave da instalação de destino. A autenticação do cofre de destino permanece intacta.
- Restaurar como **substituição integral**, somente após consentimento explícito, em uma transação MongoDB protegida por sessão+mesma origem. Não sobrescrever sem confirmação, não restaurar parcialmente, não apagar outras coleções, banco, credenciais administrativas ou Secrets da Vercel. Rejeitar duplicatas, mais de 500 registros, imagens inválidas ou payload excessivo antes da transação.
- v1 não continha visual: preserve a marca da instalação de destino ao restaurá-lo. v2 inclui visual, inclusive ausência explícita de ícone/logotipo. Recuperador offline deve ler ambos e mostrar e-mails e novos campos, sem chamadas de rede. O formato é aberto para ferramentas com senha correta: não prometer proteção exclusiva por aplicativo.
- Testes e documentação devem registrar limites: necessidade de suporte a transações no Atlas, compilação Next.js e fluxo end-to-end pendentes quando não executados. Não validar com segredos reais.

---

# Meu Cofre — regras da versão 0.16.0

- Versão atual **0.16.0**. Atualizar interface, testes, documentos e SemVer a cada alteração; preservar histórico e regras anteriores.
- Importar senhas somente de arquivos `.csv` escolhidos explicitamente pelo usuário no navegador desbloqueado. Nenhuma rota, analytics ou log recebe o CSV ou seu conteúdo em texto claro. As senhas importadas são cifradas antes do POST/PUT. Nunca exibir valores na prévia; preservar espaços em senhas.
- Reconhecer formatos CSV de Chrome/Google, Edge, Firefox e Safari/Senhas da Apple por cabeçalhos, não pela extensão do navegador. Validar CSV, UTF-8, tamanho 2 MiB, até 2.500 linhas, URL http(s), campos, limite de 12 KiB por registro e teto de 500 registros.
- Duplicatas de login identificadas conservadoramente por URL/usuário; preservar por padrão. Substituir apenas após seleção e confirmação explícitas. Falhas parciais exigem recarga e revisão, sem repetição automática.
- O e-mail é um campo opcional cifrado `VaultItem.email`, distinto do usuário `loginUsername`, da conta `accountName` e do projeto `project/account`. O catálogo `OnlineSettings.emails` também é cifrado no navegador e deve preservar compatibilidade com preferências/backup v1 antigos.
- Exibir seletor de e-mails no formulário manual, cadastro de APIs, importação ENV e importação CSV; grupos ENV permitem associação por variável (`EnvBundleEntry.email`), não apenas por grupo. Não inferir titular de API nem e-mail a partir de chave ou nome arbitrário. Não apagar associação existente ao mesclar grupo.
- Recolher informação na tela Meus e-mails também a partir dos vínculos nos registros; retirar um endereço do catálogo jamais apaga os registros. Não alterar o backup criptografado, recuperação, reinício da instalação ou as três coleções MongoDB.
- CSV original é inseguro após exportação: avisar para exclusão segura após importação. Não prometer exclusão automática do arquivo original nem garantia de compatibilidade com todas as variações de exportação.

---

# Meu Cofre — regras da versão 0.15.0

- Versão atual **0.15.0**. A próxima alteração deve incrementar SemVer e sincronizar interface, testes e documentação.
- Preservar a identificação LOCAL do prefixo da chave. Somente clicar em **Verificar** após marcar consentimento expresso autoriza a transmissão do segredo; revalidar um registro salvo requer confirmação independente.
- O serviço é escolhido e confirmado pelo usuário. Não construir destinos a partir de texto digitado: a rota autenticada usa somente endpoints HTTPS fixos em `api-verification-server.ts`, sem redirecionamento e com tempo de espera limitado.
- O proxy recebe segredo temporariamente em memória. Evitar qualquer log, URL com token, analytics, cookie, persistência, erro bruto ou dados de resposta não autorizados. Isso é uma exceção consentida ao processamento totalmente no navegador, não uma promessa de zero conhecimento durante a verificação.
- Atualmente há consulta opcional para GitHub, GitLab.com, OpenAI, OpenRouter, Cloudflare API Token e Hugging Face. Hospedagens GitLab self-managed, chaves AWS de pares e serviços sem verificador não devem receber tentativas automáticas.
- Resposta HTTP 401 é classificada como rejeitada; 403/429, falha de rede e formatos inesperados são **inconclusivos**, jamais certeza de chave inválida. Um sucesso em endpoint de leitura não garante todas as permissões nem expiração futura.
- Nome da conta, escopos, expiração, status e histórico ficam cifrados no VaultItem, sem nova coleção. Guardar somente as 10 últimas verificações (data, serviço, status e motivo). Não inventar escopos/expiração quando indisponíveis.
- Detectar duplicatas de valor exato no navegador desbloqueado, inclusive em pacotes ENV. Exigir confirmação explícita para salvar uma segunda cópia; não substituir nem expor segredo de registros existentes.
- Ao editar chave ou serviço manualmente, invalidar metadados e histórico antigos. Continuar mantendo backup v1, chaves de recuperação, reinício da instalação, autenticação e limite de 500 registros.

---

# Meu Cofre — regras da versão 0.14.0

- Versão atual: **0.14.0**. Próxima alteração deve incrementar SemVer e sincronizar código, documentação, validadores e testes.
- Cadastro de API: abrir assistente de 4 etapas (chave, serviço e nome, conta/projeto, revisão); oferecer edição manual e permitir correção do reconhecimento. Não enviar a chave a nenhum provedor apenas para detectar, não prometer detectar formatos opacos.
- Preservar o campo legado `account` como projeto; `accountName` é um campo **opcional e cifrado**, separado, sem migração do MongoDB ou do backup v1. Limpar estado sensível ao fechar o assistente ou bloquear o cofre.
- No MongoDB 7, tipar explicitamente `db.collection<UserRecord>('users')` nas consultas diretas à coleção `users` para manter o identificador textual `owner`; não converter IDs antigos para ObjectId.
- Barra de pesquisa oculta inicialmente; lupa junto de "Pesquisar credenciais" revela campo com foco. Ao fechar, limpar o filtro textual para não esconder registros involuntariamente.
- Tipos, serviços e projetos ficam em um único painel recolhível. Mostrar contador quando houver filtros aplicados, mesmo recolhido. Nunca restaurar barra horizontal de categorias no celular.
- O administrador autorizou explicitamente testar a instalação do zero **na própria implantação atual**. A exclusão só poderá acontecer em Configurações → Avançado → Reiniciar instalação com diálogo de aviso e botões Sim/Cancelar (sem digitação). Não executar exclusão automaticamente por CI, no build, no terminal ou ao abrir a página.
- `POST /api/installation/reset` exige sessão administrativa, mesma origem e `{confirmReset:true}`. Excluir somente documentos de `users`, `entries` e `vault_settings` na base configurada, numa transação, nunca o banco Atlas, outras coleções ou variáveis da Vercel. Limpar cookie após confirmar e recarregar a página para remover a chave em memória.
- A ação é IRREVERSÍVEL sem backup. Registrar falhas do backend de forma genérica sem vazar Secrets. Se o Atlas não suportar transações, falhar sem executar reset parcial.
- Preservar registro cifrado, backups legados, controle de administrador único e demais proteções existentes.

---

# Regras 0.11.0 — personalização visual e tema claro inicial

- **Tema claro desde o primeiro HTML**, inclusive login e instalação. Preservar preferências de tema antigas quando explicitamente cifradas; Claro é padrão só na ausência de preferência salva.
- Nome, descrição, cor, logo e favicon são informações **públicas** da instalação no documento `users/owner`; jamais enviar credenciais, chave do cofre ou URI como imagens ou metadados.
- Upload de logo/ícone: converter no navegador para PNG/WebP pequeno (até 64 KB cada); o servidor valida Base64, assinaturas, dimensões e limite antes de persistir. Não aceitar SVG ou HTML enviados, nem URL remota.
- Edição só com sessão autenticada, aplicando validações no backend. A API pública de imagens retorna apenas bytes de imagem com `nosniff` e `no-store`.
- Não criar coleções ou Secrets adicionais. Preservar IDs de criptografia, backup v1, registros legados e recuperação.
- Incrementar versão para 0.11.0 e sincronizar código, documentação, testes e ZIP. Build completo só pode ser declarado quando realmente executado.

# Regras 0.10.0 — Meu Cofre personalizável

- Nome de apresentação padrão **Meu Cofre**. Cada instalação pode ter título e descrição próprios, escolhidos na instalação e editáveis somente por administrador autenticado. Não transformar isso em cadastro público ou multiusuário sem solicitação explícita.
- A identidade da instalação é pública e armazenada no `users/owner`; nunca nela colocar token, senha ou URI.
- `drilemoz-vault-backup`, `DV1-` e parâmetros de derivação são identificadores legados de compatibilidade, NÃO renomear sem migração testada.
- Preservar conta única por implantação, três coleções, ENV de infraestrutura e histórico de versionamento.
- Atualizar a versão 0.10.0 em README/CHANGELOG/VALIDATION, código e testes; não alegar build sem executá-lo.

# Regras 0.9.0 — importador ENV com revisão de duplicatas e pacotes opcionais

- Preservar os modos individual e agrupado e a prévia **sem valores**. Grupos ficam no mesmo objeto VaultItem cifrado com marcador `drilemoz-env-bundle-v1`, sem nova coleção e sem mudança no backup v1.
- Reconhecer duplicatas por nome de variável + projeto, mesmo quando a variável está dentro de um pacote ENV; não substituir dados sem seleção e confirmação explícitas.
- Mesclar somente variáveis novas a grupos existentes; substituir uma variável específica sem apagar as demais. Caso uma gravação falhe no meio, recarregar os registros confirmados e não repetir automaticamente.
- Grupos maiores que 12 KiB por registro cifrado devem ser recusados antes de iniciar a importação; sugerir o modo individual. Respeitar o limite de 500 registros.
- O painel rápido mostra cada variável separadamente (oculta por padrão), com Mostrar/Copiar. O editor de grupo salva o conjunto inteiro cifrado; sem logs, localStorage, sessionStorage ou novas rotas/Secrets.
- Busca e filtros por categoria podem verificar somente os nomes e tipos dentro de grupos, nunca comparar contra o **valor** da credencial. Testes usam SOMENTE dados fictícios.
- Um rollback para 0.8.0 lê os registros agrupados como um valor JSON cifrado após desbloqueio, mas não apresenta a interface individual de variáveis. Preservar backup antes de rollback.

# Regras 0.8.0 — favoritos, projetos e operações em lote

- Nunca deixar campos `favorite`, `service`, `project`, nomes ou valores de registros em texto claro no MongoDB: pertencem ao objeto criptografado no navegador.
- Ao alterar favoritos ou projeto, usar PUT do registro integral cifrado e preservar campos antigos opcionais, incluindo URL legada.
- Operações em lote exigem seleção e confirmação. Em falha parcial, atualizar apenas registros confirmados e orientar revisão, sem repetir exclusão automaticamente.
- `config` é categoria de variáveis ENV sem segredo, separada de `note`; não migrar registros antigos compulsoriamente.
- Preservar backup v1, índices, rotas da API e formatos de preferências.

# Regras 0.7.0 — listagem compacta e painel rápido

- Preservar os três modos de visualização: Compacta, Cartões e Tabela. No celular, uma preferência antiga de cartões sem escolha explícita deve abrir em Compacta; escolha explícita deve prevalecer.
- Serviços são recolhíveis; nenhum registro é eliminado quando um grupo é fechado. Pesquisa e filtros preservam os resultados.
- Um toque abre o painel rápido, com o valor oculto por padrão e opções Mostrar, Copiar, Editar e Excluir. Editar e Excluir continuam utilizando as rotinas originais.
- Não registrar textos claros ou valores de registros em logs, indicadores, títulos públicos, parâmetros de URL, armazenamento local, testes ou fixtures.
- Manter o formato de backup v1, a criptografia AES-GCM, a API e as coleções MongoDB intactos. A preferência cifrada permanece versionada como 1, com `viewSelection` opcional para distinguir a escolha explícita de cartão legado.
- O valor `compact` é compatível com a versão atual do portal; versões antigas (0.6.0) não entendem essa nova preferência, portanto não usar rollback sem considerar as configurações.
- Atualizar versionamento, testes e documentação. Não importar segredos reais para a distribuição.

# Regras 0.7.0 — interface compacta e importador de credenciais

- O arquivo ENV e os valores importados só são analisados no navegador desbloqueado. O servidor recebe apenas itens cifrados individualmente com AES-GCM; não salvar conteúdo bruto em logs, analytics, cookies, localStorage ou exportações de código.
- Prévia por serviço mostra SOMENTE nomes de variáveis e tipo, nunca seus valores. Confirmar antes da gravação e preservar variáveis do mesmo projeto já existentes.
- Importar ENV não é o mesmo que restaurar backup criptografado. O backup v1 e os registros antigos, incluindo URLs opcionais legadas, precisam continuar legíveis.
- Serviço e projeto são opcionais no registro cifrado; `account` fica compatível com registros v1. Não exigir migração da coleção `entries`.
- Respeitar limites: ENV até 128 KiB, máximo de 150 variáveis por importação, 500 registros por conta e 12 KiB por texto plano cifrado.
- Atualizar testes, documentação e versão sequencial a cada alteração. Não inserir credenciais do arquivo de exemplo real em qualquer artefato.

# Regras herdadas 0.7.0

- O cadastro inicial é uma tela: usuário + senha única, banco já configurado em ENV. Nenhum token Vercel/VAULT_SETUP_TOKEN no fluxo.
- Rejeitar um segundo administrador e qualquer banco com documentos preexistentes em coleções do Vault; preparar coleções/índices antes de inserir o usuário.
- Não mostrar código de recuperação antes da confirmação da criação da conta.
- O primeiro acesso público a um banco vazio é capaz de tomar a instalação. Restringir o site durante a primeira ativação, sem prometer autenticação que não existe.
- Preservar compatibilidade com dados, login e backup v1; atualizar verificadores/testes/documentação a cada versão.

## Histórico de regras anteriores

# Regras de evolução do Drilemoz Vault

- Versão atual: 0.9.0; aumentar SemVer a cada entrega e atualizar README, CHANGELOG, documentação e tela Sobre/cabeçalho.
- Nunca introduzir credenciais reais em código, fixtures, documentação, logs ou ZIP; usar somente placeholders.
- Proteger as ENV Vercel e dados no MongoDB; senha única é enviada por HTTPS para autenticação com hash no servidor e usada localmente para derivar a chave; o código de recuperação permanece apenas com o usuário (servidor recebe verificador).
- Preservar login sem e-mail/SMS e recuperação offline como requisitos de arquitetura.
- Verificações estáticas e testes de criptografia não substituem `npm run build`, testes reais nem revisão independente de segurança.
- Alterar protocolo criptográfico somente com migração explícita e compatibilidade de backups.
- Não habilitar acesso amplo ao banco por padrão nem prometer invulnerabilidade.

- Bootstrap 0.3.0: somente o projeto Vercel implantado pode receber ENV via API; token temporário nunca é salvo, banco de destino sempre Atlas SRV e sessão/recuperação continuam compatíveis.
- Nunca armazenar URI, credenciais Atlas ou token Vercel em coleções MongoDB. Requer novo deploy para aplicar ENV.

- Bootstrap 0.4.0: a seleção de bancos retorna apenas bases autorizadas quando permitido; criar apenas coleções do Vault, sem excluir ou substituir dados. Toda chamada de alteração exige token Vercel válido para este projeto.
- Um pedido de redeploy NÃO significa READY; não declarar sucesso de produção sem confirmação real. O fluxo manual continua disponível.

- Bootstrap 0.4.1: importador de arquivo ENV exclusivamente no navegador, com tamanho limitado, sem persistir valores; campos token e URI com ações Colar/Limpar/Mostrar/Ocultar, sem imprimir segredos.

- Conta 0.4.2: contadores e alternância Mostrar/Ocultar no token de ativação e nas duas senhas; mínimo de 10 caracteres para login e cofre, sem teto inseguro de 10 (limite superior 256). Aplicar a mesma política na recuperação, no backend e na criação criptográfica.

- Conta 0.4.3: um único campo de senha (10 a 256 caracteres) no cadastro, autenticação e desbloqueio automático. Contas antigas com senhas distintas continuam acessíveis pelo desbloqueio legado/código de recuperação. Recuperação reembrulha a mesma chave e atualiza hash+envelope em uma operação; preservar backup v1 e salt/KDF distintos.

- Conta 0.4.4: autorização da instalação verificada pela Vercel é mantida por cookie HttpOnly de vida curta, assinado com SESSION_SECRET e restrito ao projeto. Não exigir VAULT_SETUP_TOKEN ao criar conta; se a autorização antiga não existir, pedir somente o token Vercel para emitir nova autorização. Antes de gerar código de recuperação, validar autorização no backend. Após criar a conta, limpar cookie de instalação.
