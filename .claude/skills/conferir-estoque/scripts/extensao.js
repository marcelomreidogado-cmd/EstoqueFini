// Testa a EXTENSÃO DE VERDADE (pasta extensao-catalogo-fini) carregada no Chromium, com o sistema usando
// banco falso e um portal FINI simulado (100 produtos em páginas de 12). Nada toca o portal nem o banco reais.
// Uso: node extensao.js     (precisa de openssl; roda o Chromium completo em modo sem janela)
const { chromium } = (() => { try { return require("playwright"); } catch (e) { return require(require("path").join(process.env.ESTOQUE_QA_CACHE || require("path").join(process.env.HOME, ".cache/estoque-fini-qa"), "node_modules/playwright")); } })(); const fs = require("fs"), path = require("path"), https = require("https"), os = require("os"), { execSync } = require("child_process");
const RAIZ = execSync("git rev-parse --show-toplevel", { cwd: __dirname }).toString().trim();
const EXT_ORIGEM = path.join(RAIZ, "extensao-catalogo-fini");
const CACHE = process.env.ESTOQUE_QA_CACHE || path.join(process.env.HOME, ".cache/estoque-fini-qa");
const html = fs.readFileSync(path.join(RAIZ, "estoque.html"), "utf8");
const react = fs.readFileSync(path.join(CACHE, "react/umd/react.production.min.js"), "utf8"), reactDom = fs.readFileSync(path.join(CACHE, "react-dom/umd/react-dom.production.min.js"), "utf8");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "fini-ext-"));
// cópia da pasta: o teste da atualização sozinha (2.3) troca a versão do manifest.json, como acontece no Mac quando a pasta é atualizada
const EXT = path.join(TMP, "extensao"); fs.cpSync(EXT_ORIGEM, EXT, { recursive: true });
execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${TMP}/k.pem -out ${TMP}/c.pem -days 1 -subj "/CN=fini.sults.com.br"`, { stdio: "ignore" });
// Portal falso: imita a grade do PrimeFaces com 3 produtos em páginas de 2 (para provar o setRowsPerPage) e o comando do carrinho.
const portal = `<!doctype html><html><body><div>Comprando para a unidade:\n70270F | Pátio Petrópolis Shopping</div><div id="grade"></div><script>
const todos=[{id:"7",n:"A SAQUINHO",p:"R$ 0,28",m:2000},{id:"229",n:"TORTUGAS BR 1KG",p:"R$ 35,25",m:0},{id:"398",n:"BOLA COLECIONAVEL (valor unitário R$12,00 e caixa com múltiplo de 30)",p:"R$ 360,00",m:0}];
todos.push({id:"98",n:"BANANAS 500G",p:"R$ 16,39",m:12,s:1}); // 2.2: produto Sem estoque vem sem o campo de quantidade
for(let i=0;i<97;i++)todos.push({id:String(1000+i),n:"PRODUTO TESTE "+i,p:"R$ 1"+i+",00",m:0});window.carrinho={};
function desenha(rows){document.getElementById("grade").innerHTML=todos.slice(0,rows).map(t=>'<div class="ui-datagrid-column"><img class="comercial-compras-produto-card-image" src="https://sults-bucket.s3.amazonaws.com/fini/ComercialProduto/'+t.id+'/x.png"><div class="comercial-compras-produto-badge">GRANEL</div><span class="info-produto-title">'+t.n+'</span><label>Ref. R'+t.id+'</label><span>'+t.p+'</span>'+(t.m?'<div>Vendido em múltiplos de '+t.m+'</div>':'')+(t.s?'<div>Sem estoque</div>':'<swc-x id="input-'+t.id+'" step="1"></swc-x><input id="input-'+t.id+'-jsf" value="0">')+'</div>').join("");
 todos.slice(0,rows).forEach(t=>{window["changeQnt"+t.id+"RmtCmd"]=()=>{const v=document.getElementById("input-"+t.id+"-jsf").value;window.carrinho[t.id]=v;}});}
