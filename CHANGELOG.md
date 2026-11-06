## 0.18.7 — Ajuste visual responsivo de Segurança e recuperação (06/11/2026)

- Reorganizado o cabeçalho: botão **Novo** em sua própria posição na linha superior, título com largura disponível e informações no botão **?**.
- Registros de segurança exibem metadados mais compactos e o controle de gerenciamento com altura reduzida, mantendo a acessibilidade.
- Cada código de recuperação usa uma linha compacta com numeração, valor oculto por padrão, dois botões de ícone para mostrar/copiar, títulos e rótulos acessíveis, e status em segunda linha nas telas pequenas.
- No menu horizontal do celular, a aba selecionada é trazida para a área visível; a barra de rolagem visual é escondida, preservando a rolagem por toque.
- Nenhuma mudança em criptografia, dados, backup, API ou cadastro de múltiplas contas.

## 0.18.6 — Correção de tipagem no backup portátil (06/11/2026)

- Corrigido TS7053 em `src/lib/portable-backup.ts`: a propriedade opcional `securityAccountEmails`, recebida como dado externo, é estreitada como array antes da comparação por índice.
- Mantida a validação de e-mails normalizados, duplicatas, limite de 20 contas e correspondência do e-mail principal. Nenhuma alteração em criptografia, backups v1/v2, modelos, banco ou interface.
- Correção do workflow **Validar Meu Cofre 30** que interrompia no `npm run typecheck`. Ver `docs/VALIDATION.md` para o escopo da validação desta entrega.

---

## 0.18.6 — Segurança compacta e associação de várias contas (06/11/2026)

- Tela Segurança e recuperação exibe botão **Novo** e lista por padrão, sem editor estendido; o botão **?** recolhe orientações e riscos.
- Perguntas de segurança permitem até 20 e-mails associados a um único registro cifrado. Há validação de endereços e duplicatas, edição, visualização da lista de contas e integração com Meus e-mails.
- `securityAccountEmails` opcional e `email` principal preservam registros antigos. Backup valida o novo campo sem mudar seu formato; sem novas APIs/coleções.
- Novos testes de múltiplas contas, criptografia, backup e estrutura da interface. Build de produção e uso no Android/MongoDB precisam de validação específica.

---

## 0.18.4 — Sites agrupados, ações múltiplas e importação revisada (05/11/2026)

- Senhas organizadas por nome amigável do site, com contas recolhíveis, pesquisa e auditoria de senhas reutilizadas preservadas.
- Seleção por grupo, filtro ou todas; exclusão de senhas com confirmações, digitação adicional para todas e registro de exclusões parciais.
- E-mails: vínculos filtráveis e navegáveis ao modal do registro.
- Modal de login: copiar usuário e e-mail separados, abrir somente a origem do site salvo.
- CSV: resumo de idênticas/conflitos/repetições, filtros de revisão, seleção única por identidade e desmarcação de repetições.
- API: campo Projeto antecipado para etapa Serviço/projeto. Nenhuma migração de dados ou API nova.
- Testes de agrupamento/domínios e regressões adicionados; build Next.js/Android e Atlas real requerem validação separada.

---

## 0.18.3 — Revisão compacta de senhas reutilizadas (04/11/2026)

- Substituído o texto corrido de grandes grupos por resumos recolhíveis com contagens de registros, contas e sites.
- Exibição progressiva de oito registros por vez; detalhes por conta, com senha oculta. Grupos de maior tamanho primeiro.
- Mantidos CSV, backup, criptografia e dados existentes; sem alterações no banco.
- Testes novos para agrupamento, contagens e proteção dos segredos. Build e validação visual no Android pendentes.

---

## 0.18.2 — Busca compacta, progresso de importação e sessão entre abas (04/11/2026)

- Na seção Senhas, o campo de pesquisa vira uma **lupa compacta** que expande a busca com foco e limpa o filtro ao fechar; resumo da auditoria foi reduzido e explicações foram movidas para um detalhe recolhível.
- Importação CSV passa a exibir uma **tela exclusiva de progresso** com porcentagem real por operação confirmada, contagem concluída/total, etapa atual (criptografar, salvar, conferir) e tempo decorrido. O diálogo volta ao topo ao iniciar. Não usa progresso fictício.
- Se houver falha de rede ou resposta inconclusiva, preserva a revisão de registros e informa que parte pode ter sido salva; não repete importações automaticamente nem expõe valores.
- Login, desbloqueio e recuperação de conta oferecem **Mostrar/Ocultar** diretamente no campo secreto. Recuperação também fica acessível quando o cofre está bloqueado.
- Revalidação de sessão autenticada em novas abas e quando a página volta a ter foco, usando cookie HttpOnly e `/api/auth/me`; comando manual para verificar sessão existente. Aviso de logout entre abas sem compartilhar a chave de descriptografia; uma aba nova ainda precisa ser desbloqueada. Respostas 5xx/falhas temporárias de rede não provocam logout falso.
- Mantidos backups portáteis v1/v2, categorias existentes e as três coleções MongoDB, sem mudança de infraestrutura.
- Validações locais e CI serão documentados separadamente; build Next.js e testes reais de navegador/Atlas não podem ser presumidos.

---

## 0.18.1 — Compactação mobile e correções de responsividade (04/11/2026)

- Corrigida a **rolagem lateral indevida** no celular com contenção de overflow horizontal, ajuste de larguras mínimas e compactação de painéis.
- Menu principal (**APIs e registros, Senhas, Segurança e recuperação, Meus e-mails, Configurações**) passa a ficar em **uma faixa horizontal com rolagem lateral controlada** no mobile, em vez de quebrar de forma espaçada e gerar excesso de largura.
- Ações de **Meus registros** (**Novo, Importar ENV e Meus e-mails**) agora ficam **na mesma linha rolável horizontalmente** no celular, priorizando densidade e acesso rápido.
- Ações de **Senhas** e a barra de ações da lista de registros também foram compactadas para trilhos horizontais, reduzindo altura e evitando estouro lateral.
- Corrigido o botão **Importar arquivo TXT** da área **Segurança e recuperação**, que deixava o texto cortado em telas pequenas; agora usa linha própria com metadados abaixo.
- Compactação adicional em espaçamentos, cartões e indicadores da auditoria de senhas para melhorar o aproveitamento da tela pequena.
- Mantidos os recursos da 0.18.0: menu **Senhas** independente, importação CSV, revisão de duplicatas, seção **Segurança e recuperação**, novas categorias `recovery` e `security_question`, backup portátil v2 e compatibilidade com recuperação offline.
- Testes automatizados: **119 aprovados**. Verificação estrutural aprovada. Build completo Next.js/Vercel e conferência visual real no navegador continuam pendentes neste ambiente.

