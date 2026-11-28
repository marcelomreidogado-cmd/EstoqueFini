---
name: conferir-estoque
description: Testa o Estoque FINI com banco falso antes de publicar — abre todas as abas em 390 e 1440 px, mede a largura, tira fotos e roda os fluxos de contagem de Itens e Balas, Catálogo (extensão nova/antiga, leitura misturada, pedido), Vínculos e Sugestão. Use depois de qualquer mudança no estoque.html e sempre que pedirem /qa, testar, conferir ou fotos de antes e depois.
---

# Conferir o Estoque FINI

Tudo roda com um **Firebase falso em memória**: nada lê nem grava no banco real.

## 1. Preparar (uma vez por sessão)
```bash
bash .claude/skills/conferir-estoque/scripts/preparar.sh
```
Baixa React 18 UMD e, se faltar, o Playwright/Chromium para `~/.cache/estoque-fini-qa`.

## 2. Fotos de ANTES (se a mudança mexe em tela)
Antes de editar, salve a versão publicada e confira:
```bash
git show origin/main:estoque.html > /tmp/estoque-antes.html
node .claude/skills/conferir-estoque/scripts/conferir.js --arquivo /tmp/estoque-antes.html --saida /tmp/conferencia/antes --rapido
```

## 3. Conferir DEPOIS
```bash
node .claude/skills/conferir-estoque/scripts/conferir.js --saida /tmp/conferencia/depois
```
- Leva cerca de 1 minuto. `--rapido` só abre as abas e mede a largura (uns 25 s).
- Termina com `TUDO OK` (código 0) ou `FALHOU` com a lista do que quebrou (código 1).
- Fotos: `<saida>/<aba>-390.png` e `<aba>-1440.png` de todas as abas de `MODS`, mais `fluxo-*.png`, `vinculos-*.png`, `sugestao-*.png`, `catalogo-apos-atualizar.png`. Resumo em `<saida>/relatorio.json`.

## O que ele garante
- Nenhuma aba passa da largura da tela (390 e 1440 px) e nenhuma dá erro de JavaScript.
- **Itens:** 5+3 = 8; Corrigir troca por 4; depois de "Salvar o dia" os números continuam na tela e o banco recebe `rascunho:false`; somar 2 depois de salvar = 6.
- **Balas:** 2 baleiros + 3,5 kg brutos = 1,980 kg líquido; peso de 50 kg mostra aviso.
- **Catálogo:** recusa extensão 1.x e leitura incompleta; ignora cartão misturado (foto de outro produto); 7 Tortugas com múltiplo 6 vão ao carrinho como 12.
- **Vínculos e Sugestão** abrem sem erro e cabem na tela.

Se uma mudança altera de propósito um desses comportamentos, ajuste a conferência correspondente em `scripts/conferir.js` (bloco "conferências") no mesmo commit.

## 4. Mostrar ao Marcelo
Envie as fotos de antes e depois das telas alteradas (390 e 1440 px) e diga o que **não** foi testado (ex.: banco real, extensão no Chrome dele, portal FINI de verdade).

## Extensão do Chrome
`scripts/conferir.js` simula a extensão com `postMessage`. Para testar a extensão de verdade carregada no Chromium (com portal FINI simulado), veja `extensao.md` nesta pasta.
