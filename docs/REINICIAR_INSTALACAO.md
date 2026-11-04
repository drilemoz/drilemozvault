# Reiniciar o Meu Cofre do zero na instalação atual — 0.13.0

1. Entre como administrador e desbloqueie o cofre.
2. Opcional, mas recomendado: em Configurações, use **Exportar** para baixar um backup criptografado; guarde em local seguro.
3. Em Configurações → **Avançado** → **Reiniciar instalação**, toque em **Reiniciar do zero**.
4. Leia o alerta. **Cancelar** fecha o aviso sem apagar nada. **Sim, apagar e reiniciar** apaga todos os documentos do cofre e invalida a sessão. Não é necessário digitar nenhuma palavra.
5. Após sucesso, a página volta à **Instalação inicial**, com a conexão do MongoDB ainda configurada. Cadastre nome, descrição, usuário e senha novamente; anote o novo código de recuperação.

## O que será apagado

- Todos os registros criptografados (incluindo tokens, senhas, grupos ENV e favoritos).
- Conta administradora, hash de senha, código de recuperação e dados de personalização.
- Preferências, organização por projetos e tema salvos nas configurações do cofre.

## O que será mantido

- O projeto e domínio na Vercel, o deploy atual e as variáveis `MONGODB_URI`, `MONGODB_DB`, `SESSION_SECRET`.
- O banco MongoDB e suas coleções/índices, agora vazios; outras bases e outras coleções não são tocadas.

## Limites e cuidados

Este procedimento é **irreversível sem backup**. O fluxo exige uma sessão autenticada no servidor e clique em Sim na janela de confirmação. O backend usa uma transação MongoDB; se ela for indisponível, o reset falhará sem executar uma limpeza parcial. A nova instalação não é automática e não solicita novo token da Vercel.

**O ZIP e os testes do repositório não excluem nenhum dado:** somente a ação manual no site publicado poderá iniciar a exclusão.
