// Conferência semanal do Estoque FINI: lê o banco (sem gravar nada) e abre um aviso (issue) no GitHub.
// O GitHub manda o aviso por e-mail ao Marcelo. Não coloca nomes de funcionários nem valores de folha no aviso.
// Uso local: node .github/scripts/conferencia-semanal.mjs --so-mostrar
import { lerColecao, lerDocumento } from "./firestore.mjs";

const SO_MOSTRAR = process.argv.includes("--so-mostrar");
const fuso = d => new Date(d.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
const hoje = fuso(new Date());
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const br = s => (s ? String(s).slice(0, 10).split("-").reverse().join("/") : "—");
const diasDesde = s => Math.floor((hoje - fuso(new Date(String(s).length === 10 ? `${s}T12:00:00-03:00` : s))) / 86400000);

const alertas = [], ok = [], info = [];

// 1) Contagens de Itens e Balas
for (const [col, nome] of [["fini_estoque_quiosque", "Itens"], ["fini_balas_kg", "Balas"]]) {
  const docs = await lerColecao(col);
  const datas = Object.keys(docs).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  const ultima = datas[datas.length - 1];
  if (!ultima) { alertas.push(`**Contagem de ${nome}:** nenhuma contagem encontrada.`); continue; }
  const idade = diasDesde(ultima);
  const presos = datas.filter(d => docs[d].rascunho === true && diasDesde(d) >= 1);
  if (idade > 8) alertas.push(`**Contagem de ${nome}:** a última é de ${br(ultima)} (${idade} dias). A contagem semanal ficou para trás.`);
  else ok.push(`Contagem de ${nome} em dia (última ${br(ultima)}).`);
  if (presos.length) alertas.push(`**Contagem de ${nome} sem "Salvar o dia":** ${presos.slice(-4).map(br).join(", ")} ficou(aram) só como rascunho. Abra a data na aba ${nome} e clique em **Salvar o dia**.`);
}

// 2) Vendas diárias (lidas também pelo Contas a Pagar)
{
  const faltando = [];
  for (let i = 1; i <= 7; i++) {
    const d = new Date(hoje); d.setDate(d.getDate() - i);
    const mes = iso(d).slice(0, 7), dia = String(d.getDate()).padStart(2, "0");
    const doc = await lerDocumento(`fini_vendas_diarias/${mes}`);
    const v = doc && doc.dias && doc.dias[dia];
    if (!v || !(Number(String(v.vendas ?? "").replace(",", ".")) > 0)) faltando.push(br(iso(d)));
  }
  if (faltando.length) alertas.push(`**Vendas diárias sem lançamento** nos últimos 7 dias: ${faltando.reverse().join(", ")}. O Contas a Pagar também usa esses números.`);
  else ok.push("Vendas diárias dos últimos 7 dias lançadas.");
}

// 3) Catálogo do portal
const catalogo = (await lerDocumento("fini_catalogo_compras/atual")) || {};
{
  const quando = (catalogo.atualizacao && catalogo.atualizacao.data) || catalogo.atualizadoEm;
  const idade = quando && /^\d{4}-/.test(String(quando)) ? diasDesde(quando) : null;
  const versao = String((catalogo.atualizacao && catalogo.atualizacao.versaoExtensao) || "");
  if (idade === null || idade > 7) alertas.push(`**Catálogo** sem atualizar há ${idade ?? "?"} dias. Aba Catálogo › **Atualizar catálogo** (com a extensão 2 no Chrome).`);
  else ok.push(`Catálogo atualizado em ${br(quando)}.`);
  if (versao && !versao.startsWith("2")) alertas.push(`**Extensão antiga (${versao})** fez a última leitura do catálogo. Instale a versão 2 (pasta extensao-catalogo-fini).`);
  const revisar = (catalogo.produtos || []).filter(p => p.revisar).map(p => p.nome);
  if (revisar.length) info.push(`Produtos marcados "Conferir no portal": ${revisar.join(", ")}.`);
}

// 4) Vínculos com a contagem
{
  const cfg = (await lerDocumento("fini_config/catalogo")) || {};
  const vin = ((await lerDocumento("fini_catalogo_compras/vinculos")) || {}).vinculos || {};
  const nomes = [...(cfg.itens || []).map(n => `item::${n}`), ...(cfg.balas || []).flatMap(c => (c.itens || []).map(n => `bala::${n}`))];
  const porId = new Map((catalogo.produtos || []).map(p => [String(p.id), p]));
  const pendentes = nomes.filter(k => !vin[k]);
  const semCompra = Object.entries(vin).filter(([k, v]) => nomes.includes(k) && v && v.origem !== "manual" && (!porId.get(String(v.catalogoId)) || porId.get(String(v.catalogoId)).disponivelCompra === false));
  if (pendentes.length) info.push(`${pendentes.length} nome(s) da contagem sem vínculo com produto do portal (aba Catálogo › Vincular produtos › Pendentes). Sem vínculo, o item fica fora da valorização e da sugestão de compra.`);
  if (semCompra.length) info.push(`${semCompra.length} vínculo(s) apontam para produto que o portal não vende agora (filtro **Sem compra no portal**).`);
  if (!pendentes.length && !semCompra.length) ok.push("Todos os nomes da contagem têm vínculo com produto à venda.");
}

// 5) Folha de ponto × escala (só contagens: o aviso não leva nomes). Detalhe com nomes: assistente conferente-ponto.
{
  const { conferirPonto, resumoSemNomes } = await import("./ponto-semanal.mjs");
  const mesAtual = iso(hoje).slice(0, 7);
  const ant = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
  const meses = [`${ant.getFullYear()}-${String(ant.getMonth() + 1).padStart(2, "0")}`, mesAtual];
  const linhas = [];
  for (const mes of meses) {
    const achados = conferirPonto({ ponto: await lerDocumento(`fini_folha_ponto/${mes}`), escala: await lerDocumento(`fini_escala/${mes}`), mes, hojeIso: iso(hoje) });
    const r = resumoSemNomes(achados);
    if (r.length) linhas.push(`${br(mes + "-01").slice(3)}: ${r.join("; ")}`);
  }
  if (linhas.length) alertas.push(`**Folha de ponto para conferir** (aba Folha de Ponto, ou peça ao Claude o assistente conferente-ponto para ver nomes e dias): ${linhas.join(" · ")}.`);
  else ok.push("Folha de ponto bate com a escala (mês atual e anterior).");
}

// 6) Backup semanal (feito pelo outro passo deste fluxo)
if (process.env.BACKUP_STATUS) (process.env.BACKUP_STATUS.startsWith("ok") ? ok : alertas).push(process.env.BACKUP_STATUS.replace(/^ok:\s*/, ""));

const titulo = `Conferência semanal ${br(iso(hoje))} — ${alertas.length ? `⚠️ ${alertas.length} aviso(s)` : "✅ tudo certo"}`;
const corpo = [
  alertas.length ? `## ⚠️ Precisa de atenção\n${alertas.map(a => `- ${a}`).join("\n")}` : "## ✅ Nada urgente esta semana",
  info.length ? `## ℹ️ Para melhorar\n${info.map(a => `- ${a}`).join("\n")}` : "",
  ok.length ? `## Conferido e certo\n${ok.map(a => `- ${a}`).join("\n")}` : "",
  "---\n_Gerado automaticamente toda segunda pelo GitHub (só leitura do banco). Este aviso é fechado sozinho quando sair o da semana seguinte._",
].filter(Boolean).join("\n\n");

if (SO_MOSTRAR || !process.env.GITHUB_TOKEN) { console.log(`# ${titulo}\n\n${corpo}`); process.exit(0); }

const repo = process.env.GITHUB_REPOSITORY, api = `https://api.github.com/repos/${repo}`;
const gh = (url, opt = {}) => fetch(url, { ...opt, headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" } });
await gh(`${api}/labels`, { method: "POST", body: JSON.stringify({ name: "conferencia-semanal", color: "e6007e", description: "Aviso automático da conferência semanal" }) });
const abertos = await (await gh(`${api}/issues?state=open&labels=conferencia-semanal&per_page=50`)).json();
for (const i of Array.isArray(abertos) ? abertos : []) await gh(`${api}/issues/${i.number}`, { method: "PATCH", body: JSON.stringify({ state: "closed", state_reason: "completed" }) });
const novo = await (await gh(`${api}/issues`, { method: "POST", body: JSON.stringify({ title: titulo, body: corpo, labels: ["conferencia-semanal"], assignees: [repo.split("/")[0]] }) })).json();
console.log(`${titulo}\n${novo.html_url || JSON.stringify(novo)}`);
