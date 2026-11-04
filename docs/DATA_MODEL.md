# 0.13.1 — Tipagem da conta administradora

O documento `users/owner` mantém `_id` do tipo string. A consulta direta da rotina de reinício transacional agora informa `collection<UserRecord>` ao driver MongoDB para evitar inferência incorreta de `ObjectId`. Não há migração ou alteração no banco.

---

# 0.13.0 — Reinício de instalação

Não adiciona coleções nem altera documentos: somente uma ação administrativa explícita que exclui transacionalmente os documentos das três coleções pertencentes ao Meu Cofre (`users`, `entries`, `vault_settings`). Mantém os índices e o banco configurado para o assistente de instalação inicial reutilizá-los. Sem migração e sem mudanças no formato do backup v1.

---

# 0.12.0 — Controles compactos e instalação de teste

A interface de busca/filtros mudou apenas no frontend; filtros continuam locais sobre registros já descriptografados. Não são criadas coleções, permissões novas ou endpoints para pesquisa. Roteiro de segunda implantação segura em `docs/TESTE_INSTALACAO_ZERO.md`; `MONGODB_DB` precisa apontar exclusivamente para o banco vazio de teste.

---

## Identidade visual opcional — 0.11.0

`users/owner` possui os campos públicos opcionais `vaultName`, `vaultDescription`, `accentColor` (hex `#RRGGBB`), `logoImage` e `iconImage` (data URI PNG/WebP com tamanho máximo de 64 KB cada). A rota `/api/status` retorna nome, descrição, cor e flags `hasLogo`/`hasIcon`, **não retorna Base64**. A rota `/api/brand/logo` ou `/api/brand/icon` devolve bytes públicos de imagem; a rota `/api/instance` fornece os dados completos somente em sessão autenticada. Nada disso fica dentro dos registros secretos, e essas imagens não fazem parte do backup criptografado v1. Ausência de campos equivale a padrão, sem migração obrigatória.

## 0.10.0 — identidade pública de cada instalação

O documento único `users/owner` recebe `vaultName` (máximo 48 caracteres) e `vaultDescription` (máximo 100). Esses dados **não são secretos** e podem ser consultados em `/api/status` para exibir a marca na tela de login. Alteração restrita a sessão válida por `PUT /api/instance`. Instalações anteriores recebem valores padrão sem migração; `entries` e `vault_settings` permanecem iguais.

## 0.9.0 — grupos ENV opcionais dentro de `entries`

Cada **grupo ENV** é um registro `entries` normal, cifrado com AES-GCM como qualquer outro `VaultItem`. **Não existe nova coleção nem alteração da API.** O campo `secret` do objeto decifrado no navegador contém JSON com marcador estável `drilemoz-env-bundle-v1` e a lista de `{name, value, category}`. Nome do serviço e projeto permanecem dentro do registro cifrado, nunca como índices em texto claro no Atlas.

- Modo individual: cada `NOME=valor` fica em um registro existente padrão.
- Modo agrupado: registros `ENV · Serviço` contêm variáveis da mesma origem; um serviço por registro, com tipos mistos. Mostrar/Copiar e edição trabalham separadamente com cada valor no navegador.
- Duplicatas são verificadas em ambos os formatos por **nome da variável + projeto**; sem confirmação, não são substituídas. Quando já existe grupo do mesmo serviço, nomes novos são mesclados mantendo os anteriores.
- A busca só utiliza nomes/categorias do grupo e metadados de registro, **não valores de segredos**.
- O plaintext de cada registro completo, incluindo o JSON encapsulado, continua limitado a 12.000 bytes antes da cifra. Grupos que ultrapassam esse limite devem ser importados no modo individual.
- Backups v1, restauração, login e recuperação continuam compatíveis. Ao voltar para versões anteriores a 0.9.0, um grupo pode ser lido como JSON no valor protegido, mas não terá a interface por variável; não há conversão automática nem migração do banco.

## 0.8.0 — favoritos e categoria Configuração

- O documento **decifrado** no navegador admite `favorite?: boolean` e `category: "config"` além das categorias anteriores. Os dois permanecem dentro do blob AES-GCM existente em `entries`; não foram adicionados campos de texto simples, coleções ou índices.
- O filtro por projeto utiliza `project` com fallback para `account` legado. Mover registros grava ambos com o nome de destino; ao mover para "Sem projeto", grava ambos como strings vazias.
- O backup v1 continua incluindo os mesmos documentos cifrados. Rollback para versões antigas pode não apresentar a categoria `config`.

## 0.7.0 — visualização compacta sem migração de registros

Nenhuma alteração na coleção `entries` nem no backup v1. O objeto **cifrado** de `vault_settings` conserva `version: 1`, mas passa a aceitar `view: "compact"` e o marcador **opcional** `viewSelection: "explicit"`. `cards` e `table` continuam válidos. O marcador distingue a seleção de cartões feita após a atualização das preferências legadas de cartões; apenas estas últimas são mostradas automaticamente como Compacta no celular. A escolha é feita no navegador desbloqueado; nenhum nome de serviço é gravado em texto claro no banco. Um backup com `view: "compact"` precisa da 0.7.0 ou superior para ser restaurado como configuração online.

## 0.6.0 — campos opcionais de serviço e projeto, compatíveis com v1

