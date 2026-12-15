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
      { id: "610", nome: "CH. MELON 200UN", categoria: "GRANEL", referencia: "CHM200", preco: 22.9, imagem: "", multiplo: "1", disponivelCompra: true },
      { id: "192", nome: "MINHOCAS BRILHO 500G", categoria: "GRANEL", referencia: "", preco: 16.4, imagem: "", multiplo: "12", disponivelCompra: false, revisar: "Leitura do portal trouxe dados de outro produto" },
    ] },
    vinculos: { coberturaSemanas: "2", vinculos: {
      "item::AGUA MINERAL S/ GAS 500ML": { tipo: "item", nomeContagem: "AGUA MINERAL S/ GAS 500ML", origem: "catalogo", catalogoId: "500", fator: 12, estoqueSeguranca: 0 },
      "bala::Urso GG 1KG": { tipo: "bala", nomeContagem: "Urso GG 1KG", origem: "catalogo", catalogoId: "372", fator: 1, estoqueSeguranca: 0 },
      "item::CHICLE MELAO 200UN": { tipo: "item", nomeContagem: "CHICLE MELAO 200UN", origem: "catalogo", catalogoId: "610", fator: 200, estoqueSeguranca: 0 },
      "item::AGUA MINERAL C/ GAS 500ML": { tipo: "item", nomeContagem: "AGUA MINERAL C/ GAS 500ML", origem: "catalogo", catalogoId: "501", fator: 1, estoqueSeguranca: 0 },
    } },
  },
  // Catálogo de nomes pequeno: deixa as contagens do histórico "completas" (a análise só usa contagens completas).
  fini_config: { catalogo: { itens: ["AGUA MINERAL S/ GAS 500ML", "AGUA MINERAL C/ GAS 500ML", "CHICLE MELAO 200UN"], balas: [{ cat: "Gigantes", itens: ["Urso GG 1KG", "Banana GG 500G"] }, { cat: "Chicletes", itens: ["Chiclete Melao granel"] }] } },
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
  // Fluxo Itens: digitar troca o número; "+" soma partes e cada parte pode ser apagada; salvar mantém na tela
  {
    const { ctx, page, erros } = await nova(browser, 1440, 900, "estoque");
    await page.waitForTimeout(600);
    const rotulo = "Quantidade de AGUA MINERAL S/ GAS 500ML";
    const campo = page.getByLabel(rotulo, { exact: true });
    await campo.click(); await campo.fill("5"); await campo.press("Enter"); await page.waitForTimeout(250);
    await campo.click(); await campo.fill("3"); await campo.press("Enter"); await page.waitForTimeout(250);
    const trocado = await campo.inputValue();
    await page.getByRole("button", { name: `Somar em partes: ${rotulo.toLowerCase()}` }).click();
    const parte = page.getByLabel(`Próxima parte de ${rotulo}`, { exact: true });
    await parte.fill("4"); await parte.press("Enter"); await page.waitForTimeout(250);
    const somado = await campo.inputValue();
    const conta = await page.locator(".campo62-conta").first().innerText();
    await page.getByRole("button", { name: /^Apagar parte 1: 3$/ }).click(); await page.waitForTimeout(250);
    const aposApagar = await campo.inputValue();
    // contagem às cegas: número muito acima do que tinha + entrou mostra "conte de novo"
    const campoC = page.getByLabel("Quantidade de CHICLE MELAO 200UN", { exact: true });
    await campoC.click(); await campoC.fill("900"); await campoC.press("Enter"); await page.waitForTimeout(300);
    const avisoAlto = await page.locator(".aviso62").count();
    await page.getByRole("button", { name: "Recontei, está certo" }).first().click(); await page.waitForTimeout(250);
    const avisoDepois = await page.locator(".aviso62").count();
    page.__dialogs = [];
    await page.getByRole("button", { name: "Salvar o dia" }).click();
    await page.waitForTimeout(900);
    const depoisSalvar = await campo.inputValue();
    const hoje = await page.evaluate(() => { const ks = Object.keys(window.__STORE__.fini_estoque_quiosque).sort(); return window.__STORE__.fini_estoque_quiosque[ks.pop()]; });
    rel.fluxos.itens = { trocado, somado, conta, aposApagar, avisoAlto, avisoDepois, depoisSalvar, gravado: { rascunho: hoje.rascunho, agua: hoje.itens["AGUA MINERAL S/ GAS 500ML"], partes: (hoje.partes || {})["AGUA MINERAL S/ GAS 500ML"] }, dialogs: page.__dialogs, erros };
    await page.screenshot({ path: `${OUT}/fluxo-itens.png` });
    await ctx.close();
  }
  // Banco lento (internet ruim): digitar enquanto a contagem ainda carrega não pode perder nada
  {
    const lento = `;(()=>{const f0=firebase.firestore;firebase.firestore=()=>{const f=f0();const c0=f.collection;f.collection=n=>{const c=c0(n);const d0=c.doc;c.doc=id=>{const d=d0(id);const g=d.get;d.get=()=>new Promise(r=>setTimeout(()=>r(g()),1800));return d};return c};return f}})();`;
    const { ctx, page, erros } = await nova(browser, 390, 844, "estoque", { extra: lento });
    const campo = page.getByLabel("Quantidade de AGUA MINERAL S/ GAS 500ML", { exact: true });
    await campo.click(); await campo.fill("7"); await campo.press("Enter");
    await page.waitForTimeout(3500);
    rel.fluxos.bancoLento = { valor: await campo.inputValue(), erros };
    await ctx.close();
  }
  // Fluxo Balas: baleiros com − e +, pesagens somadas (baleiros acompanha), peso fora do normal
  {
    const { ctx, page, erros } = await nova(browser, 390, 844, "balas");
    await page.waitForTimeout(600);
    const bal = page.getByLabel("Quantidade de baleiros de Urso GG 1KG", { exact: true });
    await page.getByRole("button", { name: "Aumentar quantidade de baleiros de urso gg 1kg" }).click();
    await page.getByRole("button", { name: "Aumentar quantidade de baleiros de urso gg 1kg" }).click();
    await page.waitForTimeout(200);
    const baleirosBotao = await bal.inputValue();
    const bruto = page.getByLabel("Peso bruto contado de Urso GG 1KG", { exact: true });
    await bruto.click(); await bruto.fill("3,5"); await bruto.press("Enter"); await page.waitForTimeout(250);
    // Banana: pesa baleiro por baleiro
    const rotB = "Peso bruto contado de Banana GG 500G";
    await page.getByRole("button", { name: `Somar em partes: ${rotB.toLowerCase()}` }).click();
    const pes = page.getByLabel(`Próxima pesagem de ${rotB}`, { exact: true });
    await pes.fill("1,8"); await pes.press("Enter"); await page.waitForTimeout(150);
    await pes.fill("1,7"); await pes.press("Enter"); await page.waitForTimeout(250);
    const brutoBanana = await page.getByLabel(rotB, { exact: true }).inputValue();
    const baleirosBanana = await page.getByLabel("Quantidade de baleiros de Banana GG 500G", { exact: true }).inputValue();
    const linhaBanana = (await page.locator(".bala-count-row", { hasText: "Banana GG 500G" }).first().innerText()).replace(/\s+/g, " ");
    page.__dialogs = [];
    await page.getByRole("button", { name: "Salvar o dia" }).click();
    await page.waitForTimeout(900);
    const gravado = await page.evaluate(() => { const ks = Object.keys(window.__STORE__.fini_balas_kg).sort(); return window.__STORE__.fini_balas_kg[ks.pop()]; });
    rel.fluxos.balas = { baleirosBotao, brutoBanana, baleirosBanana, linhaBanana, gravado: { rascunho: gravado.rascunho, bal: gravado.baleiros["Urso GG 1KG"], bruto: gravado.pesosBrutos["Urso GG 1KG"], liquido: gravado.pesos["Urso GG 1KG"], liquidoBanana: gravado.pesos["Banana GG 500G"], pesagens: (gravado.partesPeso || {})["Banana GG 500G"] }, dialogs: page.__dialogs, erros };
    await page.screenshot({ path: `${OUT}/fluxo-balas-390.png`, fullPage: false });
    await ctx.close();
  }
  // Análise semana a semana: tinha + entrou − tem = saiu, e alerta de "sobrou"
  {
    const { ctx, page, erros } = await nova(browser, 1440, 900, "comp");
    await page.waitForTimeout(800);
    await page.selectOption("#semana62", "2026-11-09").catch(() => {});
    await page.waitForTimeout(300);
    const linhaAgua0209 = (await page.locator("tr", { hasText: "AGUA MINERAL S/ GAS 500ML" }).first().innerText()).replace(/\s+/g, " ");
    await page.selectOption("#semana62", "2026-11-16");
    await page.waitForTimeout(300);
    const linhaAgua = (await page.locator("tr", { hasText: "AGUA MINERAL S/ GAS 500ML" }).first().innerText()).replace(/\s+/g, " ");
    const linhaChicle = (await page.locator("tr", { hasText: "CHICLE MELAO 200UN" }).first().innerText()).replace(/\s+/g, " ");
    await page.screenshot({ path: `${OUT}/analise-1440.png` });
    rel.fluxos.analise = { linhaAgua0209, linhaAgua, linhaChicle, erros };
    await ctx.close();
    for (const [w, hh] of [[390, 844]]) { const x = await nova(browser, w, hh, "comp"); await x.page.waitForTimeout(800); rel.fluxos[`analise-${w}`] = { sw: await x.page.evaluate(() => document.documentElement.scrollWidth), erros: x.erros }; await x.page.screenshot({ path: `${OUT}/analise-${w}.png` }); await x.ctx.close(); }
  }
  // Entradas: receber o pedido enviado e lançar uma entrada avulsa de bala em pacotes
  {
    const { ctx, page, erros } = await nova(browser, 1440, 900, "entradas");
    await page.waitForTimeout(800);
    rel.fluxos.pedidosLista = await page.locator(".pedido62 b").allTextContents();
    await page.locator(".pedido62", { hasText: "Pedido de 20/11" }).getByRole("button", { name: "Recebi" }).click();
    await page.waitForTimeout(300);
    const qtdRecebida = await page.getByLabel(/^Quantidade recebida de /).first().inputValue();
    await page.getByRole("button", { name: "Lançar entradas" }).click();
    await page.waitForTimeout(800);
    await page.getByRole("button", { name: "Bala", exact: true }).click();
    await page.locator("#entrada62-produto").fill("Urso GG 1KG");
    await page.locator("#entrada62-qtd").fill("2");
    await page.getByRole("button", { name: "Lançar entrada" }).click();
    await page.waitForTimeout(800);
    const store = await page.evaluate(() => ({ ent: Object.values(window.__STORE__.fini_entradas_estoque || {}), ped: window.__STORE__.fini_pedidos_enviados.ped_1 }));
    rel.fluxos.entradas = { qtdRecebida, entradas: store.ent.map(e => [e.tipo, e.nome, e.quantidade, e.origem]), pedidoStatus: store.ped.status, dialogs: page.__dialogs, erros };
    await page.screenshot({ path: `${OUT}/entradas-1440.png` });
    await ctx.close();
  }
  // Nota fiscal por foto: leitor de texto falso devolve um DANFE; confere, corrige a quantidade e lança
  {
    const textoNF = "DANFE N 000.123.456 SERIE 2\n| 321001T00502 |TORTUGAS BR 1KG |17049020/000/6102 |PA| 3,0000| 35,2500 | 105,75 |\n~[R372 |URSO GG 1KG |17049020/000/6102 |PA| 2,0000| 39,3400 | 78,68 |\n| 999999X99999 |PRODUTO DESCONHECIDO XYZ |PA| 1,0000| 9,0000 |";
    const falso = `window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{text:${JSON.stringify(textoNF)}}}),terminate:async()=>{}})};`;
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");
    const res = {};
    for (const [w, hh] of [[390, 844], [1440, 900]]) {
      const { ctx, page, erros } = await nova(browser, w, hh, "entradas", { extra: falso });
      await page.waitForTimeout(800);
      await page.getByLabel("Foto da nota fiscal").setInputFiles({ name: "nota.png", mimeType: "image/png", buffer: png });
      await page.getByRole("dialog").waitFor({ timeout: 8000 });
      const numero = await page.locator("#nf62-numero").inputValue();
      const linhas = await page.locator(".nf62-linha b").allTextContents();
      const confs = await page.locator(".nf71-conf").allTextContents(), pedidoSel = await page.locator("#nf62-pedido").inputValue();
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      await page.screenshot({ path: `${OUT}/nota-${w}.png` });
      if (w === 1440) {
        await page.getByLabel("Quantidade na nota de URSO GG 1KG").fill("4");
        await page.getByRole("button", { name: "Lançar entradas" }).click();
        await page.waitForTimeout(800);
        const ent = await page.evaluate(() => Object.entries(window.__STORE__.fini_entradas_estoque || {}).filter(([k]) => k.startsWith("ent_nf_")).map(([k, e]) => [k, e.tipo, e.nome, e.quantidade, e.origem, e.nf]));
        res.encontro = await page.evaluate(() => { const d = window.__STORE__.fini_pedidos_enviados.portal_31319; return { status: d.status, nf: d.nf, conf: d.conferencia }; });
        res.lancadas = ent; res.dialogs = page.__dialogs;
      }
      res[w] = { numero, linhas, sw, erros, confs, pedidoSel };
      await ctx.close();
    }
    rel.fluxos.nota = res;
  }
  // Link só de recebimento (?modo=recebimento): sem menu, nota primeiro
  for (const [w, hh] of [[390, 844], [1440, 900]]) {
    const { ctx, page, erros } = await nova(browser, w, hh, "entradas&modo=recebimento");
    await page.waitForTimeout(600);
    rel.fluxos[`recebimento-${w}`] = { sw: await page.evaluate(() => document.documentElement.scrollWidth), menu: await page.locator(".navb").count(), primeiro: await page.locator(".entradas62-box").evaluateAll(es => { const v = es.map(e => [e.getBoundingClientRect().top, e.getBoundingClientRect().left, e.querySelector("h2").textContent]); v.sort((a, b) => a[0] - b[0] || a[1] - b[1]); return v[0][2]; }), erros };
    await page.screenshot({ path: `${OUT}/recebimento-${w}.png`, fullPage: true });
    await ctx.close();
  }
  // Fechamento de caixa pelo link (?modo=caixa): leitor falso devolve o cupom, confere as contas e envia
  {
    const ontem = new Date(Date.now() - 864e5), dd = String(ontem.getDate()).padStart(2, "0"), mm = String(ontem.getMonth() + 1).padStart(2, "0"), aaaa = ontem.getFullYear();
    const cupom = `FECHAMENTO DE CAIXA\nData Abertura....: ${dd}/${mm}/${aaaa} 09:56\nReducao..........: ${dd}/${mm}/${aaaa} 21:04\nFundo Inicial....:    300,00\nFaturamento Bruto: 2.188,46\n(+) Suprimento...:    50,00\n(-) Sangria......:   335,05\nRES. OPERACIONAL.: 1.903,41\n*** CONTAGEM DE NUMERARIOS ***\nDINHEIRO   40,27  2,12   0,00  0,00\nPOS Credit 500,11 26,27 540,48 28,40\nPOS Debito 1087,10 57,11 1087,10 57,11\nIFOOD ONLI 0,00 0,00 0,00 0,00\nPIX   275,93 14,50 275,93 14,50\nTroco.......: 208,53\nTC-Total Cupom..............:       85\nTM-Ticket Medio por Cupom...:    25,75`;
    const falso = `window.Tesseract={createWorker:async()=>({setParameters:async()=>{},recognize:async()=>({data:{text:${JSON.stringify(cupom)}}}),terminate:async()=>{}})};`;
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");
    for (const [w, hh] of [[390, 844], [1440, 900]]) {
      const { ctx, page, erros } = await nova(browser, w, hh, "entradas&modo=caixa", { extra: falso });
      await page.waitForTimeout(600);
      await page.selectOption('select[aria-label="Quem está fechando o caixa"]', { index: 1 }); // V104
      await page.getByLabel("Foto do fechamento de caixa").setInputFiles({ name: "cupom.png", mimeType: "image/png", buffer: png });
      await page.locator(".cx69-form").waitFor({ timeout: 8000 });
      const r = { abas: await page.locator(".link69-abas a").count(), mostraSistema: await page.locator(".cx69-form").evaluate(e => /sistema|operacional|troco/i.test(e.innerText)), manualCredito: await page.getByLabel("Crédito contado").inputValue(), sw: await page.evaluate(() => document.documentElement.scrollWidth), erros };
      await page.screenshot({ path: `${OUT}/caixa-${w}.png`, fullPage: true });
      if (w === 1440) {
        await page.getByRole("button", { name: "Enviar fechamento" }).click(); await page.waitForTimeout(900);
        r.salvo = await page.evaluate(k => { const s = window.__STORE__ || {}; const f = (s.fini_fechamentos_caixa || {})[k]; const v = ((s.fini_vendas_diarias || {})[k.slice(0, 7)] || {}).dias || {}; return { f: f && [f.vendaBruta, f.tc, f.diferenca, f.sistemaDaFoto, (f.formas || {}).credito, (f.fotos || []).length, f.resultado, f.fundoInicial], vd: v[k.slice(8)], foto: Object.keys(s.fini_fechamentos_caixa_fotos || {}) }; }, `${aaaa}-${mm}-${dd}`);
      }
      rel.fluxos[`caixa-${w}`] = r;
      await ctx.close();
    }
  }
  // Escala 5x2 a partir de 13/12/2026: jornada 08:24 no ponto, saída na escala e banco de horas (domingo, 23/12, 31/12)
  {
    const { ctx, page, erros } = await nova(browser, 1440, 900, "ponto");
    await page.waitForTimeout(500);
    rel.fluxos.ponto5x2 = await page.evaluate(() => {
      const f = { nome: "Ana", jornada: "7:20h" }, linha = (e, sa, ra, s) => ({ tipo: "", entrada: e, saidaAlmoco: sa, retornoAlmoco: ra, saida: s, intervalo: sa ? "01:00" : "00:00" });
      const dom = calcPonto(linha("12:00", "16:00", "17:00", "21:10"), 2026, 11, "13", f);
      const d23 = calcPonto(linha("08:50", "12:50", "13:50", "19:50"), 2026, 11, "23", f);
      const d31 = calcPonto(linha("09:50", "", "", "16:10"), 2026, 11, "31", f);
      const nov = calcPonto(linha("09:40", "13:00", "14:00", "18:00"), 2026, 10, "10", f);
      const sug31 = escalaSugeridaPonto(2026, 11, "31", f, "", { slots: [{ hora: "09:50", fim: "16:10", nome: "Ana" }] });
      const sugSem = escalaSugeridaPonto(2026, 11, "14", f, "", { slots: [{ hora: "12:46", fim: "22:10", nome: "Ana" }] });
      const falta = calcPonto({ tipo: "Falta" }, 2026, 11, "15", f);
      return { dom: dom.banco, d23: d23.banco, d31: d31.banco, nov: [nov.prevista, nov.banco], sug31: [sug31.entrada, sug31.saida, sug31.intervalo], sugSem: [sugSem.entrada, sugSem.saidaAlmoco, sugSem.retornoAlmoco, sugSem.saida], falta: falta.banco,
        comp: (() => { const base = { "23": { slots: [{ hora: "08:50", fim: "18:14", nome: "Paola" }, { hora: "13:46", fim: "23:10", nome: "Ana" }] }, "31": { slots: [{ hora: "09:50", fim: "16:10", nome: "Ana" }, { hora: "09:50", fim: "16:10", nome: "Jeanny" }] } };
          const r = aplicarCompensacao75(base, 2026, 11), volta = aplicarCompensacao75({ ...r, "31": { slots: [{ hora: "09:50", fim: "16:10", nome: "Paola" }] } }, 2026, 11);
          return [r["23"].slots.map(s => s.hora + "-" + s.fim).join(","), volta["23"].slots.map(s => s.hora + "-" + s.fim).join(","), aplicarCompensacao75(base, 2026, 10) === base]; })(),
        alm: [intervaloBatido79({ saidaAlmoco: "16:00", retornoAlmoco: "16:30", saidaAlmoco2: "19:00", retornoAlmoco2: "19:30" }), proximoCampoPonto79({ entrada: "1", saidaAlmoco: "1", retornoAlmoco: "1", saida: "1" }), proximoCampoPonto79({ entrada: "1", saidaAlmoco: "1", retornoAlmoco: "1", saida: "1", retornoAlmoco2: "1" }),
          faltasBatida79({ entrada: "09:40", saidaAlmoco: "13:00", retornoAlmoco: "14:00", obs: "x" }, {}, "2000-01-02", true).join("|"), faltasBatida79({}, {}, "2000-01-02", true).length].join(","),
        conf: (() => { const L = {}; for (let d = 7; d <= 20; d++) { const iso = `2026-12-${String(d).padStart(2, "0")}`; L[iso] = { Ana: "A", Bia: d === 8 || d === 14 || d === 15 ? "F" : d === 9 ? "C" : "B" }; }
          return conferirEscala76(L, ["Ana", "Bia"], "2026-12-07", "2026-12-20").map(w => w.regra + ":" + w.pessoas.map(p => p.folgas + (p.ok ? "ok" : "x")).join("/") + ":" + w.avisos.length).join(","); })() };
    });
    rel.fluxos.ponto5x2.erros = erros;
    await ctx.close();
  }
  // Painel das balas abre e mostra o ranking
  for (const [w, hh] of [[390, 844], [1440, 900]]) {
    const { ctx, page, erros } = await nova(browser, w, hh, "painelbalas");
    await page.waitForTimeout(900);
    rel.fluxos[`painel-${w}`] = { sw: await page.evaluate(() => document.documentElement.scrollWidth), ranking: await page.locator(".painel62-ranking li").count(), erros };
    await page.locator(".painel62-ranking .barras62-btn").first().click(); await page.waitForTimeout(200);
    rel.fluxos[`painel-${w}`].detalhe = await page.locator(".detalhe62[role=dialog]").count(); rel.fluxos[`painel-${w}`].swDetalhe = await page.evaluate(() => document.documentElement.scrollWidth);
    await page.screenshot({ path: `${OUT}/painelbalas-detalhe-${w}.png` });
    await page.keyboard.press("Escape"); await page.waitForTimeout(150);
    rel.fluxos[`painel-${w}`].escFechou = (await page.locator(".detalhe62[role=dialog]").count()) === 0;
    const nCartao = Number(await page.locator(".acao62-n").first().textContent());
    await page.locator(".acao62-cab").first().click(); await page.waitForTimeout(150);
    rel.fluxos[`painel-${w}`].cartao = { esperado: nCartao, linhas: await page.locator(".cartao62 tbody tr").count(), sw: await page.evaluate(() => document.documentElement.scrollWidth) };
    await page.screenshot({ path: `${OUT}/painelbalas-cartao-${w}.png` });
    await page.keyboard.press("Escape"); await page.waitForTimeout(150);
    rel.fluxos[`painel-${w}`].cartao.fechou = (await page.locator(".cartao62").count()) === 0;
    await page.screenshot({ path: `${OUT}/painelbalas-${w}.png`, fullPage: true });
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
  // V96: o mesmo produto do portal no unitário (Itens) e no granel (Balas)
  {
    const { ctx, page } = await nova(browser, 1440, 900, "catalogo");
    await page.getByRole("button", { name: "Vincular produtos", exact: true }).click(); await page.waitForTimeout(500);
    const rotulo = await page.evaluate(() => [...document.querySelectorAll("#lista-produtos-vinculo-v38 option")].map(o => o.value).find(v => /CH\. MELON/.test(v)));
    await page.getByLabel("Produto do catálogo para Chiclete Melao granel").fill(rotulo || "");
    await page.getByLabel("Kg por pacote ou pote de Chiclete Melao granel").fill("1");
    await page.locator("tr", { hasText: "Chiclete Melao granel" }).getByRole("button", { name: "Confirmar" }).click(); await page.waitForTimeout(500);
    const msg = await page.locator("tr", { hasText: "Chiclete Melao granel" }).innerText().catch(() => "");
    const v = await page.evaluate(() => (window.__STORE__.fini_catalogo_compras.vinculos || {}).vinculos || {});
    rel.fluxos.doisTipos = { msg: msg.replace(/\s+/g, " ").slice(0, 300), bala: v["bala::Chiclete Melao granel"] && v["bala::Chiclete Melao granel"].catalogoId, item: v["item::CHICLE MELAO 200UN"] && v["item::CHICLE MELAO 200UN"].catalogoId };
    await ctx.close();
  }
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
  { const d = rel.fluxos.doisTipos || {}; conferir(d.bala === "610" && d.item === "610", `V96: o mesmo produto do portal tem de poder ficar no unitário e no granel (bala=${d.bala}, item=${d.item}, msg: ${d.msg})`); }
  conferir(!rel.largura.length, "Passou da largura da tela: " + rel.largura.join(", "));
  conferir(!rel.erros.length, "Erros de JavaScript: " + rel.erros.slice(0, 5).join(" | "));
  if (!RAPIDO) {
    const f = rel.fluxos, it = f.itens || {}, ba = f.balas || {}, ca = f.catalogo || {};
    conferir(it.trocado === "3", `Itens: digitar 5 e depois 3 deveria trocar para 3, deu ${it.trocado}`);
    conferir(it.somado === "7" && /3 \+ 4 = 7/.test(it.conta || ""), `Itens: 3 + parte 4 deveria dar 7 (${it.somado}, "${it.conta}")`);
    conferir(it.aposApagar === "4", `Itens: apagar a parte 3 deveria deixar 4, deu ${it.aposApagar}`);
    conferir(it.avisoAlto > 0 && it.avisoDepois === 0, `Itens: aviso de contagem fora do esperado (${it.avisoAlto} → ${it.avisoDepois})`);
    conferir(it.depoisSalvar === "4" && it.gravado && it.gravado.rascunho === false && it.gravado.agua === "4" && JSON.stringify(it.gravado.partes) === '["4"]', `Itens: salvou ${JSON.stringify(it.gravado)} / tela ${it.depoisSalvar}`);
    conferir(f.bancoLento && f.bancoLento.valor === "7", `Banco lento: digitar 7 enquanto carregava deu ${f.bancoLento && JSON.stringify(f.bancoLento.valor)}`);
    conferir(ba.baleirosBotao === "2", `Balas: dois toques em + deveriam dar 2 baleiros, deu ${ba.baleirosBotao}`);
    conferir(ba.brutoBanana === "3,500" && ba.baleirosBanana === "2", `Balas: pesagens 1,8 + 1,7 deram ${ba.brutoBanana} com ${ba.baleirosBanana} baleiro(s) (esperado 3,500 e 2)`);
    conferir(ba.gravado && ba.gravado.liquido === "2,074" && ba.gravado.liquidoBanana === "2,074" && ba.gravado.rascunho === false, `Balas: gravou ${JSON.stringify(ba.gravado)} (líquido esperado 2,074 = 3,500 − 2 × 0,713)`);
    const an = f.analise || {};
    conferir(/50 un/.test(an.linhaAgua || "") && /20 un/.test(an.linhaAgua || "") && /30 un/.test(an.linhaAgua || ""), `Análise: água 09→16 deveria ser tinha 50, tem 20, saiu 30: "${an.linhaAgua}"`);
    conferir(/\+36 un/.test(an.linhaAgua0209 || "") && /16 un/.test(an.linhaAgua0209 || ""), `Análise: água 02→09 deveria ter entrada +36 e saída 16: "${an.linhaAgua0209}"`);
    conferir(/Sobrou/.test(an.linhaChicle || ""), `Análise: chicle 100 → 150 sem entrada deveria pedir conferência: "${an.linhaChicle}"`);
    const en = f.entradas || {};
    conferir(en.qtdRecebida === "24", `Entradas: 2 caixas de água com 12 deveriam virar 24 un, deu ${en.qtdRecebida}`);
    conferir((en.entradas || []).some(e => e[1] === "AGUA MINERAL S/ GAS 500ML" && e[2] === 24 && e[3] === "pedido") && en.pedidoStatus === "recebido", `Entradas: recebimento do pedido não gravou certo: ${JSON.stringify(en)}`);
    conferir((en.entradas || []).some(e => e[0] === "bala" && e[1] === "Urso GG 1KG" && e[2] === 2), `Entradas: 2 pacotes de Urso (1 kg cada) deveriam virar 2 kg: ${JSON.stringify(en.entradas)}`);
    for (const w of [390, 1440]) { const r = f[`recebimento-${w}`] || {}; conferir(r.sw <= w && r.menu === 0 && /Nota fiscal/.test(r.primeiro || "") && !(r.erros || []).length, `Recebimento ${w}px: ${JSON.stringify(r)}`); }
    for (const w of [390, 1440]) { const r = f[`caixa-${w}`] || {}; conferir(r.abas === 2 && r.mostraSistema === false && r.manualCredito === "540,48" && r.sw <= w && !(r.erros || []).length, `Fechamento de caixa ${w}px: ${JSON.stringify(r)}`); }
    { const s = (f["caixa-1440"] || {}).salvo || {}; conferir(s.f && s.f[0] === 2188.46 && s.f[1] === 85 && s.f[2] === 0.1 && s.f[3] === true && s.f[4].manual === 540.48 && s.f[4].sistema === 500.11 && s.f[5] === 1 && s.f[6] === 1903.41 && s.f[7] === 300 && s.vd && s.vd.vendas === "2188.46" && s.vd.tc === "85" && s.foto.length === 1, `Fechamento de caixa não gravou certo: ${JSON.stringify(s)}`); }
    conferir((f.pedidosLista || []).includes("#31319 · 04/11/2026"), `Entradas: lista de pedidos do portal: ${JSON.stringify(f.pedidosLista)}`);
    { const q = f.ponto5x2 || {}; conferir(q.dom === -14 && q.d23 === 96 && q.d31 === -124 && q.nov && q.nov[0] === 440 && q.nov[1] === 0 && q.falta === -504 && JSON.stringify(q.sug31) === '["09:50","16:10","00:00"]' && JSON.stringify(q.sugSem) === '["12:46","15:00","16:00","22:10"]' && q.alm === "60,retornoAlmoco2,,saída,0" && q.conf === "5x2:0x/2ok:2" && JSON.stringify(q.comp) === '["08:50-18:14,12:10-23:10","08:50-19:50,13:46-23:10",true]', `Ponto 5x2: ${JSON.stringify(q)}`); }
    const nf = f.nota || {};
    conferir(nf[1440] && nf[1440].numero === "123456" && nf[1440].linhas.includes("TORTUGAS BR 1KG") && nf[1440].linhas.includes("URSO GG 1KG"), `Nota por foto: não achou o número ou os produtos: ${JSON.stringify(nf[1440])}`);
    conferir((nf.lancadas || []).some(e => e[0] === "ent_nf_123456_1" && e[1] === "bala" && e[2] === "Urso GG 1KG" && e[3] === 4 && e[4] === "nota" && e[5] === "123456"), `Nota por foto: 4 pacotes de Urso deveriam virar 4 kg com id da nota: ${JSON.stringify(nf.lancadas)}`);
    conferir(nf[1440] && nf[1440].pedidoSel === "portal_31319" && nf[1440].confs.length === 3 && /✓ pedido 3 · nota 3/.test(nf[1440].confs[0]) && /não li na nota/.test(nf[1440].confs[2]), `Nota × pedido: não fez o encontro de contas: ${JSON.stringify(nf[1440] && [nf[1440].pedidoSel, nf[1440].confs])}`);
    conferir(nf.encontro && nf.encontro.status === "recebido" && nf.encontro.nf === "123456" && nf.encontro.conf && nf.encontro.conf.ok === 2 && nf.encontro.conf.naoLidos === 1, `Nota × pedido: pedido não ficou recebido com a conferência: ${JSON.stringify(nf.encontro)}`);
    for (const w of [390, 1440]) conferir(nf[w] && nf[w].sw <= w && !(nf[w].erros || []).length, `Nota por foto ${w}px: largura ${nf[w] && nf[w].sw} ou erros ${nf[w] && nf[w].erros}`);
    for (const k of Object.keys(f).filter(k => /^(vinculos|sugestao|analise|painel)-/.test(k))) conferir(f[k].sw <= Number(k.split("-")[1]) && !(f[k].erros || []).length, `${k}: largura ${f[k].sw} ou erros ${f[k].erros}`);
    conferir((f["painel-1440"] || {}).ranking > 0, "Painel das balas: ranking vazio");
    for (const w of [390, 1440]) { const c = (f[`painel-${w}`] || {}).cartao || {}; conferir(f[`painel-${w}`].escFechou && c.linhas === c.esperado && c.linhas > 0 && c.fechou && c.sw <= w, `Painel ${w}px: cartão aberto ${JSON.stringify(c)}, Esc fechou o detalhe: ${f[`painel-${w}`].escFechou}`); }
    for (const w of [390, 1440]) conferir((f[`painel-${w}`] || {}).detalhe === 1 && f[`painel-${w}`].swDetalhe <= w, `Painel ${w}px: detalhe da bala não abriu ou passou da largura`);
    conferir(f.catalogoV1 && f.catalogoV1.total === seed.fini_catalogo_compras.atual.produtos.length, "Catálogo: aceitou a extensão antiga 1.x");
    conferir(f.catalogoIncompleto && f.catalogoIncompleto.total === seed.fini_catalogo_compras.atual.produtos.length, "Catálogo: aceitou leitura incompleta");
    conferir(ca.depois229 && ca.depois229[0] === "TORTUGAS BR 1KG", `Catálogo: leitura misturada trocou o produto 229 para ${ca.depois229 && ca.depois229[0]}`);
    conferir(ca.enviados && ca.enviados[0] && ca.enviados[0].some(x => String(x.id) === "229" && Number(x.quantidade) === 12), `Catálogo: pedido de 7 Tortugas (múltiplo 6) deveria ir como 12: ${JSON.stringify(ca.enviados)}`);
  }
  rel.falhas = falhas; rel.saida = OUT; rel.abas = MODS;
  fs.writeFileSync(`${OUT}/relatorio.json`, JSON.stringify(rel, null, 2));
  await browser.close(); servidor.close();
  if (falhas.length && !RAPIDO) console.log("Detalhe dos fluxos:", JSON.stringify(Object.fromEntries(Object.entries(rel.fluxos).map(([k, v]) => [k, { ...v, texto: undefined, dialogs: (v.dialogs || []).map(d => String(d).slice(0, 120)) }])), null, 1));
  console.log(falhas.length ? `FALHOU (${falhas.length}):\n- ` + falhas.join("\n- ") : `TUDO OK: ${MODS.length} abas em 390 e 1440 px${RAPIDO ? "" : " + fluxos de Itens, Balas, Análise, Entradas, Painel, Catálogo, Vínculos e Sugestão"}`);
  console.log(`Fotos e relatório: ${OUT}`);
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
