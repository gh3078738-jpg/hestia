# HÉSTIA — Migração definitiva do backend

Documento oficial de acompanhamento da migração. Não substitui o `PLANO_DE_DESENVOLVIMENTO.md`.
Regra: nenhuma tarefa é marcada como concluída sem verificação registrada na seção K.

**Status geral:** MIGRAÇÃO TÉCNICA CONCLUÍDA E VERIFICADA em ambiente Linux. **Não verificado em Windows** (não havia Windows disponível) nem em navegador (E2E). Ver seções J e L antes de declarar encerrada.

## A. Objetivo da migração

O projeto tinha dois backends coexistindo: o legado (Node.js + Express 5 + Prisma 6) e o novo (Python + FastAPI + SQLAlchemy + Alembic). Manter ambos duplica regras de negócio, dependências, scripts e superfície de ataque. A arquitetura oficial passa a ser exclusivamente:

- Frontend: React + Vite + pnpm (hoje em JavaScript; ver seção J sobre TypeScript).
- Backend: Python, FastAPI, SQLAlchemy.
- Banco: SQLite (`hestia.db`), migrações Alembic.
- Autenticação: JWT com senhas em Argon2id.

## B. Diagnóstico inicial (antes de qualquer alteração)

Pacote analisado: `hestia_work-atualizado-implementado.zip` (59 arquivos). Cópia íntegra preservada em `hestia_backup_original/` fora do projeto.

