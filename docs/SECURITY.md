# 0.13.1 — Correção de compilação sem alteração de permissões

A tipagem explícita `UserRecord` corrige TS2769 na checagem transacional do administrador. Continua sendo obrigatório autenticar e confirmar manualmente a ação, e os testes simulados não acessam a instalação real. Nenhuma credencial real é usada.

---

# 0.13.0 — Proteção do reinício total

A ação destrutiva só é exposta na interface com cofre desbloqueado e exige sessão administrativa válida no backend. O diálogo explicita perda definitiva e tem somente Cancelar e Sim. A rota exige método POST com JSON `{ "confirmReset": true }`, cabeçalho Origin de mesma origem, cookie de sessão e versão da sessão conferida na transação. Não há reset por GET nem por implantação.

A transação apaga documentos das coleções `users`, `entries` e `vault_settings`, mas não outros bancos, outras coleções ou ENV. Se a transação for rejeitada pelo MongoDB, o reset falha sem exclusão parcial. A sessão é invalidada após êxito e a página recarrega, removendo a chave de criptografia mantida em memória. É necessário backup prévio para recuperar conteúdo depois.

---

# 0.12.0 — Controles compactos e instalação de teste

A interface de busca/filtros mudou apenas no frontend; filtros continuam locais sobre registros já descriptografados. Não são criadas coleções, permissões novas ou endpoints para pesquisa. Roteiro de segunda implantação segura em `docs/TESTE_INSTALACAO_ZERO.md`; `MONGODB_DB` precisa apontar exclusivamente para o banco vazio de teste.

---

## Marca pública e upload de imagem — 0.11.0

Nome, descrição, cor, logotipo e ícone são públicos. Imagens contendo chaves, senhas ou dados privados ficarão expostas no cabeçalho/favicon, portanto não devem ser usadas. Não são aceitas URLs externas nem SVG arbitrário. O navegador reduz e reencoda a imagem e a API autenticada valida Base64, MIME, assinatura PNG/WebP, dimensões e limite (64 KB por imagem); o servidor serve somente `image/png`/`image/webp`, com `nosniff`, `no-store` e CSP restritiva. Isso não substitui auditoria de segurança completa ou verificação de todos os conteúdos binários malformados. As preferências pessoais continuam cifradas no MongoDB; tema claro é apenas padrão de interface.

## 0.10.0 — marca personalizada e separação por instalação

Cada hospedagem tem sua conta administradora única e seu banco de dados; o software pode ser reutilizado por outras pessoas em instâncias independentes. Nome e descrição são públicos, mas só a sessão autenticada os altera. O fluxo de criação inicial continua de primeira reivindicação: não deixe uma implantação vazia publicamente acessível durante a instalação. Nenhuma mudança no esquema de criptografia ou recuperação legado.

## 0.9.0 — limites e segurança dos pacotes ENV

- A importação ocorre somente na memória do navegador desbloqueado. A prévia não mostra valores; o parser não interpola comandos nem executa código. O banco recebe exclusivamente registros AES-GCM existentes.
- Substituição de duplicatas depende de três ações humanas: habilitar substituição, selecionar as variáveis desejadas e confirmar. Alterações parciais são informadas, sem repetição automática.
- Pacotes ENV são cifrados integralmente. O painel permite revelar ou copiar **um valor por vez**; o editor inicia com cada valor oculto. O conteúdo do arquivo não é armazenado em logs nem em armazenamento persistente do navegador.
- Um arquivo ENV pode conter credenciais antigas ou expostas. Revogue/rotacione valores comprometidos antes de utilizá-los para algo importante. Evite enviar arquivos contendo senhas ao suporte ou colocá-los em repositórios.

## 0.8.0 — segurança das ações em lote

Ações em lote não exportam texto claro e exigem confirmação de exclusão e movimentação. Cada modificação usa a API existente com documento cifrado individual; operações parcialmente concluídas não são repetidas automaticamente. Favoritos, categorias e projetos continuam dentro dos registros cifrados.

