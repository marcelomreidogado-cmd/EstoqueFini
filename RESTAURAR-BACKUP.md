# Backup semanal do Estoque FINI

Toda segunda às 9h o GitHub copia todas as coleções `fini_*` do Firestore e guarda o arquivo
**criptografado** no ramo [`backups`](../../tree/backups/backups) (`fini-AAAA-MM-DD.json.gz.enc`).
O mesmo fluxo manda um aviso por e-mail com a conferência da semana.

## Para ligar o backup (uma vez)
1. Invente uma senha forte e guarde no seu gerenciador de senhas (sem ela o backup não abre).
2. No GitHub: **Settings › Secrets and variables › Actions › New repository secret**.
3. Nome: `BACKUP_SENHA` · Valor: a senha. Salvar.

## Para abrir um backup (Mac, Terminal)
```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in fini-2026-12-01.json.gz.enc -out fini.json.gz -pass pass:'SUA_SENHA'
gunzip fini.json.gz   # gera fini.json com { colecoes: { fini_xxx: { idDoDocumento: {...} } } }
```
Para **voltar** dados ao banco, peça ao Claude: ele confere o arquivo, faz backup do que está no banco agora
e só então grava os documentos escolhidos.