- **Banco de dados:** nenhum arquivo `.db`, `.sqlite` ou `.env` no pacote. Não há dados reais a preservar.
- **Backend Python (já existente e funcional):** `backend/app/{config,database,main,cli}.py`, `auth/dependencies.py`, `models/entities.py` (14 entidades), `schemas/__init__.py`, `routers/{auth,modules}.py`, `alembic/` com migração inicial `c7449cfffa7c`, `tests/test_api.py`.
- **Backend legado:** `backend/src/server.js`, `backend/prisma/{schema.prisma,seed.js}`, `backend/package.json`, `backend/scripts/setup.js`, `backend/test/health.test.js`, `backend/.env.example`.
- **Artefato gerado versionado por engano:** `backend/hestia_backend.egg-info/`.
- **Referências ao legado:** `package.json` (scripts `legacy:*`), `pnpm-workspace.yaml` (workspace `backend` e `allowBuilds` do Prisma), `pnpm-lock.yaml` (importer `backend` com Prisma, Express, bcryptjs, Helmet, Zod etc.), documentação (`README.md`, `IMPLEMENTATION_STATUS.md`, `TODO.md`, `PLANO_DE_DESENVOLVIMENTO.md`).
- **Scripts não portáveis:** `package.json` usa `python3` e `.venv/bin/...`, que não existem no Windows (o caminho é `.venv\Scripts\`).
- **Teste de base:** 10 testes Python aprovados antes de qualquer alteração.

## C. Arquitetura antiga

- Node.js + Express 5 em `backend/src/server.js` (porta 4000), com Helmet, CORS, express-rate-limit, Zod, jsonwebtoken e bcryptjs.
- Prisma 6 com SQLite; `schema.prisma` com 14 modelos e 7 enums. Sem migrações versionadas: o setup usava `prisma db push --accept-data-loss`.
- `seed.js` com dados fictícios (apagava e recriava reservas, acessos, encomendas, manutenções, veículos, avisos e notificações).
- Teste único: asserção sobre `process.version`, sem valor real.

## D. Arquitetura nova

- FastAPI com lifespan que aplica `alembic upgrade head` na inicialização (cria `hestia.db` automaticamente).
- SQLAlchemy 2 com `PRAGMA foreign_keys=ON` e `busy_timeout` no SQLite.
- Alembic com revisão inicial das 14 entidades.
- JWT (PyJWT) e Argon2id (pwdlib). Criação do primeiro administrador por CLI com senha oculta (mínimo 12 caracteres).
- Configuração por `pydantic-settings` (`backend/.env`); `JWT_SECRET` ≥ 32 caracteres obrigatório.

## E. Histórico de execução

| # | Data | Ação | Status |
|---|------|------|--------|
| 1 | 29/10/2026 | Extração do ZIP, backup do original, leitura de configs, backend, frontend e documentos | Concluído |
| 2 | 29/10/2026 | Instalação do backend Python em venv limpo e testes de base (10 aprovados) | Concluído |
| 3 | 29/10/2026 | Criação deste documento | Concluído |
| 4 | 29/10/2026 | Verificação de que nenhum código Python/frontend referencia Express/Prisma (única exceção: normalizador de URL em `config.py`, mantido de propósito) e remoção do legado | Concluído |
| 5 | 29/10/2026 | `pnpm-workspace.yaml` reduzido ao pacote raiz; `pnpm-lock.yaml` regenerado (versões do frontend idênticas às anteriores) | Concluído |
| 6 | 29/10/2026 | Novo `scripts/hestia.mjs` (multiplataforma) e `package.json` reescrito | Concluído |
| 7 | 29/10/2026 | `JWT_SECRET` gerado automaticamente no setup; comando `backup` do SQLite adicionado em `app/cli.py` | Concluído |
| 8 | 29/10/2026 | Teste ao vivo da API revelou erro 500 em `POST /api/accounts`; causa e correção na seção K | Concluído |
| 9 | 29/10/2026 | Teste da suíte tornado portável (caminho `/tmp` fixo substituído por diretório temporário do sistema) | Concluído |
| 10 | 29/10/2026 | Documentação atualizada; instalação limpa a partir do ZIP final | Concluído |

## F. Arquivos removidos

Verificado antes: nenhuma referência a estes arquivos em código Python, frontend, `vite.config.js` ou `index.html`. Cópia íntegra em `hestia_backup_original/`.

| Caminho | Justificativa |
|---------|---------------|
| `backend/src/server.js` | Servidor Express legado, substituído por `backend/app/` (FastAPI). |
| `backend/prisma/schema.prisma` | Modelo Prisma; as 14 entidades equivalentes existem em `models/entities.py` e na migração Alembic (comparação automática: sem diferenças). |
| `backend/prisma/seed.js` | Dados fictícios e destrutivo (apagava registros). Nada a preservar. |
| `backend/package.json` | Manifesto do backend Node; todas as suas dependências eram exclusivas dele. |
| `backend/scripts/setup.js` | Usava `prisma db push --accept-data-loss` e senhas padrão (`12345678`). Inseguro e obsoleto. |
| `backend/test/health.test.js` | Teste sem valor (verificava `process.version`). |
| `backend/.env.example` | Duplicava `/.env.example`, com `file:./hestia.db` (formato Prisma) e e-mail de administrador fixo. |
| `backend/hestia_backend.egg-info/` | Artefato gerado pelo `pip install -e`; agora ignorado no `.gitignore`. |
| `pnpm-lock.yaml` (regenerado) | Continha o importer `backend` com Prisma/Express; recriado a partir do `package.json` limpo. |

**Banco antigo:** o pacote não continha nenhum `.db`. Nada foi apagado do ponto de vista de dados.

## G. Dependências removidas

Todas vindas de `backend/package.json`: `@prisma/client`, `prisma`, `express`, `express-rate-limit`, `helmet`, `cors`, `dotenv`, `zod`, `jsonwebtoken`, `bcryptjs`. Também saíram do `pnpm-workspace.yaml` as permissões de build `@prisma/client`, `@prisma/engines` e `prisma`, e os scripts `legacy:dev:api` e `legacy:setup` do `package.json`. Verificado: `pnpm-lock.yaml` novo não contém "prisma" nem "express".

## H. Dependências mantidas

- **Frontend:** `react`, `react-dom` (interface), `lucide-react` (ícones), `vite` e `@vitejs/plugin-react` (build/dev). `typescript` e `@types/react*` foram mantidos porque o frontend ainda não foi convertido (ver J); podem ser removidos se a decisão for continuar em JavaScript.
- **Backend:** `fastapi`, `uvicorn` (API), `sqlalchemy` (ORM), `alembic` (migrações), `pydantic-settings` (configuração), `PyJWT` (tokens), `pwdlib[argon2]` (Argon2id), `python-multipart` (formulário OAuth2). Testes: `pytest`, `httpx`.

## I. Funcionalidades migradas

Já usam o backend Python (verificado pelos testes de base): autenticação JWT, contas, blocos, unidades, moradores e vínculos, funcionários, espaços, reservas com bloqueio de conflito, visitantes, encomendas, manutenções, veículos, avisos e notificações.

## J. Funcionalidades pendentes

- **Frontend em JavaScript, não TypeScript.** A arquitetura-alvo cita TypeScript, mas a regra "preservar integralmente o frontend" tem prioridade; a conversão não foi feita. Decisão sua.
- A especificação das ~25 tabelas nunca foi fornecida; existem 14 entidades, comparadas com o schema Prisma original.
- Relatórios dedicados, trilha de auditoria, tempo real, notificações externas.
- Teste E2E em navegador (não executado).
- `src/data/mockData.js` mantido: apesar do nome, contém `moduleConfig` (colunas e campos dos formulários), usado por `App.js` e `RecordModal.js`. Não contém dados fictícios de cadastros.
- `vite.config.js` (`allowedHosts` de sessões antigas do Manus, `host 0.0.0.0`) e `app.config.js` (URL externa de logotipo, não importado em `src/`) mantidos por pertencerem ao frontend; candidatos a limpeza com sua aprovação.

## K. Testes

| Teste | Resultado |
|-------|-----------|
| `pytest` antes das alterações | 10 aprovados |
| `pytest` após as alterações | **11 aprovados** (1 teste de regressão novo); 1 aviso de depreciação do TestClient/httpx, sem efeito |
| Instalação limpa a partir do ZIP final (`pnpm install`, `setup:api`, `test`, `build`, `db:migrate`, `db:backup`) | Aprovado |
| Alembic × modelos SQLAlchemy (autogenerate) | Sem diferenças; 14 tabelas, 13 chaves estrangeiras, 10 índices |
| Criação automática de `hestia.db` e migração | Aprovado |
| Criação do administrador (senha oculta, mín. 12 caracteres); hash no banco começa com `$argon2id` | Aprovado |
| API real: `/api/health`, login válido e inválido (401), acesso sem token (401) | Aprovado |
| CRUD ao vivo: criar bloco, listar, alterar (PATCH), criar espaço e conta | Aprovado |
| Permissões: porteiro recebe 403 em criar bloco e listar contas; 200 em visitantes | Aprovado |
| 8 reservas simultâneas no mesmo horário (servidor real) | 1 aceita (201), 7 recusadas (409) |
| DELETE de bloco e espaço | 204; é **inativação lógica** (status `INACTIVE`), dados e reservas permanecem |
| Vite (porta 3000) encaminhando `/api` à API (porta 4000), incluindo login | Aprovado |
| `pnpm build` | Aprovado |
| Windows 10/11 | **NÃO TESTADO** |
| Navegador / E2E | **NÃO TESTADO** |

**Erros encontrados e corrigidos**

1. **Erro 500 em `POST /api/accounts`** (e risco igual em visitantes, avisos e notificações): `parse_body` usava `model_dump(exclude_unset=True)`, que descartava os valores padrão do schema, e o código fazia `data["status"]` → `KeyError`. Os testes antigos sempre enviavam `status`, por isso não detectaram. Correção: aplicar padrões não nulos em `parse_body`; teste de regressão adicionado.
2. **Teste incompatível com Windows:** o banco de teste ficava em `/tmp/...`. Passou a usar `tempfile.gettempdir()`.
3. **Script `pnpm setup` não executava o projeto:** `setup` é comando nativo do pnpm. O script foi renomeado para `setup:api` (README ajustado).
4. **Scripts quebravam no Windows** (`.venv/bin`, `python3`): substituídos por `scripts/hestia.mjs`.
5. **Setup exigia editar `JWT_SECRET` manualmente:** agora é gerado automaticamente (arquivo com permissão 0600 em sistemas Unix); `.env` existente nunca é sobrescrito.

## L. Problemas conhecidos

1. Fluxo no Windows implementado com caminhos `Scripts\*.exe` e `py -3`, mas **não executado** em Windows. Teste antes de considerar pronto.
2. Frontend em JavaScript (ver J).
3. `config.py` mantém o normalizador de URL `file:./hestia.db` → `sqlite:///`. Foi mantido de propósito para não quebrar um `backend/.env` antigo; pode ser removido quando não houver mais `.env` legado.
4. Aviso de depreciação do TestClient (httpx).
5. Revisão de produção pendente: HTTPS/proxy, backup externo, monitoramento, rotação de segredos.

## M. Objetivo final

Um único backend Python/FastAPI, sem Node no servidor, sem Prisma, com SQLite + Alembic, frontend conectado à API real, instalação reproduzível no Windows, testes aprovados e documentação atualizada.

**Situação em relação ao objetivo:** itens 1 a 7 e 9 verificados em Linux; item 8 (Windows) implementado mas não verificado; item 10 atendido, com a ressalva do TypeScript.

## N. Próxima etapa

1. Em uma máquina Windows 10/11: `pnpm install`, `pnpm setup:api`, `pnpm admin:create`, `pnpm dev:api`, `pnpm dev`, `pnpm test`, `pnpm build`, e registrar o resultado na seção K.
2. Percorrer a interface no navegador (login por perfil, cadastros, reserva) e registrar.
3. Decidir sobre TypeScript no frontend e sobre a limpeza de `vite.config.js`/`app.config.js`.


## M. Atualização posterior — 03/11/2026

Esta seção complementa o registro histórico acima. O bootstrap agora cria o `SUPER_ADMIN` e os dados de demonstração uma única vez, quando o banco está vazio; as reinicializações preservam dados e a senha já existente. Uma migração aditiva conecta contas aos funcionários sem apagar registros legados e cria o marcador `SystemSetting`. Cadastros, CPF, múltiplos administradores, login de funcionários, redefinição de senhas e proteção de usuários inativos foram ampliados; confira o README atualizado para os passos operacionais. A criação de administradores comuns via CLI foi removida para que somente o SUPER_ADMIN os gerencie pela área protegida do sistema.
