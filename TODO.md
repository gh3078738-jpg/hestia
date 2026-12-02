# HÉSTIA — próximos passos

## Concluído nesta entrega

- [x] Preservar a arquitetura existente React/Vite + FastAPI + SQLite/Alembic.
- [x] Migrar aditivamente o vínculo opcional de funcionários e registrar o bootstrap sem remoção de dados.
- [x] Criar o SUPER_ADMIN permanente e o seed brasileiro, não destrutivo e idempotente.
- [x] Implementar múltiplos administradores e restringir a gestão deles ao SUPER_ADMIN.
- [x] Exigir senha e confirmação para cadastro de moradores/funcionários, validar CPF e e-mail e armazenar hash seguro.
- [x] Permitir login de funcionários, redefinir senha de moradores/funcionários e proteger usuários inativos.
- [x] Atualizar a interface mantendo a identidade visual original.
- [x] Atualizar README e executar build e testes.

## Fora deste escopo

- [ ] Receber a especificação das aproximadamente 25 tabelas mencionadas; o ZIP incluía 14 entidades de negócio.
- [ ] Planejar relatórios e trilha de auditoria após definição dos requisitos.
- [ ] Executar teste E2E visual em navegador e revisão operacional antes de publicar em produção.
- [ ] Avaliar PostgreSQL, notificações externas e aplicativo móvel quando aprovados como escopo.