## 0.7.0 — apresentação local de registros

- Recolher grupos modifica apenas a interface: não exclui nem altera registros cifrados. Agrupamento e pesquisa ocorrem no navegador desbloqueado.
- A tela de detalhes oculta o valor por padrão e só renderiza seu conteúdo em texto quando o usuário toca **Mostrar**. A ação **Copiar** escreve na área de transferência, sujeita à segurança do dispositivo.
- O editor anterior continua sendo usado para salvar ou excluir, e nenhuma nova rota de API, coleção, persistência local de segredos ou dependência foi introduzida.

## 0.6.0 — importação de segredos no navegador

- O importador lê arquivos/texto ENV somente na página desbloqueada, sem enviar o arquivo integral ao backend; após analisar texto colado, limpa o editor de entrada. A prévia não exibe nenhum valor secreto.
- O usuário confirma quais chaves registrar. Apenas os registros selecionados são cifrados com a chave já desbloqueada (AES-GCM) e enviados um a um à API de entradas. O frontend mantém os valores em memória enquanto o modal está aberto; fechar/atualizar a página descarta esse estado.
- Limites: 128 KiB por fonte, 150 variáveis por importação e 500 itens por cofre. Linhas malformadas e duplicatas são ignoradas com contagens, sem repetir valores nos avisos.
- O parser não executa comandos, não expande variáveis e não lê URLs listadas no arquivo. Serviços desconhecidos ficam no grupo “Outros”, permitindo correção manual.
- Importação parcial pode ocorrer se houver falha de rede. A lista é recarregada para detectar itens já gravados; nunca sobrescrever um registro por engano.
- A área de transferência e arquivos origem continuam sob responsabilidade do dispositivo. Credenciais já expostas fora do cofre precisam ser substituídas no provedor; a importação não as revoga.

## 0.5.0 — primeira instalação simplificada

O sistema não pede token na ativação. Assim que o banco estiver acessível e não existir `users/owner`, um visitante que conseguir fazer requisições de mesma origem poderá cadastrar a primeira conta. Essa escolha **não protege uma implantação pública ainda vazia contra apropriação**. Mantenha a implantação privada/restrita até o registro do administrador, não divulgue o link antes de concluir a ativação e considere uma opção de proteção externa na hospedagem. A unicidade do `_id` impede a criação de uma segunda conta, mas não autentica quem foi o primeiro usuário.

As ENV de infraestrutura continuam no servidor, separadas do MongoDB. A tela pública não expõe a URI. `SESSION_SECRET` deve ter pelo menos 32 caracteres antes da instalação. O código de recuperação só é mostrado após o retorno positivo do servidor, e deve ser guardado pelo proprietário. A sessão e o banco não são alterados em um resultado de erro de validação.

# Segurança e modelo de ameaças — Drilemoz Vault

## 0.4.4 — autorização temporária para criar a primeira conta

- O fluxo de primeira instalação requer **apenas a autorização Vercel**. Após verificar o token via API oficial para o projeto implantado, o backend emite um cookie de instalação `HttpOnly`, `SameSite=Strict`, `Secure` em produção, HMAC-SHA256 com `SESSION_SECRET`, escopo do projeto e duração máxima de 48 horas. O cookie **não** contém token Vercel, URI do Atlas, senha nem dados da chave de recuperação. O navegador não tem acesso via JavaScript ao cookie.
- O cookie é emitido após salvar as ENV ou mediante reautorização com token Vercel em uma instalação já preparada. A API de cadastro exige cookie válido e impede segunda conta pelo `_id: owner`. O cookie é apagado depois da criação da conta. A tela verifica a autorização antes de gerar a chave de recuperação.
- `VAULT_SETUP_TOKEN` deixou de ser necessário. Valores legados podem permanecer na Vercel sem serem usados pela aplicação; não são apagados automaticamente. Se o navegador perder o cookie, o administrador poderá reautorizar com o token da Vercel; não existe cadastro público.
- `SESSION_SECRET` ainda é obrigatório para assinar sessões e autorização. Se estiver ausente em um deploy antigo, a reautorização tenta cadastrá-lo pela API da Vercel e exige novo deploy antes de prosseguir.
- **Limites:** a autorização não dispensa o cuidado com token Vercel digitado em site confiável, HTTPS, controles de abuso/rate limiting e auditoria independente. O cookie temporário permite ativação em seu navegador por até 48 horas enquanto não houver administrador.

