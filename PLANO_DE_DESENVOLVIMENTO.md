# HÉSTIA — Plano de desenvolvimento e diagnóstico

**Documento oficial de planejamento, acompanhamento e histórico**  
**Versão:** 1.0 — 29/10/2026  
**Situação geral:** backend FastAPI e integração funcional da interface implementados e validados nesta cópia; migração dos dados legados e endurecimento operacional de produção permanecem pendentes.  
**Escopo desta versão:** diagnóstico do ZIP, backend Python/FastAPI/SQLAlchemy/Alembic e integração React com persistência, autenticação, permissões, cadastros, operação, reservas, avisos/notificações e painel. O legado Prisma foi preservado e seus dados não foram migrados.

> Este arquivo passa a ser a referência de planejamento para as próximas etapas. Antes de cada etapa de implementação, registrar aqui escopo, método, arquivos e impactos; depois, atualizar resultados, testes, problemas e status. Não declarar funcionalidade concluída sem teste compatível com o comportamento esperado.

## 1. Objetivo geral

Transformar gradualmente o HÉSTIA — atualmente uma interface de gestão condominial com dados majoritariamente demonstrativos e uma API parcial — em um sistema real, seguro e persistente, preservando a identidade visual e os fluxos úteis existentes.

A arquitetura-alvo definida para o trabalho é **React + TypeScript no frontend; Python + FastAPI no backend; SQLAlchemy como ORM; SQLite como banco inicial (`hestia.db`); e Alembic para migrações**. A arquitetura deverá permitir uma migração futura para PostgreSQL e acomodar integrações futuras sem implementá-las agora.

O trabalho será incremental. A aprovação deste diagnóstico e do plano deverá preceder a implementação e a decisão final sobre como migrar os dados/modelos existentes para a arquitetura-alvo.

## 2. Tecnologias e estado observado

| Camada | Estado encontrado | Direção solicitada |
|---|---|---|
| Frontend | React 19, Vite 7 e JavaScript/ESM em `src/*.js`; CSS centralizado; `lucide-react`. TypeScript aparece como dependência, mas não há componentes `.ts`/`.tsx` no código inspecionado. | Preservar a interface e evoluir para React + TypeScript de modo controlado, sem redesign. |
| Navegação | Módulos selecionados pelo estado de `activeView` dentro de `App`; não foi encontrado roteador com URLs independentes por módulo. | Manter os fluxos existentes; avaliar necessidade de rotas/endereço direto na etapa de contratos, sem mudança visual desnecessária. |
| API existente | Node.js/Express 5, Prisma 6, bcryptjs, JWT, Zod, Helmet, CORS e rate limit. | Python + FastAPI, mantendo contratos compatíveis com a UI quando tecnicamente adequado. |
| Banco existente | SQLite via Prisma; `backend/prisma/schema.prisma` declara o datasource SQLite. O arquivo padrão do banco não estava no ZIP. | SQLite via SQLAlchemy, banco `hestia.db` criado no primeiro início. |
| Migrações | Script usa `prisma db push --accept-data-loss`; não foram encontrados arquivos/diretório de migração versionada. | Alembic com histórico versionado e testes de criação/upgrade. |
| Testes existentes | Um único teste Node testa apenas a existência/formato de `process.version`; não valida API nem banco. | Testes automatizados de integração e regras de negócio, além de verificações do frontend. |

## 3. Arquitetura observada e arquitetura proposta

### 3.1 Estado atual

O frontend fica na raiz (`src/`, `public/`, `vite.config.js`) e a API Node/Express fica em `backend/src/server.js`. `src/api.js` centraliza chamadas HTTP para `/api`; o Vite encaminha esse prefixo à porta 4000. O estado visual, os handlers de ações e os dados de demonstração são coordenados sobretudo em `src/App.js`.

O backend atual oferece autenticação JWT e autorização básica por módulo no servidor, além de alguns endpoints REST. Há integração efetiva de login e listagem no frontend; os métodos de escrita existentes no cliente ainda não são ligados às ações dos formulários. O dashboard, avisos, notificações e diversas ações ainda usam estado local e/ou valores fixos.

### 3.2 Arquitetura-alvo a detalhar após aprovação

Separar frontend e backend, sem reestruturar o visual: configuração e ambiente; conexão e sessão de banco; models SQLAlchemy; schemas de entrada/saída; serviços de regras de negócio; repositories quando trouxerem benefício; routers FastAPI; autenticação/autorização; migrações Alembic; e testes. O SQLite será o banco inicial, com dependências e acesso encapsulados para facilitar PostgreSQL no futuro.

Não foi tomada decisão nesta etapa sobre refresh tokens, mecanismo de atualização em tempo real, repositórios para todos os modelos ou estratégia de migração de dados do Prisma. Essas escolhas precisam ser registradas antes das respectivas implementações.

