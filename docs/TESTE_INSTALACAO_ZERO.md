# Meu Cofre — teste completo de instalação do zero (0.12.0)

**Objetivo:** experimentar a tela de instalação e criar um administrador novo sem apagar as coleções, contas ou registros do cofre principal. Uma aba anônima não reinicia uma instalação existente: o estado da conta reside no MongoDB.

## Pré-requisitos

- Código-fonte **0.12.0** publicado numa **segunda implantação** (por exemplo, projeto Vercel `meu-cofre-teste`). Não substitua o projeto de produção.
- Banco vazio separado, **`meu_cofre_teste`**, mesmo que ele use o mesmo cluster MongoDB. A variável `MONGODB_DB` do projeto de teste nunca deve apontar para o banco principal.
- Usuário MongoDB com `readWrite` no banco **de teste**. Se a credencial atual tiver permissão apenas no banco principal, autorize especificamente o banco de teste ou crie um usuário exclusivo de teste; não amplie a permissão para o cluster todo.
- Três variáveis no **projeto de teste**: `MONGODB_URI`, `MONGODB_DB=meu_cofre_teste` e `SESSION_SECRET` aleatório e exclusivo (mínimo 32 caracteres). O arquivo `.env.teste.example` contém apenas placeholders. Nunca publique `.env.local` nem cole segredos reais no repositório.

## Publicar e testar

1. Crie a **segunda implantação** usando a versão 0.12.0; na hospedagem, adicione as três variáveis *somente nessa segunda implantação*. Faça o deploy após salvar as variáveis.
2. **Restrinja temporariamente o acesso** à instalação de teste antes do primeiro cadastro: sem administrador, a primeira pessoa que alcançar a página pode assumir a conta. O projeto não tem token de ativação; não torne a instância vazia pública antes de configurá-la.
3. Abra `https://SEU-ENDERECO-DE-TESTE/api/status`. O resultado esperado inclui `"initialized":false` e `"databaseName":"meu_cofre_teste"`. Se aparecer `true` ou um banco diferente, **interrompa o teste** e confira a configuração — não apague coleções para corrigir. Se aparecer HTTP 503, confira a conexão e o `SESSION_SECRET`.
4. Abra a página inicial. Confira o **tema claro** e a **instalação simples** (nome do cofre, descrição curta, usuário e senha). Conclua e guarde o código de recuperação de teste.
5. Crie registros **fictícios** e teste importação ENV com dados inventados. Confira os grupos, o filtro de tipos/serviço/projeto, favoritos, a lupa que abre/recolhe a busca, o painel de detalhes, Mostrar/Copiar, backup e as preferências de aparência.
6. Verifique novamente `/api/status` — agora `"initialized":true`. Saia e faça login. Confira o bloqueio/desbloqueio e o tema claro após logout.
7. Se tudo funcionar, a versão pode ser avaliada para publicação no site principal. **Não migre o banco de teste para produção** nem copie credenciais reais para o ambiente de testes.

## Encerrar o teste

Pode excluir a **segunda implantação** e, se desejar, o banco exclusivo `meu_cofre_teste`. **Nunca remova** as coleções do banco principal.

## Limites desta entrega

O código-fonte inclui o roteiro e o arquivo de exemplo, mas não cria automaticamente projeto Vercel nem credenciais Atlas. Essas operações requerem acesso à conta de hospedagem e ao banco. O teste real de ponta a ponta só estará concluído quando uma implantação isolada executar a instalação.
