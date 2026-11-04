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

# Regras atuais 0.7.0

- O cadastro inicial é uma tela: usuário + senha única, banco já configurado em ENV. Nenhum token Vercel/VAULT_SETUP_TOKEN no fluxo.
- Rejeitar um segundo administrador e qualquer banco com documentos preexistentes em coleções do Vault; preparar coleções/índices antes de inserir o usuário.
- Não mostrar código de recuperação antes da confirmação da criação da conta.
- O primeiro acesso público a um banco vazio é capaz de tomar a instalação. Restringir o site durante a primeira ativação, sem prometer autenticação que não existe.
- Preservar compatibilidade com dados, login e backup v1; atualizar verificadores/testes/documentação a cada versão.

## Histórico de regras anteriores

# Regras de evolução do Drilemoz Vault

- Versão atual: 0.7.0; aumentar SemVer a cada entrega e atualizar README, CHANGELOG, documentação e tela Sobre/cabeçalho.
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
