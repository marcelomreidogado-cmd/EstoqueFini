#!/usr/bin/env bash
# Hook PreToolUse (Bash): roda checar-publicacao.sh só quando o comando é um git push.
ENTRADA="$(cat)"
CMD="$(printf '%s' "$ENTRADA" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write(String((j.tool_input||{}).command||""))}catch(e){}})')"
if printf '%s' "$CMD" | grep -qE '(^|[;&| ])git( -C [^ ]+)?( -c [^ ]+)* push'; then
  exec "$(dirname "$0")/checar-publicacao.sh"
fi
exit 0
