---
name: avaliar-visual
description: Avalia o visual de todas as abas do Estoque FINI com dados fictícios (sem banco) — largura em 390 e 1440 px, alvos de toque, contraste, letra miúda e estilo solto — e compara antes × depois. Use antes de publicar qualquer mudança visual, quando o Marcelo pedir uma avaliação de design ("olhar todas as abas", "/design-critique") ou depois de mexer em cores, letras ou layout.
---

# Avaliação visual das abas

Tudo com **dados fictícios** (banco falso da conferência; a escala do mês vem preenchida com Daphne, Weslayne e Leticia). Nada lê nem grava no Firebase.

## 1. Medir
```bash
bash .claude/skills/conferir-estoque/scripts/preparar.sh          # uma vez por sessão
node .claude/skills/conferir-estoque/scripts/avaliar-visual.js     # todas as abas, 390 e 1440 px
FONTE_LARGA=1 node .claude/skills/conferir-estoque/scripts/avaliar-visual.js   # simula a fonte do GitHub (pegou 3 px a mais na Escala na V94)
ABAS=escala,ponto node .claude/skills/conferir-estoque/scripts/avaliar-visual.js # só algumas
```
Colunas: **Largura** (⚠ se passa da janela), **Toque<32px** (controles pequenos para o dedo), **Contraste<4,5** (texto difícil de ler; os zeros em cinza `data-zero` não contam), **Letra<11px**, **Estilo solto** (`style` em linha de tabela/lista).

## 2. Olhar as fotos
`node .claude/skills/conferir-estoque/scripts/conferir.js` grava as fotos de todas as abas em `/tmp/estoque-conferencia/<data>/`. Montar pranchas (PIL) de 390 e 1440 px e olhar: o que chama atenção primeiro, ordem de leitura, cor sem motivo (zero colorido), textos cortados, botão desativado parecendo ativo.

## 3. Relatório para o Marcelo (em português)
Formato da avaliação de 07/12/2026: impressão geral → problemas que se repetem em várias abas (tabela Problema | Onde | Gravidade 🔴🟡🟢 | Sugestão) → problemas por aba → hierarquia → acessibilidade → o que está bom → 3 ou 4 prioridades. Oferecer fazer tudo numa versão de teste.

## 4. Ao corrigir
- Padrão vale para **todas as abas** (preferência do Marcelo): resolver na regra comum (CSS geral, `data-zero`, `cards94`, `pointer:coarse`), não tela por tela.
- Rodar de novo com e sem `FONTE_LARGA=1`, mandar fotos de **antes e depois** e dizer o que não foi testado (tablet da loja, dados reais).
