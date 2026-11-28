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
  fini_estoque_quiosque: {
    "2026-11-09": { data: "2026-11-09", rascunho: false, itens: { "AGUA MINERAL S/ GAS 500ML": "50" }, observacoes: {} },
    "2026-11-16": { data: "2026-11-16", rascunho: false, itens: { "AGUA MINERAL S/ GAS 500ML": "20" }, observacoes: {} },
  },
  fini_balas_kg: {
    "2026-11-09": { data: "2026-11-09", rascunho: false, baleiros: { "Urso GG 1KG": "3" }, pesosBrutos: { "Urso GG 1KG": "8,000" }, pesos: { "Urso GG 1KG": "5,720" }, pacotes: { "Urso GG 1KG": "2" } },
    "2026-11-16": { data: "2026-11-16", rascunho: false, baleiros: { "Urso GG 1KG": "2" }, pesosBrutos: { "Urso GG 1KG": "4,000" }, pesos: { "Urso GG 1KG": "2,480" }, pacotes: { "Urso GG 1KG": "1" } },
  },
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
  const rel = { largura: [], erros: [], fluxos: {} };
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    for (const aba of MODS) {
      const { ctx, page, erros } = await nova(browser, w, h, aba);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      if (sw > w) rel.largura.push(`${aba}@${w}: ${sw}px`);
      erros.forEach(e => rel.erros.push(`${aba}@${w}: ${e}`));
      await page.screenshot({ path: `${OUT}/${aba}-${w}.png`, fullPage: false });
      await ctx.close();
    }
  }

  let quebrou = null;
  if (!RAPIDO) try {
  // Fluxo Itens: soma, corrigir, salvar, o que fica na tela
  {
    const { ctx, page, erros } = await nova(browser, 1440, 900, "estoque");
    const campo = page.getByLabel("Quantidade de AGUA MINERAL S/ GAS 500ML", { exact: true });
    await campo.click(); await campo.fill("5"); await campo.press("Enter"); await page.waitForTimeout(250);
    await campo.click(); await campo.fill("3"); await campo.press("Enter"); await page.waitForTimeout(250);
    const somado = await campo.inputValue();
    await page.getByRole("button", { name: /^Corrigir quantidade de AGUA MINERAL S\/ GAS 500ML$/i }).click();
    await campo.fill("4"); await campo.press("Enter"); await page.waitForTimeout(250);
    const corrigido = await campo.inputValue();
    await page.waitForTimeout(1200);
    const rascunho = await page.evaluate(() => (window.__STORE__.fini_estoque_quiosque || {})[Object.keys(window.__STORE__.fini_estoque_quiosque).sort().pop()]);
    await page.getByRole("button", { name: "Salvar o dia" }).click();
    await page.waitForTimeout(800);
    const depoisSalvar = await campo.inputValue();
    const totais = await page.locator(".totbar").innerText();
    const hoje = await page.evaluate(() => { const ks = Object.keys(window.__STORE__.fini_estoque_quiosque).sort(); return window.__STORE__.fini_estoque_quiosque[ks.pop()]; });
    // continuar contando depois de salvar: soma 2 ao 4 salvo
    await campo.click(); await campo.fill("2"); await campo.press("Enter"); await page.waitForTimeout(250);
    const aposSalvarSoma = await campo.inputValue();
    rel.fluxos.itens = { somado, corrigido, rascunhoAutomatico: rascunho && rascunho.rascunho, depoisSalvar, totais: totais.replace(/\s+/g, " "), gravado: { rascunho: hoje.rascunho, agua: hoje.itens["AGUA MINERAL S/ GAS 500ML"] }, aposSalvarSoma, dialogs: page.__dialogs, erros };
    await page.screenshot({ path: `${OUT}/fluxo-itens-depois-salvar.png` });
    await ctx.close();
  }

  // Aparelho lento: timers atrasados não podem reabrir o campo depois de "Corrigir" + Enter
  {
    const timersLentos = `;(()=>{const st=window.setTimeout;window.setTimeout=(f,ms,...a)=>st(f,(ms||0)<5?400:ms,...a);})();`;
    const { ctx, page, erros } = await nova(browser, 390, 844, "estoque", { extra: timersLentos });
    await page.waitForTimeout(1200);
    const campo = page.getByLabel("Quantidade de AGUA MINERAL S/ GAS 500ML", { exact: true });
    await campo.click(); await campo.fill("8"); await campo.press("Enter"); await page.waitForTimeout(300);
    await page.getByRole("button", { name: /^Corrigir quantidade de AGUA MINERAL S\/ GAS 500ML$/i }).click();
    await campo.fill("4"); await campo.press("Enter"); await page.waitForTimeout(900);
    rel.fluxos.aparelhoLento = { valor: await campo.inputValue(), focado: await campo.evaluate(e => e === document.activeElement), erros };
    await ctx.close();
  }
  // Banco lento (celular com internet ruim): digitar enquanto a contagem ainda carrega não pode perder nada
  {
    const lento = `;(()=>{const f0=firebase.firestore;firebase.firestore=()=>{const f=f0();const c0=f.collection;f.collection=n=>{const c=c0(n);const d0=c.doc;c.doc=id=>{const d=d0(id);const g=d.get;d.get=()=>new Promise(r=>setTimeout(()=>r(g()),1800));return d};return c};return f}})();`;
    const { ctx, page, erros } = await nova(browser, 390, 844, "estoque", { extra: lento });
    const campo = page.getByLabel("Quantidade de AGUA MINERAL S/ GAS 500ML", { exact: true });
    await campo.click(); await campo.fill("5"); await campo.press("Enter");
    await campo.click(); await campo.fill("3"); await campo.press("Enter");
    await page.waitForTimeout(3500);
    rel.fluxos.bancoLento = { valor: await campo.inputValue(), erros };
    await ctx.close();
  }
  // Fluxo Balas
  {
    const { ctx, page, erros } = await nova(browser, 390, 844, "balas");
    const bal = page.getByLabel("Quantidade de baleiros de Urso GG 1KG", { exact: true });
    const bruto = page.getByLabel("Peso bruto contado de Urso GG 1KG", { exact: true });
    await bal.click(); await bal.fill("2"); await bal.press("Enter"); await page.waitForTimeout(250);
    await bruto.click(); await bruto.fill("3,5"); await bruto.press("Enter"); await page.waitForTimeout(250);
    const row = page.locator(".bala-count-row", { hasText: "Urso GG 1KG" }).first();
    const linha = (await row.innerText()).replace(/\s+/g, " ");
    await bruto.click(); await bruto.fill("50"); await bruto.press("Enter"); await page.waitForTimeout(250);
    const anomalia = await page.locator(".errmsg").count();
    await page.getByRole("button", { name: /^Corrigir peso bruto contado de urso gg 1kg$/i }).click();
    await bruto.fill("3,5"); await bruto.press("Enter"); await page.waitForTimeout(250);
    await page.getByRole("button", { name: "Salvar o dia" }).click();
    await page.waitForTimeout(800);
    const gravado = await page.evaluate(() => { const ks = Object.keys(window.__STORE__.fini_balas_kg).sort(); return window.__STORE__.fini_balas_kg[ks.pop()]; });
    const totais = (await page.locator(".totbar").innerText()).replace(/\s+/g, " ");
    rel.fluxos.balas = { linha, anomaliaMostrada: anomalia, gravado: { rascunho: gravado.rascunho, bal: gravado.baleiros["Urso GG 1KG"], bruto: gravado.pesosBrutos["Urso GG 1KG"], liquido: gravado.pesos["Urso GG 1KG"] }, totaisDepoisSalvar: totais, dialogs: page.__dialogs, erros };
    await page.screenshot({ path: `${OUT}/fluxo-balas-390.png`, fullPage: false });
    await ctx.close();
  }

  // Catálogo com extensão falsa: v1 (deve ser recusada), v2 completa, v2 incompleta, e envio ao carrinho
  const extensao = versao => `window.__pedidosRecebidos = []; window.addEventListener("message", e => { const d = e.data; if (!d || d.fonte !== "FINI_CATALOGO_APP") return;
      const r = { fonte: "FINI_CATALOGO_EXTENSAO", id: d.id, ok: true, versaoExtensao: "${versao}" };
      if (d.tipo === "ATUALIZAR_CATALOGO") { r.produtos = [];
        for (let i = 0; i < 25; i++) r.produtos.push({ id: String(1000 + i), nome: "NOVO PRODUTO " + i, categoria: "GRANEL", referencia: "N" + i, preco: 10 + i, imagem: "https://sults-bucket.s3.amazonaws.com/fini/ComercialProduto/" + (1000 + i) + "/thumbnail/x.png", multiplo: "" });
        r.produtos.push({ id: "229", nome: "A SAQUINHO FINI FRANQUIA C/ZIP", categoria: "GRANEL", referencia: "321001T00502", preco: 0.28, imagem: "https://sults-bucket.s3.amazonaws.com/fini/ComercialProduto/7/thumbnail/a.png" });
        r.produtos.push({ id: "7", nome: "A SAQUINHO FINI FRANQUIA C/ZIP", categoria: "EMBALAGENS E SAQUINHOS", referencia: "MD9", preco: 0.30, imagem: "https://sults-bucket.s3.amazonaws.com/fini/ComercialProduto/7/thumbnail/a.png", multiplo: "2000" });
        r.totalPortal = window.__TOTAL_PORTAL__ || r.produtos.length;
      }
      if (d.tipo === "ENVIAR_PEDIDO") { window.__pedidosRecebidos.push(d.itens); r.adicionados = d.itens.map(x => ({ id: x.id, quantidade: x.quantidade })); r.indisponiveis = []; r.falhas = []; }
      setTimeout(() => window.postMessage(r, "*"), 30); });`;
  const rodarCatalogo = async (versao, extra = "") => {
    const { ctx, page, erros } = await nova(browser, 1440, 900, "catalogo", { extra: extra + extensao(versao) });
    const nota = await page.locator(".catalog-updated").innerText().catch(() => "");
    await page.getByRole("button", { name: "Atualizar catálogo" }).click();
    await page.waitForTimeout(1500);
    const p = await page.evaluate(() => window.__STORE__.fini_catalogo_compras.atual.produtos);
    return { ctx, page, erros, nota, p };
  };
  {
    const v1 = await rodarCatalogo("1.0.0");
    rel.fluxos.catalogoV1 = { total: v1.p.length, dialogs: v1.page.__dialogs };
    await v1.ctx.close();
    const inc = await rodarCatalogo("2.0.0", "window.__TOTAL_PORTAL__ = 200;");
    rel.fluxos.catalogoIncompleto = { total: inc.p.length, dialogs: inc.page.__dialogs };
    await inc.ctx.close();
    const { ctx, page, erros, nota, p } = await rodarCatalogo("2.0.0");
    const t229 = p.find(x => x.id === "229"), t7 = p.find(x => x.id === "7");
    const q = page.getByLabel("Quantidade de TORTUGAS BR 1KG para o pedido", { exact: true });
    await q.fill("7"); await q.blur(); await page.waitForTimeout(300);
    const qb = page.getByLabel(/^Quantidade de BOLA TESTE/, { exact: false });
    let barra = (await page.locator(".catalog-order-bar").innerText()).replace(/\s+/g, " ");
    page.__dialogs = [];
    await page.getByRole("button", { name: "Enviar ao carrinho FINI" }).click();
    await page.waitForTimeout(800);
    const enviados = await page.evaluate(() => window.__pedidosRecebidos);
    const restante = await page.evaluate(() => window.__STORE__.fini_catalogo_compras.pedido_rascunho);
    rel.fluxos.catalogo = { notaAtualizado: nota, depois229: [t229.nome, t229.preco], depois7: [t7.nome, t7.preco, t7.multiplo], total: p.length, barra, enviados, pedidoRestante: restante && restante.quantidades, dialogs: page.__dialogs, erros };
    await page.screenshot({ path: `${OUT}/catalogo-apos-atualizar.png` });
    await ctx.close();
  }
  // Vincular produtos e Sugestão de compra
  for (const [modo, nomeBotao] of [["vinculos", "Vincular produtos"], ["sugestao", "Sugestão de compra"]]) for (const [w, h] of [[390, 844], [1440, 900]]) {
    const { ctx, page, erros } = await nova(browser, w, h, "catalogo");
    await page.getByRole("button", { name: nomeBotao, exact: true }).click();
    await page.waitForTimeout(700);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    const texto = (await page.locator("main").innerText()).replace(/\s+/g, " ").slice(0, 600);
    rel.fluxos[`${modo}-${w}`] = { sw, erros, texto };
    await page.screenshot({ path: `${OUT}/${modo}-${w}.png` });
    await ctx.close();
  }
  } catch (e) { quebrou = String(e.message || e).split("\n")[0]; for (const c of browser.contexts()) await c.close().catch(() => {}); }
  // ---- conferências: o que tem de ser verdade ----
  const falhas = [];
  if (quebrou) falhas.push("Um fluxo travou: " + quebrou);
  const conferir = (ok, msg) => { if (!ok) falhas.push(msg); };
  conferir(MODS.length >= 5, `Só achei ${MODS.length} abas em MODS`);
  conferir(!rel.largura.length, "Passou da largura da tela: " + rel.largura.join(", "));
  conferir(!rel.erros.length, "Erros de JavaScript: " + rel.erros.slice(0, 5).join(" | "));
  if (!RAPIDO) {
    const f = rel.fluxos, it = f.itens || {}, ba = f.balas || {}, ca = f.catalogo || {};
    conferir(it.somado === "8", `Itens: 5+3 deveria dar 8, deu ${it.somado}`);
    conferir(it.corrigido === "4", `Itens: Corrigir para 4 deu ${it.corrigido}`);
    conferir(it.depoisSalvar === "4", `Itens: depois de salvar a tela mostra ${JSON.stringify(it.depoisSalvar)} (deveria manter 4)`);
    conferir(it.gravado && it.gravado.rascunho === false && it.gravado.agua === "4", `Itens: banco gravou ${JSON.stringify(it.gravado)}`);
    conferir(it.aposSalvarSoma === "6", `Itens: somar 2 depois de salvar deu ${it.aposSalvarSoma}`);
    conferir(f.aparelhoLento && f.aparelhoLento.valor === "4" && !f.aparelhoLento.focado, `Aparelho lento: depois de Corrigir 4 + Enter o campo ficou ${JSON.stringify(f.aparelhoLento)}`);
    conferir(f.bancoLento && f.bancoLento.valor === "8", `Banco lento: digitar 5 e 3 enquanto carregava deu ${f.bancoLento && JSON.stringify(f.bancoLento.valor)} (esperado 8)`);
    conferir(ba.gravado && ba.gravado.liquido === "1,980" && ba.gravado.rascunho === false, `Balas: gravou ${JSON.stringify(ba.gravado)} (líquido esperado 1,980)`);
    conferir(ba.anomaliaMostrada > 0, "Balas: peso de 50 kg não mostrou aviso");
    conferir(f.catalogoV1 && f.catalogoV1.total === 6, "Catálogo: aceitou a extensão antiga 1.x");
    conferir(f.catalogoIncompleto && f.catalogoIncompleto.total === 6, "Catálogo: aceitou leitura incompleta");
    conferir(ca.depois229 && ca.depois229[0] === "TORTUGAS BR 1KG", `Catálogo: leitura misturada trocou o produto 229 para ${ca.depois229 && ca.depois229[0]}`);
    conferir(ca.enviados && ca.enviados[0] && ca.enviados[0].some(x => String(x.id) === "229" && Number(x.quantidade) === 12), `Catálogo: pedido de 7 Tortugas (múltiplo 6) deveria ir como 12: ${JSON.stringify(ca.enviados)}`);
    for (const k of Object.keys(f).filter(k => /^(vinculos|sugestao)-/.test(k))) conferir(f[k].sw <= Number(k.split("-")[1]) && !f[k].erros.length, `${k}: largura ${f[k].sw} ou erros ${f[k].erros}`);
  }
  rel.falhas = falhas; rel.saida = OUT; rel.abas = MODS;
  fs.writeFileSync(`${OUT}/relatorio.json`, JSON.stringify(rel, null, 2));
  await browser.close(); servidor.close();
  if (falhas.length && !RAPIDO) console.log("Detalhe dos fluxos:", JSON.stringify(Object.fromEntries(Object.entries(rel.fluxos).map(([k, v]) => [k, { ...v, texto: undefined, dialogs: (v.dialogs || []).map(d => String(d).slice(0, 120)) }])), null, 1));
  console.log(falhas.length ? `FALHOU (${falhas.length}):\n- ` + falhas.join("\n- ") : `TUDO OK: ${MODS.length} abas em 390 e 1440 px${RAPIDO ? "" : " + fluxos de Itens, Balas, Catálogo, Vínculos e Sugestão"}`);
  console.log(`Fotos e relatório: ${OUT}`);
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
