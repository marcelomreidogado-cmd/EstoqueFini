#!/usr/bin/env bash
# Extrai o <script> principal do estoque.html (o 2º <script>) e valida com node --check.
# Uso: checar-sintaxe.sh [arquivo]   (padrão: estoque.html na raiz do repositório)
set -uo pipefail
RAIZ="$(git -C "$(dirname "$0")" rev-parse --show-toplevel 2>/dev/null || pwd)"
ARQ="${1:-$RAIZ/estoque.html}"
TMP="$(mktemp -t estoque-script-XXXX).js"
node -e '
const fs=require("fs");const h=fs.readFileSync(process.argv[1],"utf8");
const a=h.indexOf("<script>",h.indexOf("<script>")+1);if(a<0){console.error("script principal não encontrado");process.exit(2)}
const b=h.indexOf("</script>",a);fs.writeFileSync(process.argv[2],h.slice(a+8,b));' "$ARQ" "$TMP" || exit 2
if node --check "$TMP" 2>"$TMP.err"; then echo "sintaxe ok: $(basename "$ARQ")"; rm -f "$TMP" "$TMP.err"; exit 0; fi
echo "ERRO DE SINTAXE no <script> de $(basename "$ARQ") — o sistema ficaria em branco:" >&2
sed "s#$TMP#estoque.html(script)#" "$TMP.err" | head -15 >&2
rm -f "$TMP" "$TMP.err"; exit 2