## 4. Diagnóstico do frontend e dados demonstrativos

### 4.1 Estrutura e módulos

- `src/App.js`: sessão em memória, navegação, distribuição de handlers, estado de registros e dados locais.
- `src/api.js`: funções de login, listagem, criação, mudança de status e exclusão; token Bearer guardado somente em variável de memória.
- `src/data/mockData.js`: configuração das tabelas/formulários e registros de demonstração.
- `src/pages/`: painel, login, telas CRUD e telas especiais de reservas, avisos e notificações.
- `src/components/`: shell de navegação, marca, modais e confirmação.
- `src/styles.css`: sistema visual completo, com identidade bordô, marfim, sálvia e âmbar e ajustes responsivos.

A interface contempla os perfis Administrador, Porteiro e Morador. A troca de perfil no shell é explicitamente demonstrativa: troca estado visual no cliente e não representa uma nova identidade autenticada. Preservar marca, paleta, hierarquia, calendário/lista, modais, confirmações e responsividade.

### 4.2 Uso de mocks e pontos sem persistência

- `src/data/mockData.js` mantém registros fictícios para contas, blocos, unidades, funcionários, moradores, espaços, reservas, acessos, encomendas, manutenção e veículos, além de opções de formulário com nomes/unidades fixos.
- O dashboard tem indicadores, atividade, agenda, nomes e datas fixos. A página especial de reservas usa estado local para criar/alterar/cancelar; sua validação no cliente considera espaço/data, mas não compara horários.
- Avisos e notificações permanecem em estado local de demonstração; leitura, publicação, exclusão e envio não são persistidos e não há entrega externa de mensagem.
- Formulários CRUD, edição, exclusão/inativação e transições de status alteram `useState`; o cliente possui funções de escrita HTTP, mas os handlers examinados não as chamam.
- A interface combina listas recebidas do backend com `initialData`, de modo que registros de demonstração podem permanecer como fallback. O carregamento agrupado com `Promise.all` pode falhar em conjunto; não foram observados estados de carregamento/erro próprios por módulo.
- O mês inicial e datas do calendário/painel estão fixos em outubro de 2026. A paginação visual das tabelas está desabilitada.
- A identidade de morador e a unidade em ações especiais são valores fictícios fixos (Camila Santos / Ipê 304). O token não sobrevive à recarga; não foi observado fluxo de revogação de token.

### 4.3 Módulos por perfil preservados

- **Administrador:** dashboard, usuários, blocos, unidades, funcionários, moradores, espaços coletivos, reservas, visitantes/prestadores, correspondências, manutenções, avisos e notificações.
- **Porteiro:** dashboard, visitantes/prestadores, correspondências e manutenções.
- **Morador:** dashboard, reservas, avisos, veículos e notificações.

## 5. Modelo de dados existente

Foi inspecionado `backend/prisma/schema.prisma`. Ele contém **14 modelos**, não um documento de modelo de aproximadamente 25 tabelas: `User`, `Block`, `Unit`, `Resident`, `ResidentUnit`, `Employee`, `Space`, `Reservation`, `VisitorAccess`, `Package`, `Maintenance`, `Vehicle`, `Notice` e `Notification`.

Relações identificadas: bloco–unidades; residente–unidade N:N por `ResidentUnit`; usuário–residente 1:1 opcional; unidade com veículos, reservas, encomendas, acessos, manutenções e vínculos de moradores; espaço–reservas; reserva com unidade e usuário/residente; aviso com autor; notificação com destinatário opcional. Há enums de papel e status, chaves únicas compostas, FKs e alguns índices.

**Lacuna de escopo a resolver:** não foi encontrado no ZIP um modelo separado, uma especificação ou migração que defina as cerca de 25 tabelas mencionadas nas instruções. O schema disponível contém 14 modelos e é a única estrutura relacional legível encontrada. Não ampliar nem descartar entidades por suposição: confirmar se existe material complementar e reconciliar os 14 modelos presentes com o planejamento completo antes de desenhar tabelas novas. Qualquer ajuste deve ter justificativa técnica documentada.

Observações específicas a revisar no desenho de dados: `Reservation.residentId` referencia `User`; `startTime` e `endTime` são strings; a associação de residente/unidade não permite histórico repetido para o mesmo par pela chave composta; `Notification.audience` é texto livre; `Employee` não se relaciona a usuário; políticas de cascata variam entre relações.

## 6. Funcionalidades: estado observado e pendências

Os status abaixo descrevem a inspeção estática, não testes de funcionamento em execução.

