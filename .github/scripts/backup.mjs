// Backup de todas as coleções fini_* do Firestore (somente leitura) num arquivo .json.gz.
// Uso: node .github/scripts/backup.mjs <arquivo-saida.json.gz>
// O fluxo semanal CRIPTOGRAFA o arquivo antes de guardar (o repositório é público).
import { gzipSync } from "node:zlib";
import { writeFileSync } from "node:fs";
import { lerColecao } from "./firestore.mjs";

export const COLECOES = [
  "fini_estoque_quiosque", "fini_balas_kg", "fini_catalogo_compras", "fini_config", "fini_vendas_diarias",
  "fini_meta_itens", "fini_escala", "fini_folha_ponto", "fini_caixa", "fini_consumo", "fini_desperdicio",
  "fini_backups_catalogo", "fini_backups_contagem", "fini_backups_escala", "fini_backups_vendas", "fini_auditoria", "fini_diagnostico",
];

const saida = process.argv[2] || "backup.json.gz";
const dados = { projeto: "ficha-tecnica-burger", criadoEm: new Date().toISOString(), colecoes: {} };
const resumo = [];
for (const c of COLECOES) {
  dados.colecoes[c] = await lerColecao(c);
  resumo.push(`${c}: ${Object.keys(dados.colecoes[c]).length}`);
}
const bruto = Buffer.from(JSON.stringify(dados));
writeFileSync(saida, gzipSync(bruto, { level: 9 }));
const total = Object.values(dados.colecoes).reduce((s, x) => s + Object.keys(x).length, 0);
console.log(`backup: ${total} documentos de ${COLECOES.length} coleções, ${(bruto.length / 1048576).toFixed(1)} MB (compactado em ${saida})`);
console.log(resumo.join("\n"));