---

## 0.17.0 — Backup portátil criptografado e restauração integral (04/11/2026)

- Novo backup v2 cifrado **integralmente no navegador** com senha exclusiva (PBKDF2-SHA-256, 600.000 iterações, AES-256-GCM, salt e IV aleatórios); o arquivo JSON contém apenas parâmetros criptográficos e conteúdo cifrado. O código de recuperação e as credenciais administrativas não são exportados.
- Captura registros, e-mails, projetos, preferências, nome, descrição, cor, logo e ícone; leitura completa e validação antes de disponibilizar o download, sem exportação parcial silenciosa.
- Restauração v2 com senha própria, independente do cofre de origem; backup v1 continua aceito com a senha ou código original. Todos os registros são descriptografados e validados localmente, recifrados na chave da instalação nova, e substituídos em transação MongoDB autenticada, com confirmação explícita.
- A restauração v2 restaura também preferências e identidade visual; v1 preserva a identidade visual do destino. A senha, o usuário, o código de recuperação e a infraestrutura de hospedagem do destino permanecem intactos. Não requer coleção nova.
- Atualizado `tools/recuperar-offline.html` para v2 e v1, incluindo campos de e-mail, usuário, projetos, grupos ENV e identidade quando disponível. A recuperação não é exclusiva do app: a senha correta permite usar um leitor compatível.
- Testes com dados fictícios para senha incorreta, integridade AES-GCM, v1 entre instalações, limites, validação da restauração e simulação da transação. Build completo e integração real Vercel/Atlas pendentes.

---

## 0.16.0 — CSV de navegadores e catálogo de e-mails associados (04/11/2026)

- Importador CSV local para formatos com cabeçalhos compatíveis com Chrome/Google, Edge, Firefox e Safari/Senhas da Apple. Parser com aspas escapadas, CRLF, multiline, BOM, separador alternativo e limites; prévia sem senhas, seleção, atribuição de e-mails, duplicatas conservadoras e substituição explicitamente confirmada.
- Nova seção **Meus e-mails**, com endereços cadastrados, rótulos, contagem e consulta de registros vinculados; preferências criptografadas preservam os dados antigos.
- Novo campo opcional `email` em registros cifrados e `loginUsername` separado; e-mail selecionável no editor manual e assistente de APIs; importação ENV permite associação por variável inclusive dentro de grupo cifrado e edição individual posterior.
- Busca por e-mail/usuário, detalhes exibem vínculos; backups v1, AES-GCM, recuperação, endpoints e as três coleções MongoDB preservados. O CSV original deve ser excluído separadamente pelo usuário.
- Testes com CSV fictício, parser seguro, duplicatas, catálogo e regressões; compilação Next.js completa depende do CI.

---

## 0.15.0 — Identificação e verificação inteligente de chaves (04/11/2026)

- O assistente de cadastro permite verificação remota **opcional** e consentida por provedor confirmado, sem consulta automática ao colar a chave. Provedores: GitHub, GitLab.com, OpenAI, OpenRouter, Cloudflare API Token e Hugging Face; o resto continua manual.
- Novo proxy `POST /api/verify-key` exige sessão, mesma origem e consentimento. Endpoints HTTPS fixos, GET apenas, sem redirecionamento, respostas filtradas, timeout e limite de requisições por instância. O valor original não é armazenado no servidor.
- Preenchimento sugerido do nome da conta quando o provedor retornar login; o usuário pode editar. Exibição de escopos e expiração apenas quando o endpoint os informar; não deduzir privilégios de cabeçalhos vazios.
- Detecção local de duplicatas por valor exato, incluindo grupos ENV, com confirmação para permitir cópia adicional. Para chave explicitamente rejeitada, exigir confirmação antes de salvar.
- Histórico cifrado por registro (máximo 10 eventos); nova verificação manual nos detalhes atualiza o histórico. O editor manual invalida o status quando a chave ou o provedor mudar.
- Metadados opcionais no VaultItem, backup v1 e três coleções MongoDB preservados. Novos testes com chamadas simuladas, sem credenciais reais.
- Build remoto e testes em provedores reais permanecem pendentes até validar via GitHub Actions.

---

## 0.14.0 — Cadastro guiado de APIs e reconhecimento local (04/11/2026)

- Assistente de cadastro com quatro telas (colar chave, confirmar serviço e nome, identificar conta/projeto, revisão com segredo oculto). Mantém alternativa de cadastro manual.
- Reconhecimento conservador por prefixos conhecidos. Formatos compartilhados ou opacos exigem serviço manual; não transmite credenciais para descoberta ou validação.
- `accountName` opcional dentro do registro já cifrado; separa apelido da conta do projeto legado (`account`), sem novas coleções ou conversão de backups.
- Busca e painel rápido incluem apelido de conta; editor tradicional permite atualizar conta e mantém os metadados legados.
- Novos testes de reconhecimento, ambiguidade, privacidade e integração estática, além das verificações existentes. Build completo depende das dependências disponíveis no CI.

# Meu Cofre — 0.14.0

**Novo cadastro guiado de chaves de API:** em **＋ Novo**, o assistente oferece quatro etapas: **1. Colar a chave**, **2. Conferir serviço e nome do registro**, **3. Definir nome da conta e projeto opcional**, **4. Revisar e salvar cifrado**. Para logins, notas e outras credenciais, use **Cadastro manual** na primeira etapa; editar registros existentes continua com o formulário anterior.

A identificação usa somente **prefixos de formatos conhecidos**, localmente no navegador; não existe validação remota, telemetria ou envio de chave antes da gravação cifrada. Chaves genéricas ou semelhantes às de vários serviços (por exemplo `sk-` e `AIza`) exigem escolha manual. **Não é possível descobrir com segurança o dono de uma conta apenas pelo valor da chave.** O nome da conta é um apelido fornecido pelo usuário, independente de Serviço e Projeto.

O campo novo `accountName` é opcional e faz parte do registro cifrado. O campo antigo `account` continua representando o projeto legado; isso mantém backups v1, pesquisas, movimentação de projetos e registros antigos. Nenhuma rota de API, coleção, Secret ou formato de backup foi alterado. A chave fica oculta na revisão e o conteúdo digitado não é salvo no armazenamento local. O usuário pode corrigir todos os dados antes de confirmar.

---

# Meu Cofre — 0.13.1