## Modelo anterior e proteções mantidas

A v0.2.0 adiciona preferências e projetos cifrados com a mesma chave do cofre. Mantém o protocolo de criptografia e a autenticação existentes. Isso **não** constitui auditoria de segurança.

## Garantias projetadas (ainda não auditadas)

1. O cadastro inicial exige autorização temporária já validada pela Vercel (0.4.4) e é bloqueado após configurar um único usuário. Não há um segundo token digitado no cadastro.
2. Senhas de login: derivação `scrypt` com N=32768,r=8,p=3, salt aleatório; 5 falhas consecutivas bloqueiam a conta por 15 minutos (atenção: bloqueio global pode ser abusado para DoS).
3. Cookie de sessão autenticado por HMAC-SHA256, `HttpOnly`, `SameSite=Strict`, `Secure` em produção, expira após oito horas; autenticação e autorização repetidas em cada endpoint. Não existe cadastro público.
4. Mesma origem exigida para métodos de escrita e JSON; CSP com nonce por página, `frame-ancestors none`, `connect-src self`, sem CDN/scripts externos.
5. Navegador gera uma chave de dados de 256 bits; armazena-a embrulhada separadamente por senha mestra PBKDF2-HMAC-SHA256 600k e código de recuperação HKDF-SHA256. Não há DEK em claro no servidor.
6. Cada registro ou documento de configurações usa AES-256-GCM com IV aleatório de 96 bits. Nenhum título, URL, senha, categoria ou nota é armazenado como texto puro. O backend conhece usuário, número de registros, timestamps, IDs e tamanho das mensagens.
7. A recuperação da senha única exige prova derivada de um código de 256 bits. Reembrulha a mesma chave de descriptografia no navegador e troca o hash e o envelope juntos, sem colocar a DEK no servidor.

## Limitações antes do uso com senhas reais

- **Alto risco residual:** código frontend malicioso, compromissos de build/deploy, dependência alterada, sessão roubada, extensão maliciosa do navegador ou aparelho comprometido. Nenhuma revisão externa foi feita.
- Lista de IPs Atlas Free + Vercel Hobby com IP dinâmico: não há isolamento de rede comprovado. O acesso `0.0.0.0/0` é inadequado para produção do cofre.
- Limite de tentativas global por conta é insuficiente contra tráfego distribuído e pode causar negação de serviço; precisa de limitação também por IP, reputação e WAF.
- Falta política de rotação de senha mestra e código de recuperação, rotação/versões de chave, auditoria de sessões, revogação de todas as sessões e backup automático do banco.
- Sem MFA por design; considere compromisso entre recuperação offline e proteção de acesso.
- Dependências não foram instaladas nem auditadas no ambiente de preparação. Fixar e versionar `package-lock.json` após primeira instalação validada. Fazer `npm audit`, revisão de dependências e testes de penetração antes de dados reais.
- A Vercel e o MongoDB ainda podem exigir e-mail/conta administrativa externa. O recuperador offline é a rota de emergência quando essas contas ficam inacessíveis.

## Testes necessários antes de produção

- Build Next.js em Node 22 e deploy com MongoDB autorizado.
- Testes de autorização cruzada, injeções, CSRF, XSS, CSP, session fixation, brute force, erros de rede e recuperação.
- Revisão dos fluxos de exportação/importação e comportamento com metadados grandes, corrompidos e concorrência.
- Auditoria de pacote e infraestrutura; revisão independente do protocolo criptográfico.

## Administração online (0.2.0)

