// Avaliação visual de todas as abas (dados fictícios, sem banco): largura, toque, contraste, letra miúda e estilo solto.
// Uso: node avaliar-visual.js   (FONTE_LARGA=1 simula outra fonte, como a do GitHub; ABAS=escala,ponto só algumas; JSON=1 saída em JSON)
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
const ler = p => { try { return fs.readFileSync(p, "utf8"); } catch (e) { console.error(`Falta ${p}. Rode antes: bash ${path.join(__dirname, "preparar.sh")}`); process.exit(2); } };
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

async function nova(browser, w, h, aba, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(`window.__SEED__=${JSON.stringify(opts.seed || seed)};\n${fake}\n${opts.extra || ""}`);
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

(async () => {
  const servidor = http.createServer((q, r) => { r.writeHead(200, { "content-type": "text/html; charset=utf-8" }); r.end(htmlTexto); }).listen(0, "127.0.0.1");
  await new Promise(r => servidor.on("listening", r));
  BASE = `http://127.0.0.1:${servidor.address().port}`;
  const browser = await chromium.launch();
  const rel = {};
  const MODS_ = process.env.ABAS ? process.env.ABAS.split(",") : MODS;
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    for (const aba of MODS_) {
      const { ctx, page } = await nova(browser, w, h, aba);
      await page.waitForTimeout(500);
      if (process.env.FONTE_LARGA) { await page.addStyleTag({ content: "*{font-family:'DejaVu Sans',Verdana,sans-serif!important}" }); await page.waitForTimeout(300); }
      rel[`${aba}@${w}`] = await page.evaluate((w) => {
        const main = document.querySelector("main,.main,.content") || document.body;
        const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return 1;const [r,g,b]=m.slice(0,3).map(x=>{x=x/255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4)});return 0.2126*r+0.7152*g+0.0722*b;};
        const bgOf=el=>{while(el){const cs=getComputedStyle(el);const b=cs.backgroundColor; if(b&&!/rgba\(0, 0, 0, 0\)|transparent/.test(b)&&!(b.startsWith("rgba")&&parseFloat(b.split(",")[3])<0.5))return b; el=el.parentElement;}return "rgb(255,250,252)";};
        const vis=el=>{const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(el).visibility!=="hidden";};
        const textos=[...main.querySelectorAll("*")].filter(e=>vis(e)&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim().length>1)&&!e.closest(".side"));
        let baixo=[],miudo=0; for(const e of textos){const cs=getComputedStyle(e);const r=(Math.max(lum(cs.color),lum(bgOf(e)))+.05)/(Math.min(lum(cs.color),lum(bgOf(e)))+.05); if(r<4.5&&!e.disabled&&!e.closest("[data-zero]")) baixo.push(e.textContent.trim().slice(0,22)+" "+r.toFixed(1)); if(parseFloat(cs.fontSize)<11) miudo++;}
        const ctrls=[...main.querySelectorAll("button,select,input,a,textarea")].filter(e=>vis(e)&&!e.closest(".side"));
        const toque=ctrls.filter(e=>{const r=e.getBoundingClientRect();return r.height<32||r.width<28;}).length;
        const inline=[...main.querySelectorAll("tr[style],li[style],td[style]")].length;
        const fontes=new Set(textos.map(e=>getComputedStyle(e).fontSize)).size;
        const raios=new Set(ctrls.filter(e=>e.tagName==="BUTTON").map(e=>getComputedStyle(e).borderRadius)).size;
        const btnTam=new Set(ctrls.filter(e=>e.tagName==="BUTTON").map(e=>Math.round(e.getBoundingClientRect().height))).size;
        const h1=document.querySelector("h1")?.innerText; const sub=document.querySelector(".hsub")?.innerText?.slice(0,60);
        const corta=[...main.querySelectorAll("*")].filter(e=>vis(e)&&e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow==="hidden"&&e.children.length===0).length;
        return {sw:document.documentElement.scrollWidth, h1, sub, ctrls:ctrls.length, toque, contrasteBaixo:baixo.length, exemplosBaixo:[...new Set(baixo)].slice(0,4), miudo, inline, fontes, raios, btnTam, corta, altura:document.documentElement.scrollHeight};
      }, w);
      await ctx.close();
    }
  }
  if (process.env.JSON) { console.log(JSON.stringify(rel)); } else {
    const linhas = [["Aba@largura", "Largura", "Toque<32px", "Contraste<4,5", "Letra<11px", "Estilo solto"]];
    for (const [k, v] of Object.entries(rel)) linhas.push([k, (v.sw > Number(k.split("@")[1]) ? "⚠ " : "") + v.sw, v.toque, v.contrasteBaixo, v.miudo, v.inline]);
    const larg = linhas[0].map((_, i) => Math.max(...linhas.map(l => String(l[i]).length)));
    linhas.forEach(l => console.log(l.map((c, i) => String(c).padEnd(larg[i])).join("  ")));
    const piores = Object.entries(rel).filter(([, v]) => v.exemplosBaixo.length).slice(0, 6);
    if (piores.length) { console.log("\nExemplos de pouco contraste:"); piores.forEach(([k, v]) => console.log(`  ${k}: ${v.exemplosBaixo.join(" · ")}`)); }
    const passou = Object.entries(rel).filter(([k, v]) => v.sw > Number(k.split("@")[1]));
    console.log(passou.length ? `\nPASSOU DA LARGURA: ${passou.map(([k]) => k).join(", ")}` : "\nNenhuma aba passa da largura.");
  }

  await browser.close(); servidor.close();
})();
