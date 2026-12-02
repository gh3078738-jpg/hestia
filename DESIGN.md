# Héstia — Design context

## Direção

**Produto:** protótipo de gestão condominial com áreas para administração, portaria e moradores.

**Público e contexto:** pessoas que precisam resolver tarefas práticas com rapidez — consultar informações, gerir cadastros, acompanhar acessos, reservas, avisos e encomendas. A interface precisa transmitir confiança e acolhimento sem sacrificar densidade operacional.

**Personalidade:** residencial contemporânea, discreta, editorial e confiável. A identidade vem de tipografia, proporções, ritmo e materiais cromáticos; não de efeitos decorativos genéricos.

## Princípios aplicados

- **Tarefa antes do contorno:** títulos e ações descrevem o trabalho; painéis e cartões só agrupam informações que pertencem juntas.
- **Hierarquia antes de efeitos:** tamanho, peso, alinhamento e espaço definem a ordem de leitura; sombra e cor ficam em segundo plano.
- **Sistema consistente:** escala de espaçamento, cantos contidos, linhas suaves e estados interativos compartilhados.
- **Cor com significado:** verde profundo para ação e confiança; papel e pedra para superfícies; areia para atenção; azul acinzentado para informação.
- **Dados legíveis:** tabelas e controles recebem tamanhos mais confortáveis, hover discreto e foco de teclado visível.
- **Movimento funcional:** transições breves para feedback; respeita `prefers-reduced-motion`.
- **Responsividade pragmática:** mantém os fluxos existentes e adapta densidade sem transformar telas operacionais em páginas de marketing.

## Tokens principais

- Verde principal: `#315b4d`
- Verde profundo: `#234638`
- Papel: `#fffefa`
- Fundo pedra: `#f5f4ee`
- Verde névoa: `#e7efe8`
- Areia: `#f4ecdf`
- Texto principal: `#26372f`
- Linha: `#e2e6de`

## Metodologia

A revisão usa princípios do [better-web-ui](https://github.com/aladicf/better-web-ui): hierarquia e composição antes da decoração, redução de padrões genéricos, refinamento de estados, legibilidade e respeito à estrutura técnica existente. Também mantém a direção residencial previamente definida para Héstia, em vez de substituir o produto por um estilo desconectado.

## Limites funcionais

Este projeto permanece um protótipo demonstrativo React + TypeScript + Vite. Os registros e alterações são locais à sessão; não há autenticação real nem persistência de servidor nesta versão.
