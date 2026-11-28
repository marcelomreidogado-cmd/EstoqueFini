---
name: consultar-banco
description: Consulta (só leitura) o Firestore do Estoque FINI — contagens, balas, catálogo, vínculos, vendas diárias, escala, ponto — para responder perguntas ou investigar problemas sem abrir o sistema. Use quando pedirem números, conferência de dados ou diagnóstico no banco real.
---

# Consultar o banco do Estoque FINI (somente leitura)

Projeto Firebase: **`ficha-tecnica-burger`** (o Firebase do Mac costuma estar com outro projeto ativo — por isso **sempre passe o caminho completo**).

## Caminhos de leitura, em ordem
1. **Conector Firebase do Mac** (plugin firebase): `firestore_get_document`, `firestore_list_documents`, `firestore_query_collection`, `firestore_list_collections`, com
   `name`/`parent` = `projects/ficha-tecnica-burger/databases/(default)/documents/<coleção>/<doc>`.
   As ferramentas que gravam ou apagam estão **bloqueadas** em `.claude/settings.json` (permissions.deny).
2. **Navegador** (se o Mac não responder): abrir `https://marcelomreidogado-cmd.github.io/EstoqueFini/estoque.html` e usar `db.collection(...).get()` em JavaScript — só leituras.
3. **API REST** (GitHub Actions e scripts): `.github/scripts/firestore.mjs` (`lerDocumento`, `lerColecao`). Da nuvem do Claude a API costuma ser bloqueada (403 no proxy).

## Mapa das coleções
| Coleção | Documento | Conteúdo |
|---|---|---|
| `fini_estoque_quiosque` | `AAAA-MM-DD` | contagem de Itens: `itens{nome: qtd}`, `observacoes`, `rascunho` |
| `fini_balas_kg` | `AAAA-MM-DD` | `baleiros`, `pesosBrutos`, `pesos` (líquido), `pacotes`, `rascunho` |
| `fini_config` | `catalogo` / `funcionarios` | nomes de itens e balas por categoria / equipe |
| `fini_catalogo_compras` | `atual` / `vinculos` / `pedido_rascunho` | produtos do portal / vínculo nome da contagem → produto / pedido em montagem |
| `fini_vendas_diarias` | `AAAA-MM` | `dias.DD.{vendas,tc}` — **lido pelo Contas a Pagar** |
| `fini_escala`, `fini_folha_ponto` | por mês | escala e ponto (dados de funcionários: não copiar para lugares públicos) |
| `fini_backups_*` | | cópias antes de gravações importantes |
| `fini_auditoria` | | registro de cada gravação (≈9 mil docs) |

## Regras
- **Nunca gravar** por este caminho. Correção de dado no banco: fazer pelo próprio sistema ou com backup antes (`fini_backups_*`) e conferência depois — e só com o Marcelo pedindo.
- Ao responder, diga de onde veio o número (coleção/documento e data) e não exponha nomes de funcionários fora do necessário.