- A coleção `vault_settings` só aceita leitura e escrita de documento cifrado mediante sessão válida. Escritas exigem `Origin` igual e `Content-Type: application/json`.
- O navegador valida tema, visualização, tempo de bloqueio e nomes de projetos **depois** de autenticar o documento com AES-GCM. Nada é armazenado em claro no banco.
- Configurações inválidas são rejeitadas no cliente; um registro antigo corrompido não é substituído automaticamente. O usuário deve recuperar um backup ou aceitar explicitamente sobrescrever.
- A nova tela Estrutura dos dados não permite executar consultas MongoDB arbitrárias.
- Bloqueio por inatividade é uma proteção de interface: não elimina a validade do cookie de sessão no servidor nem é substituto de expiração de sessão, MFA ou proteção do dispositivo.
- **Acessos de infraestrutura** (Atlas, GitHub, Vercel) continuam independentes do login do cofre e podem exigir e-mail.

## Diagnóstico seguro do status (0.2.2)

`GET /api/status` é público para distinguir a primeira instalação da tela de login. Em erro 503, devolve apenas mensagem genérica e referência aleatória; **não** devolve códigos internos, URI, host do cluster, usuário, senha ou detalhes de exceções. Logs da Vercel mostram a referência e uma categoria controlada do erro; não incluem o objeto de exceção bruto. Evite compartilhar logs com outras informações de infraestrutura.

Categorias de conectividade não identificam automaticamente bloqueio por IP; validar pelo Atlas e registros do servidor. O deploy não tenta alterar a lista de acesso do Atlas nem abrir a rede. A alteração não é auditoria ou liberação para segredos reais.

## Instalação guiada 0.3.0 — modelo de ameaças

- O endpoint `POST /api/bootstrap` aceita apenas requisições JSON com Origin idêntico ao site e verifica um token de acesso Vercel consultando `GET /v9/projects/{VERCEL_PROJECT_ID}`; o ID alvo vem **somente da variável de sistema do deploy**, nunca do visitante. A escrita usa `POST /v10/projects/{ID}/env` sobre HTTPS, exclusivamente para Production.
- O token Vercel existe temporariamente na memória do navegador e da função; não é persistido. Este modelo exige confiar no código servido pelo próprio domínio; comprometimento de frontend, runtime ou domínio pode expor os valores digitados. Prefira token Vercel de curta duração, com menor escopo possível; revogue-o após a configuração.
- A URI é validada estritamente para `mongodb+srv` com domínio `*.mongodb.net`, credenciais e TLS não desabilitado; a função testa a conexão e recusa banco já inicializado. Não há avaliação de URLs fornecidas pelo usuário em outros domínios.
- Se já existe administrador no banco atual, o endpoint bloqueia reconfiguração. Se o banco atual está inacessível, o proprietário autenticado do projeto na Vercel pode recuperar as ENV; o sistema nunca apaga dados no Atlas.
- A Vercel continua como armazenamento independente das ENV de infraestrutura. Só as preferências e registros cifrados vão ao MongoDB. A nova versão não automatiza autorização de IP do Atlas, não salva PAT em `vault_settings` e não dispensa auditoria externa.
- Limitação: antes do bootstrap, há um endpoint público de formulário; a escrita exige comprovação de permissão da Vercel. Use WAF/rate limit e monitore a aplicação. Não há garantia de rate limiting distribuído embutido na edição 0.3.0.


## Instalação 0.4.0 — riscos e medidas

- A tela de cadastro do token Vercel inclui instruções e link oficial; o token tem os privilégios da conta e é destinado somente à instalação. Não o coloque em screenshots, exportações, logs ou no GitHub. Revogue-o depois de concluir a instalação.
- Autorização da API é verificada a cada requisição antes de conectar ao banco de destino, criar coleções ou solicitar deploy; somente o projeto da implantação pode ser alterado.
- A leitura de bancos usa `listDatabases` com `authorizedDatabases: true`; se indisponível, a entrada manual não permite consultar bancos terceiros sem as permissões do usuário Atlas.
- A preparação não apaga bancos/coleções, insere documentos ou altera registros existentes. Ela recusa coleções do cofre já preenchidas e exige permissão para criar índices no banco escolhido. Restauração/migração de banco existente precisa ser tratada separadamente.
- O redeploy automático é **opcional, explícito e melhor esforço**: a API pode falhar ou enfileirar um build que nunca fique READY; o administrador deve confirmar a publicação e a configuração atual no painel Vercel.
- O código não contém rate limit distribuído confiável para o endpoint de instalação; WAF/monitoramento e auditoria continuam necessários antes de uso real.