| Módulo/requisito | Situação encontrada | Trabalho futuro principal |
|---|---|---|
| Dashboard | Demonstrativo; números, agenda, atividade e datas estáticos. | Agregações autorizadas, atividade recente e datas reais da API. |
| Usuários/contas | Endpoint de listagem; não há criação de conta pela API. | CRUD, validações, ciclo de vida seguro e gestão de senha/perfil. |
| Moradores | Endpoint de leitura; não há criação persistente completa pelo frontend/API. | Cadastro, alteração, vínculos com unidades, validação e regras de acesso. |
| Funcionários | Listagem e criação no backend; edição completa não mapeada. | CRUD necessário e regras para dados pessoais. |
| Unidades | Leitura; criação/edição não mapeada. | CRUD e integridade com bloco, moradores e histórico. |
| Blocos | Leitura/criação e exclusão administrativa; edição geral não implementada. | CRUD consistente e validação de contagem/vínculos. |
| Visitantes/prestadores e controle de acesso | Leitura, criação e transição de status existem na API; escopo de dados não filtrado por unidade. | Integrar ações; validar unidade, registrar entrada/saída e aplicar escopo de perfil. |
| Reservas | Leitura, criação e status/cancelamento existem; verificação de conflito é incompleta e não atômica. | Regra temporal, autorização do residente, concorrência, transação e testes simultâneos. |
| Espaços coletivos | Leitura/criação; sem edição geral. | CRUD e disponibilidade/regras de uso. |
| Correspondências/encomendas | Leitura, registro e transição de retirada existem. | Conectar UI, validar destinatário/unidade e garantir histórico persistente. |
| Manutenções | Leitura, criação e transição de status existem. | Conectar UI, campos/escopo e histórico de alterações. |
| Avisos | UI local; não constam no mapa de módulos/rotas persistentes do servidor. | API de criação/edição/publicação/consulta e filtragem por perfil. |
| Notificações | UI local; não constam no mapa de módulos/rotas persistentes do servidor. | Destinatários, leitura, permissões e persistência; entrega externa somente com planejamento separado. |
| Veículos | Leitura/criação no backend; não há filtro de registros por unidade/residente. | Provar vínculo/posse no servidor e conectar formulário/CRUD. |
| Relatórios | Não foi identificada página ou API própria. | Definir métricas, exportações, filtros e controle de acesso. |
| Histórico de operações | Não foi identificado modelo de auditoria nem API/tela. | Projetar trilha auditável de ações, atores, datas e alterações relevantes. |
| Atualização em tempo real | Não observada. | Definir necessidade por fluxo (polling, SSE ou WebSocket) antes de adotar mecanismo. |

### 6.1 API e segurança observadas

Rotas examinadas incluem `GET /api/health`, login, `GET /api/auth/me`, leitura genérica, criação parcial, atualização de status de alguns módulos e exclusão administrativa. Os papéis são verificados no servidor para acesso por módulo, mas não há autorização por unidade/registro. Leituras de reservas/veículos permitidas a moradores não filtram os registros por vínculo. Criação de reserva aceita IDs do corpo sem validar que o usuário autenticado pertence à unidade; criação de veículo também recebe unidade do corpo.

JWT de oito horas e hash de senha com bcrypt estão presentes no backend atual. Ainda precisam ser avaliados: sessão após recarga, logout/revogação, credenciais padrão de setup, validação de todos os payloads, autorização em nível de registro, limites de exposição de dados, paginação e erros. A interface não deve ser tratada como controle de segurança.

A checagem de reserva atual faz consulta e gravação em operações separadas, compara apenas igualdade exata de espaço/data/início/fim e não detecta intervalos parcialmente sobrepostos. Não há garantia contra duas requisições concorrentes. Regras de reserva precisam ser formalizadas e impostas pelo backend e banco conforme a estratégia transacional escolhida.

## 7. Divergências documentais e problemas encontrados

1. `plan.md` descreve um protótipo sem servidor/banco/autenticação e um frontend TypeScript; o código atual é JavaScript e contém API Node/Express, SQLite/Prisma e login.
2. `TODO.md` ainda fala em Prisma/MySQL e configuração de credenciais MySQL, enquanto README, `IMPLEMENTATION_STATUS.md` e schema atual descrevem SQLite. O TODO marca avisos/notificações e testes de integração como pendentes.
3. README e `IMPLEMENTATION_STATUS.md` afirmam validações anteriores de setup, build, API e login; essa inspeção não as reproduziu. O único teste presente não executa a API: apenas verifica `process.version`.
4. Setup usa `prisma db push --accept-data-loss`, e não há migração versionada encontrada. O seed apaga e recria várias coleções demonstrativas (reservas, acessos, encomendas, manutenções, veículos, avisos e notificações), sem transação global; não deve ser tratado como rotina segura para dados reais.
5. O ZIP inclui `backend/.env`, embora `.gitignore` tenha padrões para ignorar arquivos `.env`. Os valores não foram copiados para este documento. Tratar qualquer credencial/chave válida contida nele como potencialmente exposta: não versionar/redistribuir, substituir chaves/senhas se forem reais e migrar para configuração segura. O setup também tem valores padrão de desenvolvimento, e README registra credencial local; não usar defaults em produção.
6. Não havia banco `hestia.db` nem arquivos de migração no conteúdo inspecionado do ZIP. A criação automática em primeiro início ainda deve ser comprovada após a migração de stack.
7. O requisito de cerca de 25 tabelas não pode ser reconciliado com os arquivos fornecidos: só foram localizados 14 modelos Prisma.