**Correção do workflow 19:** a consulta transacional à conta administradora usa `db.collection<UserRecord>('users')`. O `_id` existente é a string `owner`, não um `ObjectId`; sem esse tipo explícito, o driver MongoDB 7 causa erro TS2769 no `npm run typecheck`. A lógica de exclusão, confirmação manual, transação e compatibilidade dos dados não foi modificada.

---

# Meu Cofre — 0.13.0

**Reinício completo na mesma instalação (ambiente de desenvolvimento):** com o cofre desbloqueado, acesse **Configurações → Avançado → Reiniciar instalação**. Clique em **Reiniciar do zero** para abrir o alerta, e escolha **Cancelar** ou **Sim, apagar e reiniciar**. Não há senha, palavra ou código extra para digitar neste passo. Somente a confirmação afirmativa envia uma operação destrutiva ao servidor.

Se confirmado, o sistema remove em uma transação todos os documentos das coleções próprias do cofre (`users`, `entries`, `vault_settings`), limpa a sessão e retorna ao cadastro inicial. **Todos os registros, usuário, configurações, identidade visual e informações de recuperação serão perdidos.** O projeto na Vercel, sua conexão MongoDB e as variáveis de ambiente permanecem. Para preservar dados, exporte um backup criptografado antes; não o armazene junto da senha.

**Segurança:** só o administrador autenticado na sessão do site pode acessar a rota destrutiva; a interface só oferece a opção com cofre desbloqueado. Origem e confirmação explícita são conferidas no servidor. Nenhum reset é executado durante atualização/deploy. A transação é necessária: se não estiver disponível na implantação, o reset falha sem exclusão parcial. **Não utilize essa opção numa instalação que contenha dados a preservar sem realizar backup.**

---

# Meu Cofre — 0.12.0

**Pesquisa compacta no celular:** toque no ícone da lupa à esquerda de **Pesquisar credenciais** para expandir o campo. Ao recolher, a pesquisa é limpa. O antigo conjunto de botões roláveis (Todos/APIs/Logins/Tokens/Config/Notas) foi substituído pelo botão **Filtros**, que abre uma lista compacta de tipo, serviço e projeto. Um contador indica filtros ativos mesmo depois de fechar o painel. Favoritos e seleção múltipla continuam disponíveis.

**Nota histórica da 0.12.0:** o teste isolado era a alternativa recomendada antes da opção administrativa de reinício da 0.13.0. Agora a instalação de desenvolvimento atual pode ser reiniciada voluntariamente, após aviso de perda de dados.

---

# Meu Cofre — 0.11.0

O Meu Cofre pode ser apresentado com **nome, descrição, cor principal, logotipo e ícone próprios**. Em **Configurações → Nome e aparência**, o administrador escolhe cores e imagens locais, que são convertidas em PNG/WebP de até 64 KB cada antes de salvar. A aparência fica pública para permitir mostrar a marca no login; **não use uma imagem com credenciais**. As alterações aparecem sem novo deploy.

**Tema inicial padrão: Claro** em todas as telas, inclusive antes de fazer login e instalar. Depois de desbloquear, preferências de tema (Claro, Preto ou Sistema) previamente salvas e cifradas continuam respeitadas. Instalações antigas sem cor ou imagens usam a identidade padrão. Imagens e cor ficam no documento `users/owner`, sem novos Secrets ou coleções. Ícone antigo no navegador pode exigir atualizar a aba por cache do browser.

**Segurança das imagens:** não aceita upload SVG/HTML ou URL externa. O servidor revalida as imagens PNG/WebP, formato, limites e dimensões; a mudança de aparência exige uma sessão válida. O formato de backup v1 e os registros criptografados não foram alterados.

---

# Meu Cofre — versão 0.10.0

Cofre pessoal web reutilizável. Esta versão substitui o nome exibido **Drilemoz Vault** por **Meu Cofre**, mas permite que cada pessoa configure o título e a descrição de sua própria instalação.

## Instalação por outras pessoas

Cada instalador cria sua própria implantação e um banco MongoDB separado, configura `MONGODB_URI`, `MONGODB_DB` e `SESSION_SECRET` na hospedagem, publica o código e acessa o site. Na tela única de instalação, informa **Nome do cofre**, **Descrição curta**, **Usuário** e **Senha de acesso**. Após criar a conta, guarda o código de recuperação. Não precisa de token Vercel adicional.

Esta é uma aplicação **de uma conta administradora por instalação**. Não há cadastro público ou compartilhamento multiusuário dentro da mesma implantação. Se desejar distribuir o projeto, cada pessoa poderá publicar sua própria cópia; habilitar múltiplas contas será uma evolução separada.

Em **Configurações → Nome e apresentação**, o dono pode renomear a instalação e mudar a descrição. A identidade pública (não secreta) é lida do documento `users/owner`; não há nova coleção, nova ENV ou alteração nos segredos criptografados. Bancos anteriores sem esses campos exibem **Meu Cofre** como padrão.

**Compatibilidade:** para permitir abrir backups anteriores, os identificadores internos `drilemoz-vault-backup`, `DV1-` e as informações criptográficas legadas foram preservados. O novo nome não altera o URL, domínio ou nome do repositório GitHub — essas operações são independentes.

**Instalação pública:** sem bloqueio de ativação na 0.10.0, um site ainda vazio pode ser reivindicado pelo primeiro visitante. Restrinja o acesso durante a instalação inicial e conclua a criação da conta antes de divulgar o endereço.

---

## Novidades 0.9.0 — importador ENV com revisão inteligente (04/11/2026)

- **Dois modos de importação:** salvar cada variável como um registro independente ou criar um **grupo ENV por serviço**. Um grupo contém as variáveis do serviço no mesmo registro AES-GCM; na visualização, cada variável possui Mostrar/Ocultar e Copiar próprios.
- **Duplicatas visíveis na prévia:** nomes já cadastrados no mesmo projeto, tanto individualmente quanto dentro de um grupo, são identificados e preservados por padrão. Para substituir um valor é preciso habilitar explicitamente a revisão, marcar a variável e confirmar a operação. Nada é sobrescrito automaticamente.
- **Agrupamento incremental:** novos nomes podem ser acrescentados a um pacote ENV existente, mantendo chaves antigas; uma substituição autorizada altera somente o valor correspondente. Alterações em grupos podem ser editadas posteriormente, com valores ocultos por padrão.
- **Serviços adicionais:** suporte a mais prefixos (GitLab, Hugging Face, Stripe, Neon, Upstash, Twilio, Resend etc.), incluindo prefixos de frontend como `VITE_` e `NEXT_PUBLIC_`. Os serviços detectados permanecem editáveis na prévia.
- **Pesquisa e filtros:** encontram nomes e categorias das variáveis guardadas em grupos, sem pesquisar os valores secretos. Se o pacote ultrapassar 12 KiB, a importação é rejeitada antes de qualquer gravação e recomenda usar modo individual.
- **Compatibilidade:** banco, API, documentos cifrados, login, recuperação e backups v1 preservados. Um grupo é um registro normal com `secret` em formato JSON marcado, cifrado inteiro. Versões antigas exibem esse JSON como texto protegido, sem interface de itens do grupo; faça backup antes de rollback.
- **Testes:** validados localmente parser, agrupamento, substituição explícita, criptografia e filtros; build Next.js ainda depende do CI.

