---
name: publicar-versao
description: Publica uma nova versão do Estoque FINI no GitHub Pages — sobe a versão nos 4 lugares, confere sintaxe e testes, faz o commit em português, envia para a main e confirma no site publicado. Use quando uma mudança no estoque.html estiver pronta para ir ao ar.
disable-model-invocation: true
---

# Publicar versão do Estoque FINI

O Marcelo pediu: quando uma alteração passar nos testes, publicar sem pedir confirmação de novo.

1. **Conferir** com a skill `conferir-estoque` (precisa terminar em `TUDO OK`). Se falhar, corrigir antes — não publicar.
2. **Subir a versão** (data de hoje, número +1, nos 4 lugares de uma vez):
   ```bash
   python3 .claude/skills/publicar-versao/scripts/versao.py subir "DESCRICAO_CURTA"
   ```
3. **Registrar no fim do estoque.html** um comentário de uma linha: `<!-- Versao VNN AAAA-MM-DD: o que mudou -->`.
4. **Commit em português** explicando o que muda para quem usa o sistema, com as linhas de atribuição da sessão.
5. **Enviar:** `git -c push.negotiate=true push origin HEAD:main`.
   O hook `antes-do-push.sh` bloqueia se a sintaxe quebrou, se a versão não bate nos 4 lugares ou se o sistema mudou sem subir a versão.
6. **Confirmar no ar** (1–2 min depois): abrir `https://marcelomreidogado-cmd.github.io/EstoqueFini/estoque.html?v=<número>` e checar que `FINI_BUILD` mostra a nova versão e que não há erro na tela.
7. Responder ao Marcelo em poucas linhas: o que mudou, fotos de antes e depois das telas alteradas e o que não foi testado.

Só a conferência da versão, sem mudar nada:
```bash
python3 .claude/skills/publicar-versao/scripts/versao.py conferir
```