## 8. Problemas encontrados e riscos priorizados

- **Crítico — escopo/permissão:** dados não são filtrados por unidade/identidade em rotas permitidas; relações enviadas pelo cliente não têm verificação suficiente de posse. Risco de exposição ou alteração cruzada entre unidades.
- **Crítico — reserva simultânea:** validação check-then-insert não é atômica, não detecta sobreposição parcial e não oferece proteção suficiente em concorrência.
- **Alto — segredo/credenciais:** ZIP contém arquivo `.env`; README/setup também mantêm conveniências de credencial local. Determinar validade e rotacionar caso necessário antes de uso real.
- **Alto — mudança de arquitetura:** backend atual é JavaScript/Express/Prisma, enquanto a arquitetura mandatória indicada é Python/FastAPI/SQLAlchemy/Alembic. Migração sem desenho pode perder compatibilidade ou dados.
- **Alto — ausência de migrações e seed destrutivo:** risco de perda de dados e impossibilidade de upgrade reproduzível.
- **Alto — falsa impressão de persistência:** a UI conecta login/leitura parcialmente, mas escritas e comunicação seguem locais; parte dos mocks permanece no estado.
- **Médio — cobertura funcional:** criação/edição faltam em várias entidades; avisos/notificações, relatórios e auditoria não têm API completa.
- **Médio — validação/testes:** teste atual é apenas teste de ambiente Node; documentação de testes prévios não é prova de cobertura automatizada.
- **Médio — documentação inconsistente:** informações de protótipo, MySQL e SQLite coexistem.

## 9. Etapas propostas de desenvolvimento

**Status após a autorização do usuário:** etapas de backend e integração foram executadas conforme a tabela atualizada abaixo. A expansão do modelo além das 14 entidades recebidas e a migração de dados legados continuam condicionadas à especificação/decisão do responsável.

| Etapa | Escopo | Status atual |
|---|---|---|
| 0. Diagnóstico e aprovação | Diagnóstico inicial e autorização do usuário para implementação. | Concluída. |
| 1. Reconciliação de domínio e arquitetura | Migração para Python/FastAPI com base somente nas 14 entidades documentadas. | Escopo aplicado às 14 entidades; a especificação das cerca de 25 tabelas e a migração de dados legados ainda precisam de decisão/material do responsável. |
| 2. Fundação do backend Python e persistência | SQLAlchemy, SQLite, Alembic, API e testes iniciais. | Concluída; migração versionada e suíte automatizada aprovadas nesta cópia. |
| 3. Autenticação e autorização | Login JWT, hash Argon2id, criação segura do administrador, RBAC e escopo por unidade. | Concluída para os fluxos cobertos; sessão em memória no frontend e expiração/revogação operacional exigem revisão adicional. |
| 4. Cadastros e estrutura condominial | CRUD e relações documentadas com inativação segura. | Integrada para os módulos existentes; nenhuma aparência foi redesenhada. |
| 5. Operação da portaria | Visitantes, saídas, encomendas, retiradas e manutenções. | Integrada com controles de perfil e persistência. |
| 6. Reservas e concorrência | Validação temporal, escopo de morador e conflito concorrente. | Integrada e testada para intervalos sobrepostos e concorrência no SQLite. |
| 7. Veículos, avisos e notificações | Veículos por unidade, avisos e notificações com escopo de público. | Integrada; não há envio externo de mensagens. |
| 8. Dashboard, relatórios e auditoria | Indicadores atuais no painel e futuras extensões. | Painel conectado aos registros carregados; relatórios dedicados e trilha de auditoria seguem pendentes. |
| 9. Integração final, segurança e qualidade | Build, testes, estados vazios/erro, documentação e revisão operacional. | Build e testes aprovados; revisão de produção, migração do legado e teste E2E em navegador ainda não executados. |

Os arquivos efetivamente criados/modificados e os critérios pendentes estão registrados na seção 19; a tabela acima substitui os status preliminares anotados antes da implementação.

## 10. Decisões técnicas registradas

