# Estoque FINI — guia do projeto

Gestão do quiosque FINI Pátio Petrópolis (franquia de balas): estoque, balas a granel (kg), escala, folha de ponto, compras, meta de itens e vendas diárias.

## Arquivos
- `estoque.html` — o sistema inteiro (~400 KB, arquivo único). Título e `APP_VERSION` no formato `"DD/MM/AAAA · V56_DESCRICAO"`.
- `index.html` — só redireciona para `estoque.html?v=<versão>` (quebra cache). **Ao mudar a versão, atualizar o parâmetro `v` aqui também.**

## Arquitetura
- Sem build. Números usam DM Sans com algarismos tabulares (a DM Mono foi retirada na V56). React 18 UMD via unpkg, escrito com `React.createElement` (sem JSX/Babel). SheetJS 0.18.5 (jsdelivr). Firebase compat 10.12.2 (só Firestore).
- Firebase projeto `ficha-tecnica-burger`. Coleções: `fini_estoque_quiosque`, `fini_balas_kg`, `fini_folha_ponto`, `fini_catalogo_compras`, `fini_vendas_diarias`, `fini_meta_itens`, `fini_escala`, `fini_backups_escala`, `fini_auditoria`.
- Acesso por PIN dentro do app (não usa Firebase Auth).

## Integrações
- **Extensão do Chrome** `extensao-catalogo-fini/` (v2, desde 23/11/2026): lê o catálogo do portal SULTS (`fini.sults.com.br`) e monta o carrinho. Lê tudo de uma vez (`PF('mainDatagridWVar').paginator.setRowsPerPage`), confere o código do cartão (`#input-<id>-jsf`) contra o da foto e devolve `totalPortal`; o carrinho usa `changeQnt<id>RmtCmd()` (DEFINE a quantidade, não soma). O app recusa extensão 1.x e leitura com menos itens que `totalPortal`. Instalação: `extensao-catalogo-fini/LEIA-ME.md`.
- `fini_vendas_diarias/{AAAA-MM}` → `dias.DD.{vendas,tc}` é lido pelo **Contas a Pagar Fini** (repo `contasapagar-fini`) para preencher vendas diárias. Não mudar esse formato sem ajustar lá também.