## Novidades 0.8.0 — Organização inteligente (04/11/2026)

- **Favoritos:** marcar/desmarcar registros, filtrar somente favoritos e destacar no topo. A preferência de favorito é parte do registro cifrado (campo `favorite` opcional); registros antigos continuam compatíveis.
- **Projetos:** filtro por projeto cadastrado ou legado (`account`), incluindo "Sem projeto". O nome nunca sai do navegador em texto simples.
- **Ações em lote:** seleção explícita, selecionar registros filtrados, mover para outro projeto ou remover o projeto, e excluir em lote mediante confirmação. Operações gravadas individualmente pela API existente; se uma falhar, o restante é preservado e o erro é informado.
- **Configuração:** categoria própria para parâmetros ENV como nomes de banco, cache e toggles; categoria "Nota segura" continua válida em registros antigos. O importador classifica novos parâmetros, sem reclassificar registros existentes sem consentimento.
- **Compatibilidade:** MongoDB, API, criptografia AES-GCM, backup v1 e preferências de visualização permanecem inalterados. Novos campos ficam dentro dos registros cifrados.
- **Validação:** ver `docs/VALIDATION.md`; compilação Next.js completa pendente do CI.

# Drilemoz Vault 0.7.0 — registros compactos e painel rápido

A versão 0.7.0 reduz o espaço dos registros no celular: **linhas compactas por serviço**, seções que expandem/recolhem e nomes longos que podem quebrar linha em vez de serem cortados com reticências. Inicialmente, o primeiro serviço fica aberto; na busca ou após aplicar filtros, os serviços correspondentes se abrem, exceto os recolhidos explicitamente pelo usuário.

Toque em qualquer registro para abrir um **painel rápido** com valor oculto por padrão e ações **Mostrar, Copiar, Editar e Excluir**. O editor completo só aparece ao escolher Editar. Cartões e Tabela continuam disponíveis em **Configurações → Visualização dos registros**, com a opção **Compacta**. Preferências permanecem cifradas e salvas em `vault_settings`; novos cofres usam Compacta, e no celular cartões salvos antes da 0.7.0 serão apresentados em Compacta até uma escolha explícita do usuário. Uma escolha explícita por Cartões/Tabela prevalece também no celular.

**Compatibilidade:** não há migração de coleções, contas, registros ou backup. A preferência v1 suporta `view: compact` e um `viewSelection: explicit` opcional. Backups antigos com Cartões ou Tabela continuam válidos; versões anteriores a 0.7.0 não conseguem validar a preferência `compact` se você voltar para um deploy antigo, embora os registros cifrados não sejam alterados. A recuperação e a importação ENV continuam funcionando.

Validações locais e pendências em `docs/VALIDATION.md`. O projeto ainda depende do typecheck, build Next.js e teste em dispositivo real no CI.

---

## Histórico anterior

# Drilemoz Vault 0.6.0 — interface compacta e importação inteligente

A tela inicial agora privilegia **Meus registros**, busca e filtros. Há botões **Novo** e **Importar ENV**; a engrenagem no cabeçalho abre **Configurações**, ao lado de **Bloquear**. A frase promocional, o selo “Cofre pessoal” e o painel extenso de navegação foram removidos. Backup/restauração e informações das coleções agora estão em **Configurações**, sendo a estrutura exibida na seção Avançado.

**Novo registro** mantém título/categoria, serviço e projeto opcionais, valor protegido com botões **Mostrar/Ocultar** e **Copiar** no próprio campo e observações recolhidas. A URL não aparece para novos registros, mas URLs de registros antigos são preservadas. Registros existentes continuam decifráveis sem migração do banco.

**Importar ENV** (na tela principal) aceita arquivo de texto ou texto colado, com `NOME=valor`, aspas, comentários e `export`. O parser reconhece grupos conhecidos como MongoDB, GitHub, Cloudflare/R2, **Cloudinary** (separado de Cloudflare), Vercel, Gemini, OpenRouter, Render, API Ninjas e API Football. Chaves desconhecidas ficam em “Outros”, com serviço e categoria editáveis. Uma variável selecionada vira **um registro cifrado**; a prévia mostra nomes/grupos e nunca valores. Um nome repetido no mesmo projeto é ignorado, sem sobrescrever. O projeto pode ser sugerido pelo cabeçalho `# Projeto:` ou `# Nome — backup ...` e corrigido pelo usuário.

O arquivo é lido **exclusivamente no navegador**, limitado a **128 KiB e 150 variáveis**; não há upload do arquivo original. Os valores selecionados são cifrados individualmente pelo código já existente, antes da API gravar no MongoDB. O limite geral continua em **500 registros por cofre**. O banco usa as coleções atuais e o backup JSON v1 permanece compatível.

**Instalação inicial:** permanece uma tela com usuário/senha única, usando `MONGODB_URI`, `MONGODB_DB` e `SESSION_SECRET` configuradas previamente na Vercel. Não é necessário outro token para criar a conta. O cofre não é um gerenciador de senhas auditado: valide a infraestrutura e mantenha backups independentes antes de usar credenciais reais.

**Validação:** testes locais e verificações de código estão em `docs/VALIDATION.md`; o typecheck completo e `npm run build` ainda precisam passar pelo CI se dependências não estiverem disponíveis localmente.

---

## Histórico de versões anteriores

### 0.5.0 — instalação em uma tela

**Primeira instalação:** informe somente usuário e uma senha única (10 a 256 caracteres) e toque em **Instalar e criar conta**. O site usa a conexão `MONGODB_URI` / `MONGODB_DB` já disponibilizada ao servidor pela Vercel, prepara automaticamente `users`, `entries`, `vault_settings` e índices, cria a conta e **só então** mostra o código de recuperação. Não existe token Vercel nem `VAULT_SETUP_TOKEN` no cadastro; não é necessário passar por cinco etapas ou solicitar deploy durante a criação da conta. A ação **Entrar no cofre** aparece após guardar o código. Bancos com documentos preexistentes nas coleções do Vault não são substituídos. Contas existentes são preservadas; a instalação só pode ocorrer se `users/owner` não existir.

