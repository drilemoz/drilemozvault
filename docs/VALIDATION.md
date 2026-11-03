# Registro de validação — v0.1.0

## Executado localmente

- `tsc` isolado do módulo de criptografia do navegador: passou.
- Testes executáveis em Node (`npm run test:crypto`): **2/2 passaram**, cobrindo AES-256-GCM, PBKDF2, HKDF, desbloqueio por senha e código de recuperação, rejeição de códigos incorretos e alteração do ciphertext.
- `python3 tools/verify_project.py`: passou, incluindo estrutura e ausência de URI pública de MongoDB.
- `node --check` do JavaScript do recuperador offline: passou.
- Auditoria do arquivo ZIP e busca de credenciais realistas no código: pendentes do empacotamento final.

## Não executado neste ambiente

- `npm install`, `npm run typecheck` completo, `npm run build`, `npm audit`: sem conectividade com registry.npmjs.org.
- Teste de implantação na Vercel Hobby, conexão no MongoDB Atlas e leitura/gravação reais via API.
- Testes com navegador real e verificação de CSP/nonce durante renderização.
- Auditoria de código, pentest, verificação de rede isolada Atlas e homologação para credenciais reais.

**Conclusão:** Protótipo para testes somente com dados fictícios. Não aprovado para guardar segredos reais.
