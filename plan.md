# Plano de implementação — Protótipo de telas Héstia

## Base e objetivo

Este protótipo seguirá os dois documentos HTML do Héstia (gestão de condomínio). O PDF do ASTRA trata de outro sistema e não fará parte deste escopo. Como o ZIP contém documentação, mas nenhum código-fonte do Héstia, o projeto será criado como uma interface web nova.

A entrega será um protótipo navegável e responsivo que apresente os principais fluxos dos perfis **Administrador**, **Porteiro** e **Morador**. Os dados serão demonstrativos e as ações atualizarão apenas o estado temporário do navegador; isto não será autenticação real, nem um sistema conectado a banco de dados.

## Escopo das telas

- **Acesso e início:** tela de login demonstrativa, painel inicial com indicadores e atividade recente, perfil atual e alternância de perfil para visualizar os diferentes menus.
- **Administração:** contas de usuário, blocos, unidades, funcionários, moradores e espaços coletivos; listas com busca/filtros e formulários demonstrativos para criar, visualizar, editar e inativar registros.
- **Reservas:** consulta de espaços e disponibilidade, calendário/lista de reservas, detalhes, filtros por espaço/período e ação demonstrativa de cancelamento; o Morador poderá iniciar uma reserva.
- **Portaria:** registros de visitantes e prestadores com entrada e saída; correspondências/encomendas com recebimento e retirada; manutenções com abertura, consulta, edição e filtros.
- **Comunicação e itens do morador:** mural de avisos, com rascunho/publicação na visão administrativa e leitura na visão do Morador; notificações com envio demonstrativo e leitura; veículos associados à unidade na visão do Morador.

A navegação apresentará somente os módulos compatíveis com o perfil demonstrado. Campos, status e ações serão coerentes com os casos de uso anexados; operações destrutivas ou de cancelamento terão confirmação visual. Formulários, filtros, busca, calendário/listas e notificações de sucesso serão interativos, usando dados fictícios locais.

## Implementação

- **Aplicação:** React + TypeScript + Vite, somente frontend, sem servidor de aplicação e sem banco de dados gerenciado.
- **Runtime:** preservar a porta 3000 já configurada no projeto. Criar o manifesto estático `public/manus-routes.json` com a rota efetivamente servida (`/`); a seleção dos módulos será feita dentro da aplicação.
- **Estrutura proposta:** `src/app/` para o shell e navegação; `src/components/` para elementos reutilizáveis, formulários, modais e tabelas; `src/data/` para dados demonstrativos; `src/pages/` para as visões dos módulos; `src/styles/` para tokens, layout e responsividade; `public/` para manifesto e recursos estáticos.
- **Serviços:** não habilitar login real, servidor, banco ou integrações nesta etapa. As telas de login e as mudanças de estado serão explicitamente demonstrativas; os dados não serão persistidos entre sessões.

## Direção visual

Alternativas consideradas: **modernismo residencial acolhedor** (0,08); **painel cívico neo-brutalista** (0,03); **minimalismo editorial suíço** (0,06). A direção escolhida é o **modernismo residencial acolhedor**.

- **Movimento:** modernismo residencial contemporâneo, com o calor visual de um espaço bem cuidado sem perder a precisão de um painel operacional.
- **Princípios:** leitura rápida de estados; hierarquia nítida para tarefas frequentes; acolhimento sem ornamentos supérfluos; interface acessível e adaptável a telas menores.
- **Filosofia de cor:** bordô profundo como assinatura e referência à identidade dos diagramas de Héstia; fundos marfim e areia reduzem a frieza de um painel administrativo; verde sálvia e âmbar distinguem estados e alertas sem depender apenas da cor.
- **Paradigma de layout:** navegação lateral persistente em desktop, cabeçalho contextual e área de trabalho ampla; em dispositivos menores, a navegação recolhe e as tabelas viram listas legíveis, em vez de comprimir colunas.
- **Elementos de assinatura:** monograma/portal inspirado na ideia de entrada e acolhimento; acentos bordô em ações primárias e navegação selecionada; etiquetas de status suaves e consistentes.
- **Interação:** ações com resposta imediata, confirmação explícita para cancelamentos e inativações, formulários com rótulos claros e mensagens de estado; menus respeitam o perfil selecionado.
- **Animação:** transições curtas e discretas (150–220 ms) em menus, modais e realces; sem movimentos contínuos ou efeitos que atrasem tarefas.
- **Tipografia:** DM Sans para títulos e Inter para interface e dados, com fallback para fontes sem serifa do sistema; hierarquia marcada por tamanho, peso e espaçamento, priorizando a leitura de tabelas.
- **Essência da marca:** “A rotina do condomínio, organizada com cuidado para quem administra, atende e mora.” Personalidade: confiável, acolhedora e clara.
- **Tom de voz:** objetivo, cordial e específico. Exemplos: “A portaria está em dia.” e “Encomenda registrada para a unidade 304.”
- **Logotipo:** símbolo geométrico simples de um portal/porta com um ponto de luz, acompanhado do nome Héstia; evitar ícones genéricos de prédio como identidade principal.
- **Cor de assinatura:** bordô profundo, usado com parcimônia para reconhecimento e foco, sem transformar toda a interface em uma superfície escura.

## Fora do escopo desta etapa

Persistência real, permissões seguras no servidor, envio efetivo de notificações, upload de anexos, integrações externas, regras de negócio transacionais e publicação pública do site. Esses elementos poderão ser planejados depois, se você quiser transformar o protótipo em sistema funcional.
