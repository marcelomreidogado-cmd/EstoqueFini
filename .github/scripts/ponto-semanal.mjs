// Conferência da Folha de Ponto × Escala (só leitura).
// Usada pela conferência semanal do GitHub (só contagens, sem nomes no aviso) e pelo assistente conferente-ponto
// (com nomes e dias, só na tela de quem pediu): node .github/scripts/ponto-semanal.mjs --detalhado [AAAA-MM]
//
// O que procura, em cada dia que já passou:
//  - batida guardada pelo ID (registrosPonto) que não está na linha do dia (foi apagada ao trocar o tipo ou à mão);
//  - "Folga extra" ou "Falta" marcada à mão num dia que a escala tem como folga normal (desconta a jornada sem motivo);
//  - folga/falta marcada à mão num dia em que a escala põe a funcionária para trabalhar;
//  - dia de trabalho na escala sem nenhuma batida e sem tipo (a partir de 01/12/2026, quando o ponto passou a seguir a escala);
//  - dia com entrada e sem saída (ou almoço pela metade).
export const CAMPOS = ["entrada", "saidaAlmoco", "retornoAlmoco", "saidaAlmoco2", "retornoAlmoco2", "saida"];
const SEGUE_ESCALA_DESDE = "2026-12-01";

const folgasDoDia = e => String((e && e.folga) || "").split(",").map(x => x.trim()).filter(Boolean);
const trabalhaNoDia = (e, nome) => ((e && e.slots) || []).some(s => s && s.nome === nome);

export function conferirPonto({ ponto, escala, mes, hojeIso }) {
  const achados = [];
  const funcs = (ponto && ponto.funcionarias) || {};
  const diasEsc = (escala && escala.dias) || {};
  const [a, m] = mes.split("-").map(Number);
  const nd = new Date(a, m, 0).getDate();
  const nomes = new Set(Object.keys(funcs));
  Object.values(diasEsc).forEach(e => { folgasDoDia(e).forEach(n => nomes.add(n)); ((e && e.slots) || []).forEach(s => s && s.nome && nomes.add(s.nome)); });
  for (const nome of nomes) {
    const dias = ((funcs[nome] || {}).dias) || {};
    for (let d = 1; d <= nd; d++) {
      const dd = String(d).padStart(2, "0"), iso = `${mes}-${dd}`;
      if (iso >= hojeIso) break;
      const row = dias[dd] || {}, esc = diasEsc[dd] || {};
      const tipo = String(row.tipo || "");
      const temBatida = CAMPOS.some(c => row[c]);
      const regs = (row.registrosPonto || []).filter(g => g && g.campo && g.hora);
      const fora = regs.filter(g => CAMPOS.includes(g.campo) && !row[g.campo]);
      const porAdmin = row.alteradoManualPor && row.alteradoManualPor !== "TIPO_LIVRE";
      if (fora.length) achados.push({ tipo: "batida-fora", nome, iso, detalhe: `${fora.map(g => `${g.campo} ${g.hora}`).join(", ")} guardada(s) e fora da linha${porAdmin ? " (mudado no modo administrador)" : ""}` });
      if (row.tipoManual && !row.origemCompensacao) {
        if (["Folga extra", "Falta"].includes(tipo) && folgasDoDia(esc).includes(nome) && esc.tipoFolga !== "feriado") achados.push({ tipo: "desconto-indevido", nome, iso, detalhe: `"${tipo}" num dia que a escala tem como folga normal` });
        else if (["Folga", "Folga extra", "Falta"].includes(tipo) && trabalhaNoDia(esc, nome) && !temBatida) achados.push({ tipo: "diferente-escala", nome, iso, detalhe: `"${tipo}" num dia em que a escala põe para trabalhar` });
      }
      if (!tipo && !temBatida && iso >= SEGUE_ESCALA_DESDE && trabalhaNoDia(esc, nome)) achados.push({ tipo: "sem-batida", nome, iso, detalhe: "na escala para trabalhar e sem nenhuma batida" });
      if (temBatida && row.entrada && !row.saida && !row.saidaAlmoco2) achados.push({ tipo: "sem-saida", nome, iso, detalhe: `entrada ${row.entrada} e sem saída` });
      else if (temBatida && Boolean(row.saidaAlmoco) !== Boolean(row.retornoAlmoco)) achados.push({ tipo: "almoco-metade", nome, iso, detalhe: "almoço com só uma das batidas" });
    }
  }
  return achados;
}

export const ROTULOS = {
  "desconto-indevido": "tipo que desconta a jornada num dia de folga normal da escala",
  "batida-fora": "batida guardada pelo ID que não está na linha do dia",
  "diferente-escala": "folga/falta marcada num dia de trabalho da escala",
  "sem-batida": "dia de trabalho na escala sem nenhuma batida",
  "sem-saida": "dia com entrada e sem saída",
  "almoco-metade": "almoço com só uma das batidas",
};

export function resumoSemNomes(achados) {
  const cont = {};
  achados.forEach(x => { cont[x.tipo] = (cont[x.tipo] || 0) + 1; });
  return Object.entries(ROTULOS).filter(([t]) => cont[t]).map(([t, r]) => `${cont[t]} ${r}`);
}

// Uso direto (assistente conferente-ponto / Marcelo): mostra com nomes, só no terminal.
if (process.argv[1] && process.argv[1].endsWith("ponto-semanal.mjs")) {
  const { lerDocumento } = await import("./firestore.mjs");
  const hoje = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  const arg = process.argv.find(x => /^\d{4}-\d{2}$/.test(x));
  const meses = arg ? [arg] : [hojeIso.slice(0, 7), (() => { const d = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })()];
  for (const mes of meses) {
    const achados = conferirPonto({ ponto: await lerDocumento(`fini_folha_ponto/${mes}`), escala: await lerDocumento(`fini_escala/${mes}`), mes, hojeIso });
    console.log(`\n## ${mes}: ${achados.length ? achados.length + " ponto(s) para conferir" : "nada a conferir"}`);
    if (process.argv.includes("--detalhado")) achados.sort((x, y) => (x.nome + x.iso).localeCompare(y.nome + y.iso)).forEach(x => console.log(`- ${x.nome} ${x.iso.split("-").reverse().join("/")}: ${x.detalhe}`));
    else resumoSemNomes(achados).forEach(l => console.log(`- ${l}`));
  }
}