1. Preservar frontend e identidade visual: nenhuma mudança de cores, marca, layout ou remoção de páginas é proposta neste diagnóstico.
2. A arquitetura solicitada é FastAPI/SQLAlchemy/Alembic; Express/Prisma existente é estado legado a migrar, não arquitetura-alvo equivalente.
3. Não criar tabelas novas com base em suposição. O schema disponível tem 14 modelos; confirmar o planejamento alegado de cerca de 25 tabelas antes da modelagem definitiva.
4. Manter SQLite como banco inicial e preparar portabilidade ao PostgreSQL por isolamento/configuração, sem prometer portabilidade ainda não testada.
5. Separar dados/fixtures demonstrativos de registros persistentes e evitar que falhas de API sejam mascaradas por mocks no modo real.
6. Implementar regras de negócio e permissões no servidor; controles visuais de perfil não são segurança.
7. Não implementar reconhecimento facial, câmeras, controle físico, integrações de notificação ou app mobile nesta fase. Planejar essas integrações separadamente.
8. A atualização em tempo real será escolhida por necessidade demonstrada, não presumida.
9. Não executar setup/seed existente em dados reais: setup usa `--accept-data-loss` e seed remove dados demonstrativos de diversos módulos.
10. Não alterar nem remover nesta etapa arquivos de código, `.env`, seeds, schema existente ou documentação original além de criar este plano.

## 11. Arquivos envolvidos nesta etapa e previsões futuras

### Etapa atual

- **Criado:** `PLANO_DE_DESENVOLVIMENTO.md` na raiz do projeto extraído.
- **Lidos para diagnóstico:** `README.md`, `plan.md`, `TODO.md`, `IMPLEMENTATION_STATUS.md`, manifests/configuração, frontend em `src/`, backend em `backend/`, schema Prisma, seed e teste.
- **Não modificados:** arquivos de código, estilos, schema, seed, ambiente e banco. Não foi iniciado servidor nem executado qualquer código do ZIP.

### Próximas etapas (lista preliminar)

Os arquivos previstos por camada e módulo constam na tabela de etapas. O centro da migração ficará em `backend/` (novo pacote Python, aplicação FastAPI, models/schemas/services/routers, Alembic e testes); a integração ficará em `src/api.js`, `src/App.js`, páginas/componentes indicados. README, `.env.example`, `.gitignore`, manifests e configuração de proxy serão revisados conforme a decisão da Etapa 1. `src/styles.css` só poderá ser alterado para corrigir problema funcional ou de acessibilidade/responsividade necessário, preservando a identidade visual.

## 12. Testes e seus resultados

- **Inspeção estática:** realizada em documentação, schema, rotas e principais páginas/handlers. Resultado: divergências e lacunas descritas neste documento.
- **Build, setup, migração e execução da aplicação:** não executados nesta etapa; sem resultado de runtime a declarar.
- **Testes automatizados do ZIP:** não executados. O teste existente (`backend/test/health.test.js`) não testa serviço, banco nem o endpoint de saúde; apenas verifica a versão Node.
- **Testes futuros obrigatórios:** conexão/criação do SQLite; migração Alembic em banco vazio e upgrade; cadastro, consulta, alteração e exclusão/inativação; integridade referencial; autenticação, sessão e permissões por perfil e unidade; persistência após reinício; reservas sobrepostas e concorrentes; frontend integrado e estados de falha. Resultado de cada teste deverá ser registrado por etapa.

## 13. Status geral das funcionalidades

- **Concluídos nesta cópia:** backend FastAPI persistente, migração Alembic, autenticação/escopos, conexão das telas e ações dos módulos documentados, reservas concorrentes, avisos/notificações internas e indicadores do painel calculados dos dados carregados.
- **Validados:** suíte backend de 10 testes e build de produção Vite passaram na última execução registrada na seção 19.
- **Não concluídos:** migração dos dados Prisma, inventário/especificação das aproximadamente 25 tabelas, relatórios dedicados, auditoria, envio externo, tempo real, teste PostgreSQL e endurecimento/implantação de produção.
- **Observação:** nenhum dado ou usuário de demonstração foi importado; é necessário criar o primeiro administrador pelo CLI.

## 14. Histórico de alterações

| Data | Alteração | Arquivos | Testes/resultado |
|---|---|---|---|
| 29/10/2026 | Análise somente leitura do ZIP; registro da estrutura, dados demonstrativos, backend/schema, divergências, riscos e plano faseado. Nenhuma funcionalidade implementada. | Criado `PLANO_DE_DESENVOLVIMENTO.md`; demais arquivos não modificados. | Nenhum teste de execução realizado; a análise é estática. |

## 15. Registro obrigatório antes/depois de cada etapa

