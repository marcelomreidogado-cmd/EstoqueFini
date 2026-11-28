#!/usr/bin/env bash
# Conferências antes de publicar (git push). Bloqueia (código 2) se:
#  - o <script> do estoque.html tem erro de sintaxe;
#  - a versão não bate nos 4 lugares (FINI_BUILD, APP_VERSION, <title>, v= do index.html);
#  - o estoque.html mudou em relação ao que está publicado e a versão continua a mesma (o celular ficaria com cache velho).
# Só avisa (não bloqueia) quando a mudança acrescenta estilo solto (style) em telas — regra do CLAUDE.md.
set -uo pipefail
RAIZ="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
cd "$RAIZ"
"$RAIZ/.claude/hooks/checar-sintaxe.sh" >/dev/null || { "$RAIZ/.claude/hooks/checar-sintaxe.sh"; exit 2; }
python3 "$RAIZ/.claude/skills/publicar-versao/scripts/versao.py" conferir || exit 2
git fetch -q origin main 2>/dev/null || true
if git rev-parse -q --verify origin/main >/dev/null && ! git diff --quiet origin/main HEAD -- estoque.html; then
  V_PUB="$(git show origin/main:estoque.html | grep -o 'const APP_VERSION = "[^"]*"' | head -1)"
  V_NOVA="$(grep -o 'const APP_VERSION = "[^"]*"' estoque.html | head -1)"
  if [ "$V_PUB" = "$V_NOVA" ]; then
    echo "BLOQUEADO: o estoque.html mudou, mas a versão continua $V_NOVA. Suba a versão (skill publicar-versao: python3 .claude/skills/publicar-versao/scripts/versao.py subir DESCRICAO)." >&2
    exit 2
  fi
  ESTILOS="$(git diff origin/main HEAD -- estoque.html | grep -E '^\+' | grep -cE 'style: \{|style="' || true)"
  REMOVIDOS="$(git diff origin/main HEAD -- estoque.html | grep -E '^-' | grep -cE 'style: \{|style="' || true)"
  if [ "${ESTILOS:-0}" -gt "${REMOVIDOS:-0}" ]; then
    echo "AVISO: a mudança acrescenta $((ESTILOS-REMOVIDOS)) estilo(s) solto(s) (style). O CLAUDE.md pede classes no CSS, exceto para valores dinâmicos. Confira antes de publicar." >&2
  fi
fi
echo "publicação conferida"