let fila=0;window.PrimeFaces={ajax:{Queue:{isEmpty:()=>fila===0}},widgets:{mainDatagridWVar:{cfg:{paginator:{rowCount:101,rows:12}},paginator:{setRowsPerPage(n){fila++;setTimeout(()=>{desenha(n);this.cfg=1;fila--;},300)}}}}};
window.PF=n=>PrimeFaces.widgets[n];desenha(12);
</script></body></html>`;
(async () => {
  const portalServidor = https.createServer({ key: fs.readFileSync(`${TMP}/k.pem`), cert: fs.readFileSync(`${TMP}/c.pem`) }, (q, r) => { r.writeHead(200, { "content-type": "text/html; charset=utf-8" }); r.end(q.url.includes("carrinho") ? "<h1>carrinho</h1>" : portal); }).listen(0, "127.0.0.1");
  await new Promise(r => portalServidor.on("listening", r));
  const PORTA = portalServidor.address().port;
  const ctx = await chromium.launchPersistentContext(path.join(TMP, "perfil"), { channel: "chromium", headless: true, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, `--host-resolver-rules=MAP fini.sults.com.br:443 127.0.0.1:${PORTA}`, "--ignore-certificate-errors", "--no-proxy-server"], ignoreHTTPSErrors: true });
  await ctx.addInitScript(`window.__SEED__={};\n${fs.readFileSync(path.join(__dirname, "fake-firebase.js"), "utf8")}`);
  await ctx.route("**/*", r => { const u = r.request().url();
    if (u.startsWith("https://marcelomreidogado-cmd.github.io/EstoqueFini/estoque.html")) return r.fulfill({ body: html, contentType: "text/html" });
    if (u.startsWith("https://fini.sults.com.br/")) return r.continue();
    if (u.includes("react-dom")) return r.fulfill({ body: reactDom, contentType: "text/javascript" });
    if (u.includes("unpkg.com/react")) return r.fulfill({ body: react, contentType: "text/javascript" });
    if (u.includes("gstatic") || u.includes("xlsx")) return r.fulfill({ body: "", contentType: "text/javascript" });
    return r.abort(); });
  let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent("serviceworker", { timeout: 10000 });
  console.log("service worker:", sw.url());
  const page = await ctx.newPage(); const dialogs = [];
  page.on("dialog", d => { dialogs.push(d.message()); d.accept(); });
  await page.goto("https://marcelomreidogado-cmd.github.io/EstoqueFini/estoque.html?aba=catalogo"); await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Atualizar catálogo" }).click();
  for (let i = 0; i < 40 && !dialogs.length; i++) await page.waitForTimeout(500);
  const prods = await page.evaluate(() => (window.__STORE__.fini_catalogo_compras || {}).atual);
  const dialogs0 = dialogs[0] || ""; console.log("ATUALIZAR:", dialogs0);
  console.log("gravados:", prods && prods.produtos.filter(p => ["7","229","398","98"].includes(p.id)).map(p => [p.id, p.nome.slice(0, 20), p.preco, p.multiplo, p.disponivelCompra]));
  // pedido
  dialogs.length = 0;
  await page.getByLabel("Quantidade de TORTUGAS BR 1KG para o pedido", { exact: true }).fill("3");
  await page.getByLabel("Quantidade de A SAQUINHO para o pedido", { exact: true }).fill("100");
  await page.keyboard.press("Tab"); await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Enviar ao carrinho FINI" }).click();
  for (let i = 0; i < 40 && dialogs.length < 2; i++) await page.waitForTimeout(500);
  const pedidoMsg = dialogs.slice(1).join(" | "); console.log("PEDIDO:", pedidoMsg);
  const portalPage = ctx.pages().find(p => p.url().includes("fini.sults.com.br"));
  const portalFim = portalPage && portalPage.url(); console.log("aba do portal no fim:", portalFim);

  // 2.3: a pasta recebe arquivos novos → a extensão percebe e se recarrega sozinha (o recarregar em si não funciona no Chromium
  // de teste com extensão carregada pela linha de comando; ele é conferido no Chrome do Mac).
  const m = JSON.parse(fs.readFileSync(path.join(EXT, "manifest.json"), "utf8")); m.version = "9.9.9"; fs.writeFileSync(path.join(EXT, "manifest.json"), JSON.stringify(m));
  const percebeu = await sw.evaluate(() => mudouNaPasta()).catch(e => "erro " + e.message); console.log("percebeu a pasta nova:", percebeu);
  await ctx.close(); portalServidor.close();
  const falhas = [];
  if (!/101 produto\(s\) lido/.test(dialogs0)) falhas.push("Atualizar catálogo não leu os 101 produtos (com 1 Sem estoque): " + dialogs0);
  const sem = prods && prods.produtos.find(p => p.id === "98"); if (!sem || sem.disponivelCompra !== false) falhas.push("produto Sem estoque não ficou indisponível para compra");
  if (percebeu !== true) falhas.push("a extensão não percebeu a versão nova na pasta: " + percebeu);
  if (!/2 produto\(s\) adicionado/.test(pedidoMsg)) falhas.push("Enviar ao carrinho não adicionou os 2 produtos: " + pedidoMsg);
  if (!(portalFim || "").includes("/carrinho")) falhas.push("O carrinho do portal não foi aberto no fim");
  console.log(falhas.length ? "FALHOU:\n- " + falhas.join("\n- ") : "TUDO OK: extensão carregada, leitura 101/101 (1 sem estoque) em páginas de 12 e carrinho com 2 itens; atualização sozinha da extensão ok");
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error("ERRO", e); process.exit(1); });
