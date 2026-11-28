# Testar a extensão do Chrome (extensao-catalogo-fini)

```bash
bash .claude/skills/conferir-estoque/scripts/preparar.sh
node .claude/skills/conferir-estoque/scripts/extensao.js
```

- Carrega a pasta `extensao-catalogo-fini` no Chromium completo (modo sem janela), abre o sistema com banco falso
  e aponta `fini.sults.com.br` para um portal **simulado** local (certificado próprio, 100 produtos em páginas de 12).
- Confere: a extensão responde, "Atualizar catálogo" lê 100/100 (prova que ela pede todos os cartões de uma vez),
  "Enviar ao carrinho" coloca 2 produtos e abre a aba do carrinho.
- Não testa o portal real. Para isso, só com o Chrome do Marcelo logado no portal: leitura é segura;
  qualquer teste de carrinho deve ser desfeito (quantidade 0) e o carrinho conferido vazio no fim.
