# Regras de evolução do Drilemoz Vault

- Versão atual: 0.3.0; aumentar SemVer a cada entrega e atualizar README, CHANGELOG, documentação e tela Sobre/cabeçalho.
- Nunca introduzir credenciais reais em código, fixtures, documentação, logs ou ZIP; usar somente placeholders.
- Proteger as ENV Vercel e dados no MongoDB; senha mestra e recuperação devem ficar exclusivamente no navegador.
- Preservar login sem e-mail/SMS e recuperação offline como requisitos de arquitetura.
- Verificações estáticas e testes de criptografia não substituem `npm run build`, testes reais nem revisão independente de segurança.
- Alterar protocolo criptográfico somente com migração explícita e compatibilidade de backups.
- Não habilitar acesso amplo ao banco por padrão nem prometer invulnerabilidade.

- Bootstrap 0.3.0: somente o projeto Vercel implantado pode receber ENV via API; token temporário nunca é salvo, banco de destino sempre Atlas SRV e sessão/recuperação continuam compatíveis.
- Nunca armazenar URI, credenciais Atlas ou token Vercel em coleções MongoDB. Requer novo deploy para aplicar ENV.
