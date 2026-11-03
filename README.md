# Drilemoz Vault — 0.1.1 (protótipo para testes)

Portal pessoal de credenciais **experimentais**, responsivo, feito em **Next.js 16.4.5 + React 19 + TypeScript**. Usa **MongoDB Atlas** para armazenar somente registros cifrados e envelopes de chaves. Permite acessar o cofre sem SMS, e-mail ou celular original.

> ⚠️ **NÃO É UM GERENCIADOR DE SENHAS AUDITADO.** Use apenas credenciais fictícias nesta versão. Proteção contra invasões ainda requer revisão de dependências, infraestrutura, testes autenticados, políticas de acesso e pentest independente. Repositório privado e criptografia não garantem imunidade a ataques.

## Correção 0.1.1 (workflow 1)

- Os validadores `goodPassword`, `goodUsername` e `validVerifier` agora usam *type predicates* e validam dados desconhecidos antes de serem tratados como `string` nas rotas de cadastro, login e recuperação.
- `scrypt` usa o callback tipado do Node.js, mantendo os parâmetros `N=32768`, `r=8`, `p=3` e `maxmem=256 MiB`; não há mudança deliberada de formato de senha armazenada.
- Corrigidos os 7 erros de TypeScript identificados no workflow 1; a correção ainda aguarda confirmação de `npm run typecheck` completo no CI.

## Recursos implementados

- Primeira ativação com token do servidor `VAULT_SETUP_TOKEN`, usuário e duas senhas distintas (login e cofre).
- Login por nome/senha sem depender de e-mail/telefone. Senha de autenticação armazenada no servidor com `scrypt` e salt; cookies de sessão HTTP-only, SameSite Strict, assinatura HMAC e expiração de 8 horas.
- Senha **do cofre** nunca enviada ao servidor. O navegador deriva a chave de acesso via PBKDF2-HMAC-SHA256 (600.000 iterações), e os registros são criptografados com AES-256-GCM usando IV novo em cada alteração.
- Código de recuperação de 256 bits criado no navegador, guardado fora do celular. Pode redefinir a senha **de login** e desbloquear o cofre com a chave de recuperação, sem transmitir o código em claro ao servidor (envia apenas verificador derivado).
- Cadastro, pesquisa, edição e exclusão de APIs, logins, tokens e notas — título, categoria, URL, conta e texto também ficam cifrados no MongoDB.
- Backups JSON cifrados, restauração na mesma conta/chave e arquivo `tools/recuperar-offline.html` que abre o backup **sem servidor** usando sua senha do cofre ou código de recuperação.
- Interface mobile-first com tema escuro, avisos de uso experimental e nenhuma telemetria própria.
- No máximo 500 registros neste protótipo.

## Preparar o GitHub e a Vercel

1. Extraia o ZIP no computador ou no Termux e **envie os arquivos internos à raiz** do repositório GitHub privado já ligado à Vercel. Não publique o ZIP inteiro como arquivo do repositório. Não sobrescreva trabalho existente sem conferir o estado atual.
2. Na Vercel, selecione **Next.js**, Node.js 22, Root Directory na raiz do repositório. O Vercel deve instalar as dependências com `npm install` e executar `npm run build`.
3. No **Meu Vercel → Projeto → Variáveis de ambiente**, cadastre as quatro entradas abaixo para **Produção**. Seus valores reais não pertencem ao repositório:

| Variável | Tipo | Como obter |
|---|---|---|
| `MONGODB_URI` | **Secret** | MongoDB Atlas → Cluster → Connect → Drivers → Node.js; substitua a senha do usuário da base na URI. |
| `MONGODB_DB` | Config | `drilemoz_vault` |
| `SESSION_SECRET` | **Secret** | Gere uma string aleatória forte de 32+ caracteres; exclusiva do projeto. |
| `VAULT_SETUP_TOKEN` | **Secret** | Gere outra string aleatória forte de 32+ caracteres; exclusiva do projeto. |

Você pode gerar um valor aleatório de 32 bytes com **Node.js/Termux**:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Execute **duas vezes**, uma para cada Secret. Não publique os resultados, não use a mesma chave para ambos, e não cole valores reais aqui no chat.

4. Em **MongoDB Atlas**, use usuário dedicado com permissão `readWrite` somente no banco `drilemoz_vault`. A conexão utiliza TLS. Configure o acesso de rede conforme sua arquitetura e não suponha que liberar o banco para qualquer IP é isolamento.
5. Faça um deploy. Quando o app abrir pela primeira vez, informe o usuário desejado e o `VAULT_SETUP_TOKEN`, crie a senha de login e uma senha de cofre **diferente**. Anote o código de recuperação em papel **antes** de ativar.
6. Cadastre somente exemplos falsos. Exporte um backup, feche a sessão e teste a recuperação usando outra janela do navegador e o arquivo offline.

### Testar localmente

```bash
cp .env.example .env.local
# edite .env.local com valores de DESENVOLVIMENTO (nunca envie ao GitHub)
npm install
npm run dev
# Abra http://localhost:3000
```

O protótipo não oferece um modo "banco falso": ele requer um MongoDB configurado. A inicialização mostra um erro controlado se o servidor não conseguir conectar ao banco.

### Repositório Git

A estrutura foi pensada para o projeto `drilemozvault` já citado na conversa. Não criei nem alterei um repositório remoto ou projeto Vercel. O campo **Framework** do Meu Vercel deve ser **Next.js**; a opção **Diretório raiz** normalmente fica em branco se a pasta `src/` estiver na raiz da cópia enviada.

## Como recuperar com zero celular e zero e-mail

- Para abrir o site em outro aparelho, lembre seu nome de usuário e sua senha de login.
- Se perder a senha de login, use o **código de recuperação impresso** para redefini-la; depois entre e desbloqueie o cofre pelo mesmo código.
- Se Vercel, GitHub ou MongoDB estiverem indisponíveis, abra **`tools/recuperar-offline.html`** em outro dispositivo confiável e selecione o arquivo `*.vault-backup.json`, junto da senha do cofre **ou** do código de recuperação. O HTML não faz chamadas de rede.
- Se perder simultaneamente o backup e acesso às contas de hospedagem, ou se perder senha mestra **e** código de recuperação, não há garantia de recuperação. Guardar o código em papel não substitui backups cifrados.

## Segurança e limites do protótipo

- **Não use senhas reais nesta fase.** A Vercel Hobby pode ter IPs de saída dinâmicos, e o Atlas Free depende de lista de IPs para acesso. Abrir `0.0.0.0/0` pode facilitar testes, mas **não é isolamento de rede** e não é uma configuração adequada para um cofre de produção. Decidir a infraestrutura vem antes do uso real.
- Uma invasão no código frontend ou na Vercel pode trocar o JavaScript servido e capturar segredos ao serem digitados. Criptografia de dados no banco não impede isso.
- A senha de login é transmitida ao backend por HTTPS para autenticação; a senha mestra de desbloqueio permanece no navegador. Não as reutilize.
- O backup é criptografado, porém o arquivo pode ser apagado/perdido; mantenha cópias em mídias diferentes e teste a recuperação.
- A troca da senha mestra ainda não está disponível. A opção de redefinir a senha de login não altera a senha do cofre.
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

**0.1.1** — correção de tipagem das APIs de autenticação e da chamada ao scrypt; mantém o protótipo para testes. Aumentar o versionamento a cada entrega. O projeto é separado do aplicativo Android Meu Vercel. Não há relação oficial com a MongoDB ou Vercel.