**Configuração única do servidor:** `MONGODB_URI`, `MONGODB_DB`, `SESSION_SECRET` precisam existir nas variáveis de Produção do projeto. A URL e a senha do banco não são gravadas no próprio MongoDB nem no navegador. Caso o site não conecte, a página mostra quais nomes de variáveis conferir, sem coletar token por outra tela. Alterações de ENV na Vercel só valem para novos deploys.

**Limitação importante da instalação simplificada:** sem autenticação de instalação, o primeiro visitante de um site público ainda vazio pode criar a conta administradora. Instale imediatamente após publicar, mantendo o endereço restrito por controles da hospedagem enquanto não houver usuário; depois que o documento único `users/owner` existir, a criação de novos administradores é bloqueada. Não permita dados reais num site vazio público. Para implantação pública segura, é necessário proteger a instalação por uma medida externa ou opção de ativação autenticada. Senhas, hash e registros não se tornam públicos por isso, mas a primeira reivindicação é sensível.

**Validação:** os testes locais e a verificação estrutural são relatados em `docs/VALIDATION.md`; a execução `npm run typecheck`, `npm run build` e o teste em Vercel/Atlas continuam exigidos antes de considerar a implantação validada.

---

# Histórico — Drilemoz Vault 0.4.4 (fluxo anterior)

Portal pessoal de credenciais em desenvolvimento, responsivo, feito em **Next.js 16.4.5 + React 19 + TypeScript**. Usa **MongoDB Atlas** para armazenar somente registros cifrados e envelopes de chaves. Permite acessar o cofre sem SMS, e-mail ou celular original.

> ⚠️ **NÃO É UM GERENCIADOR DE SENHAS AUDITADO.** Ainda use credenciais fictícias até que a auditoria e os testes de segurança sejam concluídos. Proteção contra invasões ainda requer revisão de dependências, infraestrutura, testes autenticados, políticas de acesso e pentest independente. Repositório privado e criptografia não garantem imunidade a ataques.

## 0.4.4 — ativação simplificada (04/11/2026)

O cadastro exige **usuário + uma senha** e o código de recuperação offline. O segundo token `VAULT_SETUP_TOKEN` não é mais necessário para novas instalações. A instalação guiada valida seu acesso ao projeto por meio do token temporário da Vercel e grava uma autorização de curta duração em cookie HttpOnly, SameSite Strict, protegido por HMAC com `SESSION_SECRET` e limitado ao projeto; o cookie **não contém o token da Vercel**. Após o redeploy, o mesmo navegador reconhece a autorização por até 48 horas. Após criar a conta, a autorização de instalação é invalidada pelo encerramento do fluxo e o cookie é apagado.

**Quem iniciou pela 0.4.3:** depois de instalar a atualização, informe apenas o **token temporário da Vercel** na seção de autorização do cadastro. Não refaça o cluster, as coleções nem a instalação. Se o servidor ainda não recebeu `SESSION_SECRET`, a própria autorização tenta cadastrá-lo na Vercel, e então exige novo deploy. O código de recuperação só é gerado **após** o servidor confirmar a autorização. Se o cookie expirar ou o navegador mudar, reautorize com o token Vercel. Tokens de versões anteriores que ainda existam em `VAULT_SETUP_TOKEN` ficam sem uso e podem ser removidos manualmente após confirmar a instalação.

## 0.4.3 — senha única, cadastro e acesso simplificados (04/11/2026)

Desde a 0.4.4, o cadastro pede **uma só senha**, de 10 a 256 caracteres, além do usuário (o token de ativação separado foi eliminado). A senha permite fazer login e desbloquear automaticamente o cofre; ela é enviada por HTTPS para autenticação no servidor (que guarda somente um hash com scrypt) e também usada no navegador com PBKDF2 e salt distinto para abrir a chave criptográfica. A criptografia AES-256-GCM dos dados e o backup v1 continuam iguais.

Na recuperação, o código offline permite trocar essa única senha sem recifrar os registros: o navegador reembrulha a chave localmente, e a API altera o hash e o envelope na mesma atualização. Contas antigas com duas senhas distintas continuam usando o desbloqueio legado e podem ser unificadas pelo fluxo de recuperação. A senha nunca é escrita em ENV, banco de dados em claro, localStorage ou logs. O código de recuperação continua necessário para recuperar uma senha esquecida, sem e-mail ou telefone.

## 0.4.2 — criação da conta mais clara (04/11/2026)

Na etapa **Criar conta**, a **senha única de acesso** mostra contador de caracteres e botão **Mostrar/Ocultar**. Os campos continuam ocultos por padrão, sem gravação em armazenamento local, logs ou URL. Mostrar um segredo o torna visível na tela; evite capturas e use o recurso somente em lugar privado.

As duas senhas agora aceitam **10 caracteres como mínimo**, em vez de 12 (login) e 14 (cofre). **Dez não é um limite máximo**: o limite superior de cadastro é 256 caracteres, para não proibir senhas mais fortes. A regra foi alinhada no formulário, no backend (`goodPassword`), na criptografia (`createVault`) e na recuperação da senha de login. Contagens refletem o comprimento utilizado na validação JavaScript. Senhas já existentes, hashes, chaves e backups mantêm compatibilidade; nenhuma migração é necessária. Prefira uma senha longa, única e não reutilizada; esta redução de mínimo é uma escolha de usabilidade e não substitui auditoria.

## 0.4.1 — importação ENV e preenchimento facilitado (04/11/2026)

Na **etapa 1 — Token Vercel**, o campo possui botões **Colar**, **Limpar** e **Mostrar/Ocultar**. O token fica oculto por padrão; mostrar o valor expõe o conteúdo na tela enquanto a ação estiver ativa. O botão Colar usa a API de área de transferência do navegador (HTTPS). Se a permissão for negada, toque e segure no campo para colar manualmente. A limpeza altera somente o formulário atual, sem revogar o token na Vercel.

Na **etapa 2 — MongoDB**, o campo `MONGODB_URI` possui as mesmas ações e o botão **Importar ENV**. O importador aceita `.env`, `.env.txt` e arquivos de texto equivalentes, limitado a **128 KiB**. Lê comentários, pares `NOME=valor`, aspas e prefixo `export`. Aproveita **somente** `MONGODB_URI` e, quando presente, `MONGODB_DB`; ignora `MONGODB_USERNAME` e `MONGODB_PASSWORD` separados porque a URI já contém as credenciais. Não envia o arquivo ao servidor, não registra conteúdo em logs e não apresenta valores secretos no aviso. Pergunta antes de substituir campos já preenchidos e exige testar a conexão antes de continuar.

