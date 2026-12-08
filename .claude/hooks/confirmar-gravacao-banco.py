#!/usr/bin/env python3
# Gancho (PreToolUse): qualquer ferramenta que GRAVA no Firebase pede confirmação ao Marcelo antes de rodar,
# venha o conector por onde vier (mcp__firebase__…, mcp__plugin_firebase_firebase__… ou pelo computador
# conectado, mcp__remote-devices__plugin_…_firebase__…). Leitura passa direto.
import json, re, sys

GRAVA = re.compile(r"(firestore_(add|update|delete)_document|firestore_(create|update|delete)_(database|index|backup_schedule)|firestore_delete_backup"
                   r"|realtimedatabase_set_data|auth_update_user|auth_set_sms_region_policy|firebase_deploy|firebase_init|firebase_create_|"
                   r"firebase_update_environment|remoteconfig_update_template|messaging_send_message)$")
try:
    dados = json.load(sys.stdin)
except Exception:
    sys.exit(0)
nome = dados.get("tool_name", "")
if not GRAVA.search(nome):
    sys.exit(0)
entrada = dados.get("tool_input", {}) or {}
alvo = (entrada.get("document") or {}).get("name") or entrada.get("name") or entrada.get("parent") or ""
campos = ", ".join(((entrada.get("updateMask") or {}).get("fieldPaths") or [])[:6])
motivo = "Isto GRAVA no banco real do Firebase"
if alvo: motivo += f" — {alvo.split('/documents/')[-1]}"
if campos: motivo += f" (campos: {campos})"
motivo += ". Antes de gravar: o 'antes' foi guardado em fini_auditoria (ou há backup)? Confirme só se pediu esta mudança."
print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "ask", "permissionDecisionReason": motivo}}, ensure_ascii=False))