Antes da próxima alteração, acrescentar neste documento: etapa e objetivo; como será executada; arquivos a criar/modificar; dependências e impactos; riscos e critérios de aceite; status inicial. Depois, registrar arquivos realmente afetados, resultado, testes e respectivas saídas, problemas encontrados, decisões/justificativas e status atualizado. Se uma tarefa ficar parcial ou não passar nos testes, manter como pendente/em desenvolvimento e registrar a falha; não marcar como concluída.


## 16. Registro pré-etapa de implementação — 29/10/2026

**Autorização:** o usuário aprovou iniciar a implementação com “Implemente!!”.  
**Etapa iniciada:** migração do backend para a arquitetura-alvo, limitada aos modelos e relações que estão efetivamente documentados no ZIP (14 modelos Prisma). A lacuna das cerca de 25 tabelas continuará explícita; não serão inventadas entidades.  
**Objetivo:** criar uma base Python/FastAPI + SQLAlchemy + Alembic com banco SQLite criado/migrado no primeiro início; portar autenticação e autorização de servidor; expor endpoints para as entidades existentes e adicionar testes automatizados. Manter o frontend e o backend Node/Prisma de legado intactos inicialmente; não alterar CSS nem aparência nesta etapa. A integração dos formulários React, dashboard, avisos/notificações e fluxos visuais é etapa posterior, depois de validar o contrato da nova API.  
**Como será feito:** criar pacote Python organizado em configuração, banco, models, schemas, autenticação/dependências, services, routers e testes; modelar as 14 entidades com FKs/uniques/índices conhecidos; criar migração Alembic inicial; usar `/api` e a porta já encaminhada pelo Vite; documentar execução Python sem executar seed destrutivo legado. Aplicar RBAC no servidor e impor escopo de unidade onde relações autenticadas permitirem. Reserva terá validação de horários e proteção transacional apropriada ao SQLite, com teste concorrente.  
**Arquivos previstos para criação:** `backend/pyproject.toml`, `backend/app/__init__.py`, `backend/app/main.py`, `backend/app/config.py`, `backend/app/database.py`, `backend/app/models/`, `backend/app/schemas/`, `backend/app/auth/`, `backend/app/routers/`, `backend/app/services/`, `backend/alembic.ini`, `backend/alembic/env.py`, `backend/alembic/versions/`, `backend/tests/`.  
**Arquivos previstos para modificação:** `README.md`, `.env.example` e `.gitignore` para apontar a instalação/execução nova, exemplos seguros e exclusão de banco/arquivos sensíveis. `backend/.env`, o frontend, `backend/src/server.js`, `backend/prisma/schema.prisma` e `backend/prisma/seed.js` não serão lidos para expor segredos, apagados ou alterados nesta etapa; o legado ficará preservado até a validação e uma decisão explícita de migração.  
**Impactos:** o backend novo será executável separadamente e coexistirá com o backend antigo. O endpoint `/api` deverá manter os módulos/contratos de leitura onde possível; o frontend atual ainda não chamará os handlers de escrita, portanto essa conexão permanece pendente. Nenhum dado legado será migrado automaticamente nesta etapa; o arquivo `.env` incluído no ZIP será tratado com cautela.  
**Critérios para encerrar esta etapa:** aplicativo FastAPI importa/inicia; Alembic cria `hestia.db` limpo e aplica migração; endpoints de saúde/login e módulos implementados respondem; testes cobrem persistência, relações, CRUD, autorização, validação e conflito de reservas; build visual não é escopo desta etapa. Só marcar concluída se testes executados passarem.  
**Status pré-etapa:** em desenvolvimento; ainda sem alteração de código nesta etapa.


## 17. Resultado da etapa 1 — backend FastAPI inicial (29/10/2026)

