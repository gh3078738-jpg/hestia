# Status da implementação HÉSTIA

**Atualizado em 03/11/2026.** A cópia original do projeto foi ampliada sem substituir sua estrutura. O frontend React/Vite, a API FastAPI, o SQLite e as migrações Alembic permanecem como base.

## Implementado nesta entrega

- Migrações automáticas no setup e no início da API, sem apagar tabelas existentes.
- Bootstrap idempotente de `faetec@gmail.com` como `SUPER_ADMIN`; a senha hash já existente é preservada nas inicializações seguintes.
- Seed demonstrativo brasileiro com blocos, unidades, usuários, CPFs sintéticos, funcionários, espaços, reservas, veículos, visitantes, encomendas, manutenções, comunicados e notificações, somente quando o banco está vazio.
- Gestão de múltiplos administradores por rotas exclusivas do SUPER_ADMIN; conta principal protegida contra edição, desativação e exclusão por CRUD comum.
- Cadastros de moradores e funcionários com senha e confirmação obrigatórias, mínimo de 8 caracteres e hash Argon2id. E-mails são normalizados/únicos; CPF passa por validação e verificação de duplicidade.
- Funcionários novos recebem conta `PORTER`; registros legados podem ter acesso ativado sem perder dados existentes.
- Redefinição de senha para moradores e funcionários pelo ADMIN/SUPER_ADMIN e redefinição de ADMIN pelo SUPER_ADMIN.
- Troca da própria senha mediante conferência da atual; tokens JWT existentes são invalidados após troca/reset.
- Login por e-mail ou nome, bloqueio de usuários inativos e autorização das rotas no backend.
- Interface com campos de cadastro, ações de redefinição e navegação da área de administradores restrita ao SUPER_ADMIN.

## Validação executada

- `pnpm setup:api`: ambiente virtual, migrações e bootstrap executados em SQLite.
- `pnpm build`: aprovado.
- `pnpm test`: 18 testes aprovados; testes cobrem bootstrap idempotente, seed, acesso de admin, cadastro/reset de senhas, CPF, provisionamento de funcionário legado, troca de senha e bloqueio de inativos.
- A suíte mostra um aviso de depreciação do TestClient/HTTPX, sem falha funcional.

## Limites conhecidos

O ZIP de entrada continha 14 entidades de negócio documentadas; elas foram preservadas. A nova tabela `SystemSetting` registra a execução do seed. Os vínculos de login em funcionários antigos são opcionais até que o administrador configure e-mail e senha. A instalação inicial usa a senha pedida `12345678` se `SUPER_ADMIN_INITIAL_PASSWORD` não for configurada; ela deve ser trocada antes de uso real. Revisão operacional de produção (HTTPS, segredos, backup externo e monitoramento) ainda é necessária.

## Instalação e primeiro acesso

Consulte o `README.md`. Em computador novo, execute `pnpm install` e `pnpm setup:api`; depois rode `pnpm dev:api` e `pnpm dev`. O setup cria o SUPER_ADMIN e os dados demonstrativos automaticamente. O painel de administradores exige uma sessão `SUPER_ADMIN`.