## Movimento de estoque (V62, 28/11/2026)
- **Regra:** TINHA (contagem completa anterior) + ENTROU (entradas) − TEM (contagem completa atual) = SAIU. Contagem "completa" = salva (`rascunho:false`) e com ≥ 40% dos nomes preenchidos (`COBERTURA_CONTAGEM_COMPLETA62`); as outras ficam fora. Entrada no mesmo dia da contagem conta como recebida antes dela.
- Motor único `analisarEstoque62` (consumo típico = mediana das semanas sem alerta; alertas "negativo" = sobrou mais do que tinha + entrou, "alto" = > 3× o típico). Usado pela aba **Análise › Semana a semana**, pela **Sugestão de compra** e pelo **Painel Balas**.
- **Entradas:** coleção `fini_entradas_estoque` (um documento por entrada: `data, tipo, nome, quantidade` em un ou kg, `pacotes`, `origem` pedido|avulsa, `removido` para desfazer). Pedidos enviados ao carrinho ficam em `fini_pedidos_enviados` (`status` enviado|recebido); "Recebi" cria as entradas com id fixo `ent_<pedido>_<linha>` (repetir não duplica).
- **Contagem:** digitar troca o número (não soma); "+" abre a soma por partes (`partes` nos itens, `partesPeso` nas balas — cada pesagem é um baleiro e a quantidade de baleiros acompanha). Contagem às cegas: `avisoContagem62` pede para recontar quando o número foge de tinha + entrou (sem mostrar o esperado); "Recontei" grava em `conferidos`.
- **Nota fiscal por foto (V64):** aba Entradas › "Nota fiscal por foto". Lê a foto no próprio aparelho (tesseract.js 5 pelo jsdelivr, inglês, psm 6, foto em cinza com contraste e ~3200 px), acha cada produto pelo código da nota (= `referencia` do catálogo, tolerante a letra/número trocados) e pela descrição (`lerNotaFiscal62`). A quantidade só vem marcada como certa quando quantidade × preço do catálogo bate com o total da linha; o resto fica com ⚠ para conferir no papel. Entradas com `origem:"nota"`, `nf`, id `ent_nf_<numero>_<linha>` (relançar a mesma nota substitui). Pode marcar um pedido enviado como recebido.
- **Link de recebimento (V65):** `recebimento.html` (https://marcelomreidogado-cmd.github.io/EstoqueFini/recebimento.html) abre `estoque.html?modo=recebimento`: só a tela de Entradas, sem menu, com a nota por foto primeiro. O build do Pages copia o `recebimento.html`.
- **Tara do baleiro (V66):** `TARA_BALEIRO_KG = 0.713` (média de 0,700 · 0,726 · 0,714, pesados em 29/11/2026; antes 0,760). O líquido é sempre recalculado do peso bruto, então o histórico também passou a usar a tara nova.
- **Painel Balas (V67):** período em controle segmentado no topo, 4 indicadores (sai/semana, comprar já, paradas, estoque alto), "O que fazer" em cartões por ação (Comprar já, Girar as paradas, Segurar a compra, Dar mais espaço, Conferir no baleiro, Diferença de contagem) com no máximo 5 balas cada, ranking top 10 (+ver todas), categorias, tabela completa recolhida e detalhe da bala em janela. V68: tocar no título do cartão ou em "Ver todas" abre a lista completa daquela ação; Esc fecha a janela aberta (primeiro o detalhe da bala, depois o cartão).
- **Fechamento de caixa por foto (V69):** link `caixa.html` (→ `estoque.html?modo=caixa`); o link de recebimento ganhou as abas "📥 Nota de entrada | 🧾 Fechamento de caixa". A funcionária fotografa o cupom FECHAMENTO DE CAIXA do Linx PDV; o leitor (`lerFechamentoCaixa69`, 2 leituras: meio da foto e foto inteira) preenche o que conseguir e ela confere: venda bruta, suprimento, sangria, resultado operacional, contagem de numerários (sistema × manual por forma), TC, fundo, troco. V70: a tela da funcionária mostra só venda bruta, suprimento, sangria, fundo inicial, TC e o **Manual** (contado) de cada forma — sem resultado operacional, sem troco e sem o "Sistema" (para ela não copiar). O sistema por forma e o resultado lidos da foto ficam escondidos e só são gravados (`formas.*.sistema`, `sistemaDaFoto:true`) quando a soma do sistema = venda + suprimento − sangria; senão `sistema:null`. `resultado` é calculado (venda + suprimento − sangria) e `diferenca` = total contado − resultado. Grava `fini_fechamentos_caixa/{AAAA-MM-DD}` (`vendaBruta, suprimento, sangria, resultado, fundoInicial, troco, tc, formas.{dinheiro,credito,debito,pix,ifood}.{sistema,manual}, diferenca, contasOk, fotos[]`), as fotos em `fini_fechamentos_caixa_fotos/{data}_{n}` (`imagem` = JPEG em data URL, ~1100 px) e a venda do dia em `fini_vendas_diarias/{AAAA-MM}.dias.DD` (`vendas`, `tc`, `origem:"fechamento"`). O Contas a Pagar lê `fini_fechamentos_caixa` para a Conferência de Caixa.
- **Pedidos do portal (V71, extensão 2.1):** `LER_PEDIDOS` → `finiLerPedidosPortal` lê *Meus pedidos* (`/comercial/compras/pedido`, abertos, últimos 90 dias, sem entregue/cancelado) e cada pedido (`/comercial/compras/pedido/<n>?menu=produtos`, só da unidade 70270F); o produto vem da foto (`ComercialProduto/<id>/` = id do catálogo). `sincronizarPedidosPortal71` grava `fini_pedidos_enviados/portal_<n>` (`origem:"portal"`, `numeroPortal`, `etapa`, `itens`, `valor`); novo = `status:"enviado"`, e recebido/dispensado nunca volta a pendente. Roda sozinho ao abrir o Catálogo ou Entradas no Chrome com a extensão (no máximo a cada 30 min) e no botão "🔄 Portal". O carrinho enviado não cria mais pedido (`ped_…`). Na nota por foto, o pedido com mais produtos em comum (≥ 50%) é escolhido e vira o **encontro de contas**: as linhas vêm do pedido e a foto confirma (`conf` ok | diverge | naoLido | fora); o pedido fica `recebido` com `conferencia` (ok, diferentes, naoLidos, foraDoPedido, naoVieram). "×" = dispensar (já tinha chegado / não vem).
- Sugestão: sem sugestão para produto não contado na última contagem completa ou com < 2 semanas válidas; "Embalagem grande" quando a compra mínima dura > max(3× cobertura, 6) semanas.

## Automação do projeto (`.claude/`)
- **Skill `conferir-estoque`**: teste com banco falso de todas as abas (390/1440 px, largura, fotos) e dos fluxos de Itens, Balas, Catálogo, Vínculos e Sugestão. `bash .claude/skills/conferir-estoque/scripts/preparar.sh` e depois `node .claude/skills/conferir-estoque/scripts/conferir.js`. Extensão do Chrome: `scripts/extensao.js`.
- **Skill `publicar-versao`** (só quando pedirem): `versao.py subir DESCRICAO` sobe a versão nos 4 lugares; `versao.py conferir` confere.
- **Hooks** (`.claude/settings.json`): depois de editar o `estoque.html` checa a sintaxe; antes de `git push` bloqueia sintaxe quebrada, versão desencontrada ou sistema alterado sem subir versão, e avisa sobre `style` solto.
- **Subagente `guardiao-dados`**: revisa diffs que gravam no Firestore (backup, merge, contrato com o Contas a Pagar) antes de publicar.
- **Skill `consultar-banco`**: leitura do Firestore real pelo conector Firebase do Mac (gravação bloqueada em `permissions.deny`), navegador ou REST. Sempre `projects/ficha-tecnica-burger/...`.
- **GitHub Actions**: `conferir-e-publicar.yml` roda a conferência (e a extensão) a cada push; publica o Pages só depois de passar quando Settings › Pages › Source = "GitHub Actions". `semanal.yml` (segunda 9h): backup criptografado no ramo `backups` (precisa do segredo `BACKUP_SENHA`; ver `RESTAURAR-BACKUP.md`) e aviso por issue com a conferência dos dados (contagens, vendas diárias, catálogo, vínculos).

## Fluxo de trabalho
- Editar → extrair o `<script>` e validar com `node --check` → testar com dados de teste, nunca na coleção real → commit em português.
- Publicação: GitHub Pages (https://marcelomreidogado-cmd.github.io/EstoqueFini/) pelo GitHub Actions desde 28/11/2026 (Settings › Pages › Source = "GitHub Actions"): cada push na `main` roda `conferir-e-publicar.yml` e **só publica se a conferência passar** (3–5 min). Teste falhou = o site continua na versão anterior. Ao mudar a versão, atualizar `FINI_BUILD`, `APP_VERSION`, o `<title>` e o parâmetro `v` do `index.html`.
- Nunca apagar/sobrescrever coleções do Firestore sem backup.
- Usuário (Marcelo) trabalha em português do Brasil, no Mac, e prefere soluções simples, sem terminal.

## Padrão visual (obrigatório em toda mudança)
Polimento visual feito em 15/11/2026. Para não regredir (o Compras piorou em 16–17/11 por isso):
- **Não colocar estilo solto (`style="..."`) em linhas de tabela, listas ou cartões.** Criar ou reutilizar classes no bloco de CSS do projeto (indicado abaixo). Estilo inline só para valores dinâmicos (cor de loja, largura de barra).
- **Tabelas compactas:** cada linha de produto/cliente/lançamento cabe em ~2 linhas de texto. Controles extras (marcações, botões) ficam pequenos e na mesma linha; detalhes vão para um modal ou para a dica (`title`).
- **Nada passa da largura da tela**, exceto tabelas largas dentro de um contêiner que desliza (com a coluna de nome fixa à esquerda no celular).
- **Celular primeiro:** conferir em 390 px e em 1440 px. No celular: navegação numa faixa/barra única, filtros e chips em faixa que desliza, indicadores em 2 colunas, textos sem cortar no meio da palavra.
- **Números** com algarismos alinhados (`font-variant-numeric: tabular-nums`), sem fonte monoespaçada; valores com sinal não quebram linha.
- Reaproveitar as cores, raios, botões e chips que o sistema já usa — não criar um estilo novo para cada tela.

### Conferência antes de publicar
1. Abrir o sistema com **dados fictícios** e **sem acesso ao banco real** (veja "Como testar o visual" abaixo).
2. Fotografar as telas alteradas em 390 px e 1440 px (Playwright já instalado no ambiente; Chromium em `/opt/pw-browsers`).
3. Medir que `document.documentElement.scrollWidth` não passa da largura da janela em todas as abas.
4. Mostrar ao Marcelo as fotos de **antes e depois** na resposta e dizer o que não foi testado.

### Onde fica o visual / como testar o visual
- CSS no `<style>` do `estoque.html` (fim do bloco: "V56: polimento visual"). Telas em `React.createElement`; seletores da Escala usam `.ce-select`.
- Teste: Playwright com `addInitScript` definindo um `window.firebase` falso (Firestore compat com `collection/doc/get/onSnapshot`), bloqueando `gstatic.com/firebasejs` e servindo React 18 UMD do npm (`npm pack react@18 react-dom@18`); abrir `estoque.html?aba=<id>` para cada aba de `MODS`.