**Status:** backend inicial implementado; testes aprovados nesta cópia de trabalho.  
**Arquivos criados:** `backend/pyproject.toml`; módulos em `backend/app/` (configuração, banco, autenticação, models, schemas, routers e CLI de bootstrap do administrador); `backend/alembic.ini`, `backend/alembic/env.py`, template Alembic e revisão inicial `backend/alembic/versions/c7449cfffa7c_initial_hestia_schema.py`; `backend/tests/test_api.py`.  
**Arquivos modificados:** `package.json` (comandos direcionados ao backend Python, preservados atalhos `legacy:*`); `README.md`; `.gitignore`; criado `.env.example` na raiz. Nenhum código legado de `backend/src/`, `backend/prisma/`, frontend ou `backend/.env` foi apagado/modificado nesta etapa.  
**Comportamentos implementados:** aplicação FastAPI; SQLAlchemy com 14 modelos existentes; SQLite e FKs; Alembic com migração inicial; migração automática ao iniciar, incluindo criação do banco vazio; login JWT com hash Argon2id e CLI interativa segura para criar o primeiro administrador; autorização de módulo; leitura/criação/alteração de status/edição/exclusão ou inativação nos módulos implementados; escopo de leitura de reservas/veículos/notificações de morador; endpoints de avisos e notificações; rejeição de reserva com intervalo sobreposto sob `BEGIN IMMEDIATE` no SQLite. O frontend ainda não está ligado aos fluxos de escrita novos.  
**Testes executados:** `python -m compileall -q app tests` passou; import de `app.main` passou; `pytest -q` passou com **9 testes** (saúde/criação do banco, login/identidade, autenticação ausente, CRUD de bloco, RBAC porteiro, escopo de unidade do morador, criação de reserva, conflito por sobreposição e simultaneidade, criação/inativação de morador, retirada de encomenda e escopo/leitura de notificação); `alembic check` reportou `No new upgrade operations detected.` O banco dos testes foi isolado em `/tmp/hestia-fastapi-tests.db`.  
**Problemas encontrados e corrigidos durante a validação:** primeira tentativa identificou configuração de URL do Alembic incorreta; após ajuste, a primeira suíte revelou rota `/health` capturada pelo router genérico e revisão Alembic sem registrar versão devido a início de transação no SQLite; foram corrigidos. O teste concorrente foi ajustado para não iniciar duas aplicações/migrações em paralelo.  
**Avisos remanescentes:** FastAPI/Starlette emite aviso de depreciação do TestClient baseado em HTTPX; não impediu os testes. A etapa não migrou usuários/dados do Prisma, não testou banco PostgreSQL, não completou relatórios/histórico, e não mudou a interface.

## 18. Registro pré-etapa de implementação — integração da interface

**Etapa iniciada após concluir os testes do backend:** conectar os fluxos atuais do React aos endpoints FastAPI sem alterar identidade visual.  
**Objetivo:** fazer login carregar perfil/identidade reais; carregar dados persistidos sem misturar silenciosamente fixtures; conectar criação/edição/transições/inativação/exclusão aos endpoints; conectar reservas, avisos e notificações; impedir a alternância local de perfil como se fosse autenticação; manter resultados e erros do servidor coerentes na interface.  
**Como será feito:** ampliar cliente `src/api.js` para interpretar erros FastAPI e métodos PATCH/mark-read; atualizar `App.js` para buscar cada módulo, chamar API nos handlers e recarregar dados após sucesso; adaptar formulários aos IDs/enumerações da API; atualizar `AppShell.js` para exibir o perfil autenticado em vez de alternância demonstrativa; conectar `SpecialPages.js`; acrescentar dados mínimos do usuário/unidades em `/api/auth/me` se necessário para montar formulários sem identidade fictícia.  
**Arquivos previstos:** modificar `src/api.js`, `src/App.js`, `src/components/AppShell.js`, `src/components/RecordModal.js`, `src/data/mockData.js`, `src/pages/SpecialPages.js`, `src/pages/LoginPage.js` somente quando necessário e `backend/app/routers/auth.py` se for necessária informação contextual; adicionar/ajustar testes backend ou frontend conforme lacunas encontradas.  
**Impactos:** após login, leitura e gravação afetarão o banco local real; instruções de primeiro administrador devem ser usadas antes da tela de login. Formulários que não coletam senha no código atual podem precisar do campo de senha para criação segura de contas/moradores, sem redesenhar o layout. Dashboard permanecerá claramente marcado como pendente se não for conectado nesta etapa.  
**Critérios de encerramento:** build do frontend; fluxos CRUD integrados e testados para os módulos cobertos; backend continua com suíte aprovada; identidade de usuário/perfil vem do servidor; nenhuma ação conectada reporta sucesso antes da confirmação do servidor.  
**Status pré-etapa:** aguardando alterações após este registro; ainda não modificada interface nesta etapa.


## 19. Resultado da etapa 2 — integração funcional e validação (29/10/2026)

**Status:** integração dos módulos documentados concluída nesta cópia; build e testes executados com sucesso. Não significa que a aplicação esteja pronta para produção nem que os dados do backend Prisma tenham sido migrados.

**Arquivos criados nesta etapa:** `backend/app/` (configuração, banco, modelos, schemas, autenticação, CLI, aplicação e routers); `backend/alembic.ini`; `backend/alembic/env.py`; template Alembic e revisão inicial; `backend/pyproject.toml`; `backend/tests/test_api.py`; `.env.example`; `PLANO_DE_DESENVOLVIMENTO.md`.