Exemplo de arquivo **fictício**, sem senha real:

```dotenv
MONGODB_URI="mongodb+srv://USUARIO_EXEMPLO:SENHA_FICTICIA@cluster.exemplo.mongodb.net/?retryWrites=true&w=majority"
MONGODB_DB="drilemoz_vault"
```

Para salvar de fato a configuração, o usuário ainda precisa concluir o assistente e autorizar o envio das variáveis à Vercel. **Não publique arquivos `.env` no GitHub nem compartilhe capturas com valores mostrados.** A mudança não altera as coleções, o formato dos backups ou a criptografia dos registros.

## 0.4.0 — configuração pelo próprio portal (04/11/2026)

A instalação é dividida em **cinco etapas** e cada tela contém ajuda acessível pelo navegador:

1. **Vercel:** obtenha um token em [vercel.com/account/tokens](https://vercel.com/account/tokens) → **Create Token**. Nome sugerido: `Drilemoz Vault - instalação`. Selecione o escopo que inclui o projeto, escolha expiração curta quando oferecida, copie uma única vez e cole no portal. **Este NÃO é um token GitHub.** Revogue-o no painel depois de terminar. O servidor verifica o acesso ao **VERCEL_PROJECT_ID da implantação atual** antes de iniciar qualquer alteração.
2. **MongoDB Atlas:** entre em [cloud.mongodb.com](https://cloud.mongodb.com), abra o cluster → **Connect → Drivers → Node.js** e obtenha `mongodb+srv://...`. O usuário deve ter `readWrite` no banco escolhido (configuração em **Database Access**). Em **Network Access**, autorize apenas origens apropriadas — não abra acesso amplo para resolver erro. Troque senhas expostas anteriormente.
3. **Banco:** após testar a URI, o assistente tenta listar **somente bases de dados autorizadas**. Se o Atlas não permitir a listagem, continua possível informar `drilemoz_vault` manualmente. O nome `admin`, `config`, `local` e `test` é recusado. O assistente só cria no banco escolhido as coleções `users`, `entries`, `vault_settings`; cria índices úteis e **nunca exclui coleções ou dados**. Recusa coleções do Vault já preenchidas.
4. **Salvar infraestrutura:** a Vercel recebe `MONGODB_URI` como Secret, `MONGODB_DB` como Config e `SESSION_SECRET` quando ausente. São valores **exclusivos de Production** e a URI não é armazenada no MongoDB. O navegador recebe uma autorização temporária de instalação, sem outro token visível.
5. **Publicar e ativar:** o portal permite **solicitar** um novo deploy de Produção, mas é preciso conferir `READY`. Se falhar, use **Deployments → Redeploy**. Depois, no mesmo navegador, crie o usuário, a senha única e o código de recuperação. Não é preciso digitar outro token; se a autorização tiver expirado, reautorize com um token da Vercel.

**Importante:** a ativação automática não consegue criar ou pagar pelo cluster Atlas, editar as regras de IP ou garantir que a Vercel aplicou as novas ENV. O pedido de deploy não comprova funcionamento. Se o deploy falhar, nenhuma credencial será inserida no GitHub e os dados existentes no Atlas não serão apagados. Não reutilize o mesmo token de Vercel para operação contínua.

**Segurança:** o formulário de configuração é exposto publicamente até a criação do administrador, mas exige autorização do proprietário do projeto para operações de bootstrap. É necessário WAF/limitação de abuso, revisão de frontend e auditoria antes de guardar dados reais.

## 0.3.0 — Instalação guiada pelo próprio site

Agora é possível configurar a conexão **pelo navegador**, em um assistente para a primeira instalação e para o caso de falha de conexão anterior. Nenhum arquivo `.env` é salvo no repositório nem no MongoDB.

1. Publique o Next.js em um **projeto Vercel pessoal**. Nas configurações de ENV, ative **Automatically expose System Environment Variables**, de modo que a função receba `VERCEL_PROJECT_ID`; gere um novo deploy de Produção. Sem essa variável, o assistente apenas orienta como habilitá-la. Se estiver usando equipe Vercel, o backend também consulta `VERCEL_ORG_ID` quando disponível.
2. No portal, abra **Configurar conexão pelo site**. Informe um **Access Token Vercel de curta duração** com permissão sobre o projeto implantado. O token é utilizado somente para a chamada atual à API e não é gravado em cookies, banco, navegador ou ZIP. Revogue-o após a instalação.
3. Informe `MONGODB_URI` obtida em Atlas → Connect → Drivers e `MONGODB_DB`. Por segurança, o assistente aceita somente `mongodb+srv://...@*.mongodb.net/` com credenciais válidas, TLS não desabilitado e banco lógico com nome validado. O backend testa conexão e recusa sobrescrever uma base que já possui administrador.
4. Em **Gravar na Vercel**, a API cadastra `MONGODB_URI` (Secret), `MONGODB_DB` (Config) e `SESSION_SECRET` se faltar, somente em **Production**. A URI permanece **fora do MongoDB** para evitar a dependência circular.
5. O navegador recebe uma autorização temporária (cookie HttpOnly). Faça **Redeploy Production** e aguarde `READY`. Não existe mais um token de ativação separado para copiar.
6. Reabra o site **no mesmo navegador**: após a conexão, crie usuário, uma senha de acesso e o código de recuperação offline. Caso a autorização tenha expirado, use novamente apenas um token temporário da Vercel. As configurações comuns (tema, projetos, visualização) permanecem no MongoDB em `vault_settings`, cifradas no navegador.

**Limites:** este assistente não configura automaticamente a lista de IPs permitidos no Atlas, não descobre senhas, não cria o cluster e não torna a hospedagem gratuita imune a ataques. Vercel Hobby tem saída de rede sem IP estável garantido. Se o Atlas não permitir a conexão, o teste falhará; não libere `0.0.0.0/0` como solução permanente para um cofre de credenciais. Se o cofre já contém um administrador, a reinstalação é bloqueada; mudanças de infraestrutura devem ser feitas pelos controles administrativos da Vercel.

**Segurança:** só digite tokens e credenciais no endereço HTTPS exato do seu projeto e em um dispositivo confiável. Um site ou JavaScript comprometido pode roubar um token Vercel digitado na interface. Nenhuma credencial fornecida como exemplo foi embutida no projeto.

## 0.2.2 — diagnóstico seguro de falhas do Atlas (03/11/2026)

- A tela **Serviço indisponível** agora mostra um identificador de diagnóstico quando `/api/status` retorna 503, junto a um checklist de configuração da Vercel/Atlas.
- Os logs das funções da Vercel registram apenas `[vault-status] reference=... category=...`. Não são registradas URI, credenciais, hostnames, mensagens nem stacks do MongoDB.
- Categorias internas: `MONGODB_ENV_MISSING`, `MONGODB_URI_FORMAT`, `MONGODB_AUTH`, `MONGODB_CONNECTIVITY` e `MONGODB_UNCLASSIFIED`. **Conectividade não prova que o IP seja a causa**; inclui DNS, firewall, cluster offline e outras falhas.
- A API pública devolve somente a mensagem genérica e um código aleatório para correlação com logs. A classificação é restrita aos logs do servidor.
- Nenhuma alteração na conexão criptográfica, coleções ou valores de Secrets. A correção **não libera IPs nem corrige credenciais automaticamente**; o administrador deve investigar e ajustar o ambiente.
- A validação final requer `npm run typecheck`, `npm test`, `npm audit` e `npm run build` no CI, além da conexão real na Vercel.

### Como resolver a tela Serviço indisponível

1. No **Meu Vercel → Projeto → Variáveis de ambiente**, confira se `MONGODB_URI` (Secret) e `MONGODB_DB` (Config) existem em **Production**. Sem essas duas variáveis, `/api/status` não consegue consultar a coleção `users`. `SESSION_SECRET` continua necessário para login e autorização, mas não é a primeira consulta da tela. `VAULT_SETUP_TOKEN` é legado e não é mais exigido.
2. Após cadastrar ou editar as ENV, execute **um novo deploy** de produção; alterações não são aplicadas retroativamente ao deploy já em execução.
3. No Atlas, confirme que o cluster está ativo, que o usuário de banco tem permissão no banco escolhido, que a senha na URI é a atual e que o servidor tem acesso de rede permitido. **Não** autorize `0.0.0.0/0` como atalho permanente para um cofre.
4. No painel Vercel, abra **Logs** do deploy de produção e procure o identificador exibido na tela em linhas que começam com `[vault-status]`. A categoria ajuda a separar ENV, formato, autenticação e conectividade sem expor credenciais.
5. Teste novamente. Se o erro persistir, compartilhe somente a **categoria e referência** do log, nunca a URI ou a senha.

## Correção 0.2.1 — integração das configurações online (workflow 3)

- Corrigidas as referências a `loadSettings` e `saveSettings` na página principal: a API `/api/settings` passa a ser chamada para carregar e salvar as preferências cifradas.
- Na ausência de um documento `vault_settings`, o painel usa os valores padrão **sem sobrescrever o banco**. Ao salvar, a interface aguarda a confirmação da API antes de alterar o estado local.
- Se a leitura ou descriptografia falhar, o salvamento fica desabilitado até um novo desbloqueio, evitando substituir preferências antigas por valores padrão.
- Não muda MongoDB, formato dos registros, envelopamento da chave, recuperação ou variáveis da Vercel. Nenhuma migração necessária.
- Os logs do workflow 3 confirmam `npm install` e dois erros TS2552 no `typecheck`; as etapas posteriores não foram executadas. Esta correção precisa ser validada pelo próximo GitHub Actions.

## Novo na 0.2.0 — painel de administração online

O projeto agora tem três áreas dentro do cofre desbloqueado: **Registros**, **Configurações** e **Estrutura dos dados**. A área Configurações permite salvar no MongoDB, sem redeploy, as preferências de tema (preto/claro/sistema), modo de exibição (cartões/tabela), bloqueio por inatividade (1, 5, 10, 15 ou 30 minutos) e lista de nomes de projetos.

- As configurações são cifradas com AES-256-GCM no navegador antes da escrita em `vault_settings`; não são legíveis nem pesquisáveis no MongoDB. O backend guarda apenas IV, texto cifrado, ID e data de alteração.
- Os projetos de organização são sugeridos no editor de registros, mas todos os nomes e dados do item continuam cifrados em `entries`.
- A nova aba Estrutura dos dados documenta `users`, `entries` e `vault_settings`. **Não** oferece terminal MongoDB ou acesso irrestrito ao banco.
- O backup JSON v1 passa a trazer opcionalmente o documento cifrado de configuração. Na restauração, o sistema pergunta separadamente se deseja substituir as preferências online. Backups antigos sem essa informação continuam válidos.
- Para instalar em outro aparelho, faça login e desbloqueie o cofre; as configurações online são carregadas após a abertura da chave. Não usamos `localStorage` para senhas nem para dados secretos.

**Limite técnico:** não é possível guardar **tudo** dentro do MongoDB sem um segredo de inicialização. `MONGODB_URI`, `MONGODB_DB` e `SESSION_SECRET` permanecem no backend da Vercel. `VAULT_SETUP_TOKEN` não é exigido nas novas instalações. Não existe uma tela que revele essas chaves.

## Correção 0.1.1 (workflow 1)

- Os validadores `goodPassword`, `goodUsername` e `validVerifier` agora usam *type predicates* e validam dados desconhecidos antes de serem tratados como `string` nas rotas de cadastro, login e recuperação.
- `scrypt` usa o callback tipado do Node.js, mantendo os parâmetros `N=32768`, `r=8`, `p=3` e `maxmem=256 MiB`; não há mudança deliberada de formato de senha armazenada.
- Corrigidos os 7 erros de TypeScript identificados no workflow 1; a correção ainda aguarda confirmação de `npm run typecheck` completo no CI.

## Recursos implementados

- Instalação atual em uma tela, com usuário e senha única; versões antigas usavam token temporário da Vercel.
- Login por nome/senha sem depender de e-mail/telefone. Senha de autenticação armazenada no servidor com `scrypt` e salt; cookies de sessão HTTP-only, SameSite Strict, assinatura HMAC e expiração de 8 horas.
- A senha única é enviada por HTTPS para autenticação; o servidor guarda apenas hash scrypt e salt. Separadamente, o navegador deriva a chave via PBKDF2-HMAC-SHA256 (600.000 iterações e salt distinto), e cifra registros com AES-256-GCM e IV novo em cada alteração.
- Código de recuperação de 256 bits criado no navegador, guardado fora do celular. Pode redefinir a senha **de login** e desbloquear o cofre com a chave de recuperação, sem transmitir o código em claro ao servidor (envia apenas verificador derivado).
- Cadastro, pesquisa, edição e exclusão de APIs, logins, tokens e notas — título, categoria, URL, conta e texto também ficam cifrados no MongoDB.
- Backups JSON cifrados, restauração na mesma conta/chave e arquivo `tools/recuperar-offline.html` que abre o backup **sem servidor** usando sua senha de acesso ou código de recuperação.
- Interface mobile-first com temas preto/claro/sistema, painel de configurações online cifradas e nenhuma telemetria própria.
- No máximo 500 registros no limite de aplicação atual, independente do espaço total do plano Atlas.

## Preparar o GitHub e a Vercel

1. Extraia o ZIP no computador ou no Termux e **envie os arquivos internos à raiz** do repositório GitHub privado já ligado à Vercel. Não publique o ZIP inteiro como arquivo do repositório. Não sobrescreva trabalho existente sem conferir o estado atual.
2. Na Vercel, selecione **Next.js**, Node.js 22, Root Directory na raiz do repositório. O Vercel deve instalar as dependências com `npm install` e executar `npm run build`.
3. No **Meu Vercel → Projeto → Variáveis de ambiente**, cadastre as três entradas abaixo para **Produção** se não usar a instalação guiada. Seus valores reais não pertencem ao repositório:

| Variável | Tipo | Como obter |
|---|---|---|
| `MONGODB_URI` | **Secret** | MongoDB Atlas → Cluster → Connect → Drivers → Node.js; substitua a senha do usuário da base na URI. |
| `MONGODB_DB` | Config | `drilemoz_vault` |
| `SESSION_SECRET` | **Secret** | Gere uma string aleatória forte de 32+ caracteres; exclusiva do projeto. |

Você pode gerar um valor aleatório de 32 bytes com **Node.js/Termux**:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Execute apenas para gerar `SESSION_SECRET`, quando a instalação guiada não o cadastrar automaticamente. Não publique o resultado aqui ou no GitHub.

4. Em **MongoDB Atlas**, use usuário dedicado com permissão `readWrite` somente no banco `drilemoz_vault`. A conexão utiliza TLS. Configure o acesso de rede conforme sua arquitetura e não suponha que liberar o banco para qualquer IP é isolamento.
5. Faça um deploy. Na primeira criação da conta, autorize com o token da Vercel se necessário, escolha usuário e senha de acesso e guarde o código de recuperação antes de ativar. O segundo token de ativação não existe mais.
6. Cadastre somente exemplos falsos. Exporte um backup, feche a sessão e teste a recuperação usando outra janela do navegador e o arquivo offline.

### Testar localmente

```bash
cp .env.example .env.local
# edite .env.local com valores de DESENVOLVIMENTO (nunca envie ao GitHub)
npm install
npm run dev
# Abra http://localhost:3000
```

O sistema não oferece um modo "banco falso": ele requer um MongoDB configurado. A inicialização mostra um erro controlado se o servidor não conseguir conectar ao banco.

### Repositório Git

A estrutura foi pensada para o projeto `drilemozvault` já citado na conversa. Não criei nem alterei um repositório remoto ou projeto Vercel. O campo **Framework** do Meu Vercel deve ser **Next.js**; a opção **Diretório raiz** normalmente fica em branco se a pasta `src/` estiver na raiz da cópia enviada.

## Como recuperar com zero celular e zero e-mail

- Para abrir o site em outro aparelho, lembre seu nome de usuário e sua senha de acesso.
- Se esquecer sua senha de acesso, use o **código de recuperação impresso** para redefini-la; a nova senha permitirá login e desbloqueio.
- Se Vercel, GitHub ou MongoDB estiverem indisponíveis, abra **`tools/recuperar-offline.html`** em outro dispositivo confiável e selecione o arquivo `*.vault-backup.json`, junto da senha de acesso **ou** do código de recuperação. O HTML não faz chamadas de rede.
- Se perder simultaneamente o backup e acesso às contas de hospedagem, ou se perder senha de acesso **e** código de recuperação, não há garantia de recuperação. Guardar o código em papel não substitui backups cifrados.

## Segurança e limites antes da produção

- **Ainda não use senhas reais sem auditoria independente.** A Vercel Hobby pode ter IPs de saída dinâmicos, e o Atlas Free depende de lista de IPs para acesso. Abrir `0.0.0.0/0` pode facilitar testes, mas **não é isolamento de rede** e não é uma configuração adequada para um cofre de produção. Decidir a infraestrutura vem antes do uso real.
- Uma invasão no código frontend ou na Vercel pode trocar o JavaScript servido e capturar segredos ao serem digitados. Criptografia de dados no banco não impede isso.
- A senha única é transmitida por HTTPS para autenticação; a mesma senha é processada separadamente no navegador para derivar a chave de descriptografia. O servidor guarda apenas hash scrypt e um envelope cifrado.
- O backup é criptografado, porém o arquivo pode ser apagado/perdido; mantenha cópias em mídias diferentes e teste a recuperação.
- A redefinição da senha pelo código de recuperação atualiza o hash de autenticação e o envelope do cofre no mesmo registro, sem alterar os dados cifrados. Uma troca de senha sem código de recuperação ainda não está disponível.
- WAF, restrição IP de produção, auditoria externa, lockfile e testes de infraestrutura ainda faltam. Veja [docs/SECURITY.md](docs/SECURITY.md).

## Verificação

```bash
npm run typecheck
npm test
npm run verify:files
npm run build
npm audit --audit-level=high
```

O ambiente de geração da entrega tinha Node.js/TypeScript, mas sem acesso ao registro npm. Assim, foi possível validar a implementação de criptografia com testes automatizados e a integridade dos arquivos, **não** instalar dependências, executar o build Next.js, ou provar o funcionamento real do MongoDB e da Vercel. O workflow de CI inclui esses passos. Veja [docs/VALIDATION.md](docs/VALIDATION.md).

## Versão

**0.2.2** — diagnóstico seguro de falhas na inicialização; preserva a administração online e o protocolo de criptografia anterior. Aumentar o versionamento a cada entrega. O projeto é separado do aplicativo Android Meu Vercel. Não há relação oficial com a MongoDB ou Vercel.

## Organização do MongoDB

- `users`: um documento de identificação, autenticação e envelope de recuperação; senha de login nunca armazenada diretamente.
- `entries`: um documento cifrado por credencial; o servidor não vê títulos, URLs nem valores.
- `vault_settings`: um documento cifrado com preferências e projetos pessoais.

Consulte [docs/DATA_MODEL.md](docs/DATA_MODEL.md) para os tipos e limites exatos. No plano gratuito, essas coleções são criadas automaticamente na primeira escrita; o painel não tenta administrar usuários ou alterar a infraestrutura do Atlas.
