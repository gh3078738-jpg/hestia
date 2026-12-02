# HÉSTIA — Gestão de condomínio

Aplicação original de gestão condominial, com frontend React/Vite, API FastAPI e banco SQLite. A atualização preserva a estrutura e a identidade visual existentes e acrescenta bootstrap automático, demonstração idempotente, autenticação para funcionários, papéis administrativos e redefinição de senha.

## Requisitos

- Python 3.11 ou superior
- Node.js e pnpm
- Windows 10/11, Linux ou macOS

## Instalação em outro computador

1. Extraia o ZIP atualizado e abra um terminal na pasta `hestia_diagnostico`.
2. Instale as dependências do frontend e configure o backend:

```bash
pnpm install
pnpm setup:api
```

O setup cria `backend/.venv`, instala as dependências Python, cria `backend/.env` com um `JWT_SECRET` aleatório (sem sobrescrever um `.env` existente), aplica as migrações e executa o bootstrap. No primeiro uso, o HÉSTIA cria o administrador principal e os dados demonstrativos. Ao iniciar novamente, não duplica o seed, não altera a senha já cadastrada nem apaga dados.

Se quiser escolher uma senha mais forte para a conta principal antes da primeira inicialização, configure `SUPER_ADMIN_INITIAL_PASSWORD` no ambiente antes de rodar `pnpm setup:api`. Caso não configure, a senha inicial exigida é `12345678`; altere-a imediatamente pelo menu da conta (**Alterar senha**), que solicita a senha atual. O valor da senha inicial não está no arquivo `.env.example`. A conta existente mantém sempre o hash atual; mudar essa variável depois que ela foi criada não redefine a senha.

A conta principal inicial é:

- **E-mail:** `faetec@gmail.com`
- **Senha inicial:** `12345678` (somente na primeira criação)
- **Nome e permissão:** `FAETEC` · `SUPER_ADMIN`

O seed também cria contas fictícias de moradores e funcionários para demonstração; a senha inicial delas é a mesma senha configurada para o administrador principal. Os e-mails usam o domínio de teste `hestia.example.test`. Os CPFs do seed são sintéticos, gerados para validação de formato e destinados somente à demonstração.

## Executar

Em terminais separados, na raiz do projeto:

```bash
pnpm dev:api
pnpm dev
```

Abra `http://localhost:3000`. A API fica em `http://localhost:4000`; verificação de saúde: `http://localhost:4000/api/health`; documentação interativa: `http://localhost:4000/docs`. O Vite encaminha as solicitações `/api` para a API.

## Papéis e segurança

- **SUPER_ADMIN:** conta principal permanente; pode criar, editar, desativar e redefinir a senha de administradores comuns. A área **Administradores** e as rotas correspondentes são protegidas no backend e na interface.
- **ADMIN:** administra moradores, funcionários, blocos, unidades e as áreas operacionais. Não pode criar outro ADMIN pela API nem alterar, desativar ou remover o SUPER_ADMIN.
- **PORTER (funcionário):** conta própria vinculada ao cadastro do funcionário; tem permissões de portaria, encomendas, manutenção e consulta de unidades.
- **RESIDENT (morador):** acessa os módulos destinados a moradores e somente suas unidades/veículos/reservas conforme as regras existentes.

Senhas são armazenadas com Argon2id. Cadastros de moradores e funcionários exigem e-mail, senha com pelo menos 8 caracteres e confirmação; CPFs são validados e duplicatas são rejeitadas. O e-mail é único. A API bloqueia usuários inativos e verifica as permissões no servidor. Senhas não são exibidas, e administradores podem redefinir a senha de moradores e funcionários. Funcionários antigos que ainda não tinham conta podem receber acesso ao editar o cadastro e preencher e-mail e senha.

## Banco de dados e preservação

- SQLite padrão: `backend/hestia.db`.
- As migrações Alembic são aplicadas no setup e em cada inicialização da API.
- A migração nova é aditiva: cria o vínculo opcional entre funcionário e conta e uma tabela de marcador do bootstrap; não remove as tabelas existentes.
- O vínculo de funcionários é opcional para preservar cadastros legados sem inventar credenciais. O índice único parcial de CPF é criado quando os dados preexistentes permitem; a API também valida unicidade.
- O seed é executado uma vez apenas quando o banco está vazio. Bancos que já contêm dados não recebem registros demonstrativos por cima.
- Para gerar uma cópia consistente do banco em uso, execute `pnpm db:backup`. Os arquivos de backup ficam em `backend/backups/`; copie-os para fora do computador periodicamente.

As entidades preservadas são `User`, `Block`, `Unit`, `Resident`, `ResidentUnit`, `Employee`, `Space`, `Reservation`, `VisitorAccess`, `Package`, `Maintenance`, `Vehicle`, `Notice` e `Notification`; `SystemSetting` registra o bootstrap demonstrativo.

## Comandos úteis

```bash
pnpm setup:api   # instala backend, migra e inicializa o sistema
pnpm db:migrate  # aplica migrações pendentes
pnpm db:backup   # backup consistente do SQLite
pnpm test        # testes da API e autorização
pnpm build       # build de produção do frontend
```

A criação de administradores comuns é feita somente pela área **Administradores**, autenticada como `SUPER_ADMIN`; não há comando de terminal que contorne essa autorização.

## Funcionalidades existentes preservadas

O projeto mantém seus módulos de contas, blocos, unidades, funcionários, moradores, espaços coletivos, reservas, visitantes/prestadores, correspondências, manutenções, veículos, avisos e notificações. Reservas concorrentes continuam protegidas contra sobreposição. Notificações são internas ao sistema: não há envio por SMS, e-mail ou push externo.

## Cuidados antes de produção

A senha padrão `12345678` é fraca e serve apenas para a primeira instalação de demonstração: configure outra senha antes de inicializar em ambiente real. Configure HTTPS, backups externos, armazenamento e rotação de segredos, monitoração e política de retenção antes de expor a API publicamente. O arquivo `backend/.env` e o banco local não devem ser publicados ou compartilhados.