Cada documento `entries` continua guardando apenas `id`, IV, bytes cifrados e timestamps. Após decifrar no navegador, um registro pode ter os campos opcionais `service` (fornecedor) e `project` (projeto de uso), ambos de até 60 caracteres no formulário. O campo antigo `account` continua existindo e é usado como fallback de projeto; não há migração destrutiva. Campos `url` anteriores são preservados, mas não aparecem no novo formulário.

Uma importação ENV cria **um registro por variável selecionada**, com `title` igual ao nome da variável, `secret` igual ao valor, categoria e serviço reconhecidos (editáveis) e projeto opcional. Não grava arquivos brutos, não usa novas coleções e não altera a versão do backup v1. Duplicata por mesmo `title`+`project` (comparação sem diferenciar maiúsculas), sem substituir entradas existentes.

## 0.5.0 — preparação automática na criação da primeira conta

A API `POST /api/auth/setup` prepara `users`, `entries` e `vault_settings`, com índices, imediatamente antes de inserir o único administrador (`_id: "owner"`). Não oferece opção de apagar dados nem de alterar bancos pelo navegador. A configuração de conexão é recuperada exclusivamente das variáveis da hospedagem. A estrutura anterior e os backups existentes permanecem compatíveis.

# Drilemoz Vault 0.4.0 — coleções do MongoDB

No MongoDB, dados são organizados em *coleções* e *documentos*, não tabelas e linhas de SQL. Na instalação guiada 0.4.0, estas coleções são criadas explicitamente no banco escolhido (sem documentos) e os índices `entries(ownerId, updatedAt)` e `vault_settings(ownerId)` são configurados. Não são criadas tabelas SQL nem são excluídos bancos ou coleções existentes.

| Coleção | Chave | Conteúdo | Visibilidade do servidor |
|---|---|---|---|
| `users` | `_id: "owner"` | usuário, hash scrypt+salt da senha única de acesso, verificador do código de recuperação, envelope de chave, contadores e versão da sessão | Metadados, hash e envelope cifrado; nunca a senha em claro |
| `entries` | `_id` UUID | `ownerId`, IV, texto cifrado, timestamps | IDs, datas, tamanho e bytes cifrados; não títulos/segredos |
| `vault_settings` | `_id: "owner"` | `ownerId`, IV, texto cifrado de preferências, `updatedAt` | IDs, datas, tamanho e bytes cifrados |

## Documento decifrado de `vault_settings`

Este objeto **existe apenas no navegador desbloqueado**, não como documento em claro do MongoDB:

```json
{
  "version": 1,
  "theme": "dark",
  "view": "cards",
  "autoLockMinutes": 10,
  "projects": ["Vigia IA", "Drilemoz Vault"]
}
```

- `theme`: `dark`, `light`, `system`.
- `view`: `cards`, `table`.
- `autoLockMinutes`: 1, 5, 10, 15 ou 30.
- `projects`: até 40 nomes (máximo 60 caracteres cada); sem duplicatas.

O backend recebe apenas `{iv, data}` cifrados. Quando não houver configuração salva, o cliente usa os padrões locais sem escrever nada. O sistema preserva configurações anteriores que não puder decifrar.

## Configuração de infraestrutura fora da base

Estas variáveis permanecem na Vercel: `MONGODB_URI`, `MONGODB_DB` e `SESSION_SECRET`. `VAULT_SETUP_TOKEN` é legado e não é necessário na versão 0.4.4.

Não guarde credenciais de serviço em `vault_settings`. Use as funções de registro cifrado para valores que precisam aparecer no seu cofre pessoal. Não exponha credenciais em `NEXT_PUBLIC_` nem em código GitHub.

## Backups

O JSON `drilemoz-vault-backup` versão 1 continua usando a mesma estrutura de registros. A partir da 0.2.0 inclui opcionalmente `settings` com a forma cifrada; imports antigos sem esse campo funcionam. Restaurar as preferências pergunta antes de substituir as configurações atuais. O recuperador offline continua focado nos registros cifrados e ignora o campo adicional.

## Instalação guiada 0.3.0

O assistente coleta a URI apenas transitoriamente, testa o Atlas e envia Secret/Config para a Vercel. **Não existe coleção que contenha a URI do MongoDB ou o PAT da Vercel.** O banco mantém `users`, `entries` e `vault_settings`, sem migração. A criação de conta só é feita após deploy que tenha recebido as ENV.


## Instalação guiada 0.4.0

A URI fica na Vercel. O assistente testa a conexão, lista os bancos autorizados quando permitido, aceita um nome novo e cria apenas as três coleções do Vault com índices. Se qualquer uma dessas coleções já possuir documentos, ele recusa a preparação para preservar dados; não há conversão automática de banco antigo. Após preparação, as ENV são salvas, um novo deploy é necessário, e a autorização temporária do navegador, emitida após verificação do token Vercel, permite criar a conta.

## Atualização 0.4.3 — senha única

Não há migração das coleções nem dos registros. O documento `users` ainda guarda hash da senha de autenticação com salt independente e o mesmo envelope v1 da chave cifrada; o navegador deriva a chave com a senha de acesso e outro salt. A recuperação troca o embrulho da chave sem mudar os registros ou o formato de backup.

## Atualização 0.4.4 — ativação sem token extra

Não há alteração das três coleções do cofre nem migração. A primeira criação de conta exige uma autorização temporária assinada, armazenada em cookie protegido com validade máxima de 48 horas; o cookie não é um documento do banco. Depois de criar `users/owner`, a permissão é apagada e novas criações são bloqueadas.
