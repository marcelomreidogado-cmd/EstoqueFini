// V106: varre todas as abas em várias larguras (celular com letra grande/zoom do Safari = tela útil mais estreita, tablet,
// notebook) e acusa campo com valor cortado, texto encavalado, texto saindo da caixa e página mais larga que a tela.
// Uso: node larguras.js   (LARG=340,460 ABAS=vendas FOTO=1 para restringir / tirar fotos)
// Conferência do Estoque FINI com banco FALSO (nunca toca o Firestore real).
// Uso: node conferir.js [--saida pasta] [--arquivo estoque.html] [--rapido]
//   --rapido: só abre as abas e mede a largura (sem os fluxos de contagem/catálogo).
// Sai com código 1 se algo falhar; o resumo fica em <saida>/relatorio.json e as fotos em <saida>/*.png.
const { chromium } = (() => { try { return require("playwright"); } catch (e) { return require(require("path").join(process.env.ESTOQUE_QA_CACHE || require("path").join(process.env.HOME, ".cache/estoque-fini-qa"), "node_modules/playwright")); } })();
const fs = require("fs"), path = require("path"), http = require("http"), { execSync } = require("child_process");
const arg = (nome, padrao) => { const i = process.argv.indexOf(nome); return i > 0 ? process.argv[i + 1] : padrao; };
const RAIZ = execSync("git rev-parse --show-toplevel", { cwd: __dirname }).toString().trim();
const HTML = path.resolve(arg("--arquivo", path.join(RAIZ, "estoque.html")));
const OUT = path.resolve(arg("--saida", "/tmp/estoque-conferencia/" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")));
const RAPIDO = process.argv.includes("--rapido");
const CACHE = process.env.ESTOQUE_QA_CACHE || path.join(process.env.HOME, ".cache/estoque-fini-qa");
fs.mkdirSync(OUT, { recursive: true });
const ler = p => { try { return fs.readFileSync(p, "utf8"); } catch (e) { console.error(`Falta ${p}. Rode antes: bash ${"preparar.sh"}`); process.exit(2); } };
const react = ler(path.join(CACHE, "react/umd/react.production.min.js"));
const reactDom = ler(path.join(CACHE, "react-dom/umd/react-dom.production.min.js"));
const fake = ler(path.join(__dirname, "fake-firebase.js"));
const htmlTexto = ler(HTML);
const MODS = [...(htmlTexto.match(/const MODS = \[([\s\S]*?)\];/) || ["", ""])[1].matchAll(/id: "([a-z0-9_-]+)"/g)].map(m => m[1]);
let BASE = "";

const seed = {
  fini_catalogo_compras: {
    atual: { atualizadoEm: "2026-11-23T19:06:44.445Z", produtos: [
      { id: "7", nome: "A SAQUINHO FINI FRANQUIA C/ZIP", categoria: "EMBALAGENS E SAQUINHOS", referencia: "MD9", preco: 0.28, imagem: "https://sults-bucket.s3.amazonaws.com/fini/ComercialProduto/7/thumbnail/a.png", multiplo: "2000", disponivelCompra: true },
      { id: "229", nome: "TORTUGAS BR 1KG", categoria: "GRANEL", referencia: "321001T00502", preco: 35.25, imagem: "https://sults-bucket.s3.amazonaws.com/fini/ComercialProduto/229/thumbnail/t.png", multiplo: "6", disponivelCompra: true },
      { id: "372", nome: "URSO GG 1KG", categoria: "GRANEL", referencia: "R372", preco: 39.34, imagem: "https://sults-bucket.s3.amazonaws.com/fini/ComercialProduto/372/thumbnail/u.png", multiplo: "", disponivelCompra: true },
      { id: "500", nome: "AGUA MINERAL S/ GAS 500ML CX 12 valor unitário R$ 1,50", categoria: "BEBIDAS", referencia: "AG1", preco: 18, imagem: "", multiplo: "12", disponivelCompra: true },
      { id: "501", nome: "PRODUTO FORA DE LINHA TESTE", categoria: "BEBIDAS", referencia: "X1", preco: 5, imagem: "", multiplo: "", disponivelCompra: false },
      { id: "192", nome: "MINHOCAS BRILHO 500G", categoria: "GRANEL", referencia: "", preco: 16.4, imagem: "", multiplo: "12", disponivelCompra: false, revisar: "Leitura do portal trouxe dados de outro produto" },
    ] },
    vinculos: { coberturaSemanas: "2", vinculos: {
      "item::AGUA MINERAL S/ GAS 500ML": { tipo: "item", nomeContagem: "AGUA MINERAL S/ GAS 500ML", origem: "catalogo", catalogoId: "500", fator: 12, estoqueSeguranca: 0 },
      "bala::Urso GG 1KG": { tipo: "bala", nomeContagem: "Urso GG 1KG", origem: "catalogo", catalogoId: "372", fator: 1, estoqueSeguranca: 0 },
      "item::AGUA MINERAL C/ GAS 500ML": { tipo: "item", nomeContagem: "AGUA MINERAL C/ GAS 500ML", origem: "catalogo", catalogoId: "501", fator: 1, estoqueSeguranca: 0 },
    } },
  },
  // Catálogo de nomes pequeno: deixa as contagens do histórico "completas" (a análise só usa contagens completas).
  fini_config: { catalogo: { itens: ["AGUA MINERAL S/ GAS 500ML", "AGUA MINERAL C/ GAS 500ML", "CHICLE MELAO 200UN"], balas: [{ cat: "Gigantes", itens: ["Urso GG 1KG", "Banana GG 500G"] }] } },
  fini_estoque_quiosque: {
    "2026-11-02": { data: "2026-11-02", rascunho: false, itens: { "AGUA MINERAL S/ GAS 500ML": "30", "AGUA MINERAL C/ GAS 500ML": "10", "CHICLE MELAO 200UN": "120" } },
    "2026-11-09": { data: "2026-11-09", rascunho: false, itens: { "AGUA MINERAL S/ GAS 500ML": "50", "AGUA MINERAL C/ GAS 500ML": "8", "CHICLE MELAO 200UN": "100" } },
    "2026-11-16": { data: "2026-11-16", rascunho: false, itens: { "AGUA MINERAL S/ GAS 500ML": "20", "AGUA MINERAL C/ GAS 500ML": "6", "CHICLE MELAO 200UN": "150" } },
  },
  fini_balas_kg: {
    "2026-11-02": { data: "2026-11-02", rascunho: false, baleiros: { "Urso GG 1KG": "3", "Banana GG 500G": "1" }, pesosBrutos: { "Urso GG 1KG": "9,280", "Banana GG 500G": "2,760" }, pesos: { "Urso GG 1KG": "7,000", "Banana GG 500G": "2,000" }, pacotes: { "Urso GG 1KG": "2" } },
    "2026-11-09": { data: "2026-11-09", rascunho: false, baleiros: { "Urso GG 1KG": "3", "Banana GG 500G": "1" }, pesosBrutos: { "Urso GG 1KG": "8,000", "Banana GG 500G": "2,660" }, pesos: { "Urso GG 1KG": "5,720", "Banana GG 500G": "1,900" }, pacotes: { "Urso GG 1KG": "2" } },
    "2026-11-16": { data: "2026-11-16", rascunho: false, baleiros: { "Urso GG 1KG": "2", "Banana GG 500G": "1" }, pesosBrutos: { "Urso GG 1KG": "4,000", "Banana GG 500G": "2,560" }, pesos: { "Urso GG 1KG": "2,480", "Banana GG 500G": "1,800" }, pacotes: { "Urso GG 1KG": "1" } },
  },
  // Entrada de 36 águas em 05/11: semana 02→09 = 30 + 36 − 50 = saiu 16. Semana 09→16 = 50 − 20 = 30.
  fini_entradas_estoque: { ent_1: { data: "2026-11-05", tipo: "item", nome: "AGUA MINERAL S/ GAS 500ML", quantidade: 36, unidade: "un", origem: "avulsa", removido: false } },
  fini_pedidos_enviados: { portal_31319: { origem: "portal", numeroPortal: "31319", criadoEm: "2026-11-04T12:24:00", status: "enviado", etapa: "Em separação", valor: 220.13, itens: [{ catalogoId: "229", nome: "TORTUGAS BR 1KG", quantidade: 3, preco: 35.25 }, { catalogoId: "372", nome: "URSO GG 1KG", quantidade: 2, preco: 39.34 }, { catalogoId: "500", nome: "AGUA MINERAL", quantidade: 1, preco: 36 }] }, ped_1: { criadoEm: "2026-11-20T10:00:00.000Z", status: "enviado", valor: 36, itens: [{ catalogoId: "500", nome: "AGUA MINERAL S/ GAS 500ML CX 12 valor unitário R$ 1,50", quantidade: 2, preco: 18 }] } },
};

// Escala do mês atual preenchida com as funcionárias fictícias (D_ESC do sistema), para ver nomes reais nos turnos.
{
  const hoje = new Date(), ano = hoje.getFullYear(), mes = hoje.getMonth(), chave = `${ano}-${String(mes + 1).padStart(2, "0")}`;
  const nomes = ["Daphne", "Weslayne", "Leticia"], dias = {};
  for (let d = 1; d <= new Date(ano, mes + 1, 0).getDate(); d++) {
    const dom = new Date(ano, mes, d).getDay() === 0, folga = nomes[d % nomes.length];
    const trab = nomes.filter(n => n !== folga);
    dias[String(d).padStart(2, "0")] = { folga, slots: [...trab, ""].map((nome, i) => ({ hora: dom ? ["11:00", "13:00", "13:00"][i] : ["9:40", "14:00", "13:00"][i], nome })) };
  }
  seed.fini_escala = { ...(seed.fini_escala || {}), [chave]: { dias } };
}
async function nova(browser, w, h, aba, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(`window.__PERSISTIR__=1;window.__SEED__=${JSON.stringify(opts.seed || seed)};\n${fake}\n${opts.extra || ""}`);
  await ctx.route("**/*", route => {
    const u = route.request().url();
    if (u.startsWith(BASE)) return route.continue();
    if (u.includes("react-dom")) return route.fulfill({ body: reactDom, contentType: "text/javascript" });
    if (u.includes("unpkg.com/react")) return route.fulfill({ body: react, contentType: "text/javascript" });
    if (u.includes("gstatic.com/firebasejs") || u.includes("xlsx")) return route.fulfill({ body: "", contentType: "text/javascript" });
    return route.abort();
  });
  const page = await ctx.newPage();
  const erros = [];
  page.on("pageerror", e => erros.push("pageerror: " + e.message));
  page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text())) erros.push("console: " + m.text()); });
  page.on("dialog", d => { (page.__dialogs = page.__dialogs || []).push(d.message()); d.accept(); });
  await page.goto(BASE + "/estoque.html?aba=" + aba);
  await page.waitForTimeout(900);
  return { ctx, page, erros };
}

