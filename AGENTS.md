# Regras de evolução do Drilemoz Vault

- Versão atual: 0.2.2; aumentar SemVer a cada entrega e atualizar README, CHANGELOG, documentação e tela Sobre/cabeçalho.
- Nunca introduzir credenciais reais em código, fixtures, documentação, logs ou ZIP; usar somente placeholders.
- Proteger as ENV Vercel e dados no MongoDB; senha mestra e recuperação devem ficar exclusivamente no navegador.
- Preservar login sem e-mail/SMS e recuperação offline como requisitos de arquitetura.
- Verificações estáticas e testes de criptografia não substituem `npm run build`, testes reais nem revisão independente de segurança.
- Alterar protocolo criptográfico somente com migração explícita e compatibilidade de backups.
- Não habilitar acesso amplo ao banco por padrão nem prometer invulnerabilidade.