**Arquivos modificados nesta etapa:** `src/api.js`, `src/App.js`, `src/components/AppShell.js`, `src/components/RecordModal.js`, `src/data/mockData.js`, `src/pages/CrudPage.js`, `src/pages/DashboardPage.js`, `src/pages/SpecialPages.js`, `backend/app/routers/auth.py`, `backend/app/routers/modules.py`, `backend/app/schemas/__init__.py`, `backend/tests/test_api.py`, `README.md`, `TODO.md`, `IMPLEMENTATION_STATUS.md`, `.gitignore` e `package.json`. O código Node/Prisma legado e o `.env` recebido foram preservados; o `.env` não foi incluído na atualização documental nem deve ser redistribuído.

**Implementado na interface/API:** login com identidade do servidor; perfis sem alternância visual como identidade; leitura do banco sem fixtures; CRUD suportado e inativação; opções de unidade/bloco/espaço dinâmicas; criação/edição de vínculos; fluxos de portaria e mudanças de status; reservas com escopo, anonimização de terceiros e conflito temporal; mural persistente; notificações internas com filtro de público e leitura; painel com métricas e agenda montadas a partir dos registros carregados. As notificações não são enviadas por serviço externo.

**Testes finais registrados:** `pnpm build` passou (Vite transformou 1.589 módulos). `pnpm test` passou com **10 testes** em `/tmp/hestia-fastapi-tests.db`, cobrindo saúde, criação de banco, login, autenticação, CRUD/RBAC, vínculos de unidade, escopo/anonimização de reservas, sobreposição e concorrência, notificações e transições da portaria. Em banco temporário separado, `alembic upgrade head` aplicou a revisão inicial e `alembic check` reportou `No new upgrade operations detected.` A suíte emite aviso de depreciação do TestClient/HTTPX, sem falhas.

**Pendências deliberadas:** apenas as 14 entidades efetivamente documentadas no ZIP foram modeladas; a especificação das aproximadamente 25 tabelas não foi fornecida. Não houve migração de registros do Prisma, conversão do frontend JavaScript para TypeScript, teste E2E em navegador, relatórios dedicados, trilha de auditoria, tempo real, envio externo, PostgreSQL ou revisão de implantação/produção. Reconhecer/planejar estas frentes antes de expor o sistema ao público.

**Histórico:** após a autorização “Implemente!!”, foram concluídas a fundação do backend e esta integração incremental. As tabelas de status das seções 9 e 13 e README/TODO/IMPLEMENTATION_STATUS foram atualizados para diferenciar resultado testado de trabalho ainda pendente.


## 20. Pacote de entrega

Foi criado `hestia_work-atualizado-implementado.zip` com 59 arquivos-fonte/documentação. A validação do arquivo confirmou presença do README, do plano, da aplicação FastAPI e da migração inicial. O pacote exclui `backend/.env`, `backend/hestia.db`, outros bancos locais, `node_modules`, `dist`, ambientes virtuais e caches; nenhuma credencial local ou dado de banco foi incluído. A instalação no ambiente destinatário deve seguir o README e criar um novo `.env` configurado pelo próprio responsável.


## 21. Ajuste da prévia — hostname encaminhado

**Solicitação:** o navegador bloqueou o domínio público encaminhado pelo Vite porque `server.allowedHosts` continha apenas um hostname de uma sessão anterior.
**Alteração planejada:** adicionar somente o hostname exato atual da prévia à lista existente em `vite.config.js`, preservar os demais hosts e proxy da API, reiniciar/verificar Vite e não ampliar a permissão para qualquer host.
**Impacto:** permite abrir a prévia pelo domínio desta sessão; sem alteração de dados, autenticação ou funcionalidades.


## 22. Resultado do ajuste da prévia

Adicionado `3000-i14elhnnu76bc8eqv4apl-0ea1be8d.us5.manus.computer` à lista explícita de `server.allowedHosts` em `vite.config.js`, sem remover o host anterior nem permitir hosts arbitrários. O Vite reiniciou pela alteração da configuração e a verificação local com o cabeçalho `Host` exato retornou **HTTP 200** com HTML. API segue saudável; nenhuma alteração no banco temporário ou nas credenciais da prévia foi necessária.

---

## Etapa de remoção do backend legado (29/10/2026)

Registro detalhado em `MIGRACAO_BACKEND.md`. Resumo: removidos `backend/src/`, `backend/prisma/`, `backend/package.json`, `backend/scripts/`, `backend/test/` e artefatos associados; `pnpm-workspace.yaml` e `pnpm-lock.yaml` limpos de Prisma/Express; scripts reescritos para Windows/Linux/macOS (`scripts/hestia.mjs`); adicionados `pnpm db:backup` e geração automática de `JWT_SECRET`; corrigido erro 500 ao criar registros omitindo campos com valor padrão. Esta seção substitui as menções anteriores a "legado preservado".