const mesAtual = new Date().toISOString().slice(0,7);
seed.fini_vendas_diarias = { ...(seed.fini_vendas_diarias||{}), [mesAtual]: { ...((seed.fini_vendas_diarias||{})[mesAtual]||{}), metas: { faturamento: { mensal: "49350,00", intermediaria: "54390,00", super: "58630,00" }, tm: { mensal: "", intermediaria: "", super: "" }, premios: { mensal: "150,00", intermediaria: "250,00", super: "350,00" } } } };
const LARG = (process.env.LARG || "340,390,460,640,900,1280,1440").split(",").map(Number);
const ABAS = process.env.ABAS ? process.env.ABAS.split(",") : [...MODS, "entradas&modo=recebimento", "entradas&modo=caixa"]; // + links da loja
const detector = () => {
  const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"; };
  const out = [], cv = document.createElement("canvas").getContext("2d");
  const nome = e => (e.getAttribute("aria-label") || e.className || e.tagName).toString().slice(0, 40);
  for (const i of document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=date]), select")) {
    if (!vis(i)) continue; const cs = getComputedStyle(i); cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const txt = i.tagName === "SELECT" ? (i.options[i.selectedIndex] || {}).text || "" : (i.value || i.placeholder || "");
    const livre = i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (i.tagName === "SELECT" ? 18 : 0);
    const w = cv.measureText(txt).width; if (txt && w > livre + 1) out.push(`campo cortado "${txt.slice(0,25)}" (${Math.round(w)}>${Math.round(livre)}) [${nome(i)}]`);
  }
  const folhas = [...document.querySelectorAll("main label, main b, main span, main small, main strong, main h1, main h2, main h3, main th, main td, main button, main a, main p, main div")].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()));
  // texto saindo da caixa do cartão
  for (const e of folhas) { const c = e.closest(".goal-card,.panel,.tt,.card,.mbox,td,th,.btn,button"); if (!c || c === e) continue; const a = e.getBoundingClientRect(), b = c.getBoundingClientRect(); const cs = getComputedStyle(c); if (cs.overflowX !== "visible" && c.tagName !== "TD" && c.tagName !== "TH") continue; if (a.right > b.right + 2 || a.left < b.left - 2) out.push(`texto sai da caixa: "${e.textContent.trim().slice(0,30)}" [${nome(c)}]`); }
  // textos sobrepostos
  const rs = folhas.map(e => { const rg = document.createRange(); rg.selectNodeContents(e); return [e, ...[...rg.getClientRects()]]; });
  for (let x = 0; x < rs.length; x++) for (let y = x + 1; y < rs.length; y++) { const [ea, ...ra] = rs[x], [eb, ...rb] = rs[y]; if (ea.contains(eb) || eb.contains(ea)) continue;
    for (const p of ra) for (const q of rb) { const ox = Math.min(p.right, q.right) - Math.max(p.left, q.left), oy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (ox > 4 && oy > 4) { out.push(`texto encavalado: "${ea.textContent.trim().slice(0,25)}" × "${eb.textContent.trim().slice(0,25)}"`); break; } } }
  return { sw: document.documentElement.scrollWidth, problemas: [...new Set(out)].slice(0, 25) };
};
(async () => {
  const servidor = http.createServer((q, r) => { r.writeHead(200, { "content-type": "text/html; charset=utf-8" }); r.end(fs.readFileSync(HTML, "utf8")); }).listen(0, "127.0.0.1");
  await new Promise(r => servidor.on("listening", r)); BASE = `http://127.0.0.1:${servidor.address().port}`;
  const browser = await chromium.launch(); const rel = {};
  for (const aba of ABAS) for (const w of LARG) {
    const { ctx, page } = await nova(browser, w, 860, aba); await page.waitForTimeout(1200);
    const r = await page.evaluate(detector); const k = `${aba}@${w}`;
    if (r.sw > w || r.problemas.length) rel[k] = { sw: r.sw > w ? r.sw : undefined, p: r.problemas };
    if (process.env.FOTO) await page.screenshot({ path: path.join(OUT, `largura-${aba}-${w}.png`), fullPage: true });
    await ctx.close();
  }
  const n = Object.keys(rel).length;
  console.log(n ? "PROBLEMAS DE LAYOUT (campo cortado, texto encavalado ou saindo da caixa, largura):\n" + JSON.stringify(rel, null, 1) : `TUDO OK: ${ABAS.length} abas em ${LARG.join(", ")} px sem campo cortado nem texto encavalado`);
  await browser.close(); servidor.close(); process.exit(n ? 1 : 0);
})();
