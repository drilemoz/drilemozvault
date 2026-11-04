# Drilemoz Vault 0.3.0 — coleções do MongoDB

No MongoDB, dados são organizados em *coleções* e *documentos*, não tabelas e linhas de SQL. Estas coleções serão criadas pelo sistema quando houver gravação. **Não** crie índices novos, altere usuários ou cole coleções manualmente para começar.

| Coleção | Chave | Conteúdo | Visibilidade do servidor |
|---|---|---|---|
| `users` | `_id: "owner"` | usuário, hash scrypt+salt de senha de login, verificador do código de recuperação, envelope de chave, contadores e versão da sessão | Metadados e hashes, não a senha mestra |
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

Estas variáveis são necessárias **antes** de conectar ao banco e, por isso, permanecem na Vercel: `MONGODB_URI`, `MONGODB_DB`, `SESSION_SECRET` e `VAULT_SETUP_TOKEN`.

Não guarde credenciais de serviço em `vault_settings`. Use as funções de registro cifrado para valores que precisam aparecer no seu cofre pessoal. Não exponha credenciais em `NEXT_PUBLIC_` nem em código GitHub.

## Backups

O JSON `drilemoz-vault-backup` versão 1 continua usando a mesma estrutura de registros. A partir da 0.2.0 inclui opcionalmente `settings` com a forma cifrada; imports antigos sem esse campo funcionam. Restaurar as preferências pergunta antes de substituir as configurações atuais. O recuperador offline continua focado nos registros cifrados e ignora o campo adicional.

## Instalação guiada 0.3.0

O assistente coleta a URI apenas transitoriamente, testa o Atlas e envia Secret/Config para a Vercel. **Não existe coleção que contenha a URI do MongoDB ou o PAT da Vercel.** O banco mantém `users`, `entries` e `vault_settings`, sem migração. A criação de conta só é feita após deploy que tenha recebido as ENV.
