#!/usr/bin/env bash
# Hook PostToolUse (Edit/Write/MultiEdit): se o arquivo editado for o estoque.html, valida a sintaxe na hora.
ENTRADA="$(cat)"
ARQ="$(printf '%s' "$ENTRADA" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write(String((j.tool_input||{}).file_path||""))}catch(e){}})')"
case "$ARQ" in
  *estoque.html) exec "$(dirname "$0")/checar-sintaxe.sh" "$ARQ" ;;
esac
exit 0