## Instalação 0.4.1 — importação local e ações do usuário

- O importador de `.env` roda no navegador. Ele nunca envia o arquivo à Vercel ou ao MongoDB: só os campos efetivamente utilizados são transmitidos posteriormente pelo fluxo de bootstrap, após ação explícita do administrador.
- O limite é 128 KiB. Entradas repetidas e nomes de banco proibidos são recusados; variáveis não relacionadas são ignoradas. Valores não são incluídos em erros ou avisos.
- Botões Colar dependem das permissões HTTPS da área de transferência. Mostrar/Ocultar altera apenas o tipo de input na tela e pode expor credenciais a pessoas próximas ou gravações de tela. Limpar não revoga tokens na plataforma.
- Tokens temporários da Vercel e URIs do MongoDB permanecem transitórios em memória do formulário e não são persistidos em cookies, storage do navegador, logs ou arquivos do repositório. Revogue o token após configurar; troque senhas expostas anteriormente.
- Essas funcionalidades não resolvem riscos de injeção de script, comprometimento de frontend/hospedagem, redes permissivas do Atlas ou ausência de auditoria de segurança.


## Campos de ativação 0.4.2 — contagem, visualização e política de senhas

- Os campos do token de ativação, login e senha mestra são ocultos por padrão; a alternância Mostrar/Ocultar é individual e apenas temporária no componente. A contagem de caracteres mostra comprimento, não o conteúdo.
- A criação de novas credenciais de login e cofre passa a aceitar 10 a 256 caracteres; a senha de login também segue a regra na recuperação. Permitir 10 caracteres reduz a margem contra ataques por tentativa, especialmente para senhas previsíveis; prefira frases-senha únicas e longas. O bloqueio de tentativas existente não deve ser removido.
- Senhas de usuário e tokens da Vercel não são salvos em `localStorage`, cookies ou logs. O cookie de instalação 0.4.4 contém apenas dados de autorização assinados, nunca os próprios tokens ou senhas.
- Envelopes criptográficos anteriores continuam válidos; não reescrever envelopes/backup ao alterar a interface. A versão segue em desenvolvimento e não está auditada para credenciais reais.

## Senha única 0.4.3 — compromisso escolhido pelo usuário

- Há somente **uma senha de acesso** no cadastro e no login. Ela é enviada por HTTPS ao backend de autenticação, que armazena um hash `scrypt` com salt. A mesma senha é utilizada no navegador para derivação PBKDF2 com salt **independente**; os registros continuam criptografados antes de serem enviados ao banco. Não é correto afirmar que a senha agora é exclusivamente local ao navegador.
- O login tenta desbloquear o envelope com a senha que o usuário já digitou. Se uma conta antiga tiver duas senhas distintas, o fluxo de desbloqueio antigo continua disponível, inclusive pela chave de recuperação.
- Recuperação: o cliente primeiro obtém o envelope após verificar o código derivado, reembrulha a chave localmente e então confirma senha/hash+envelope numa atualização de documento com `sessionVersion` como verificação de concorrência. Senhas antigas não são armazenadas em claro ou reutilizadas.
- Essa simplificação vincula a autenticação e a proteção dos dados ao mesmo segredo. Um comprometimento da senha de login agora também pode permitir abrir os registros cifrados. A escolha reduz atrito, mas não é equivalente a ter senhas independentes.
- O código de recuperação preserva o formato `DV1-` e a compatibilidade de backups existentes. Não foi criada migração automática de envelopes legados.
