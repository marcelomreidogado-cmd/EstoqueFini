// Leitura do Firestore pela API REST (somente leitura; a mesma chave pública que o sistema usa no navegador).
const PROJETO = "ficha-tecnica-burger";
const CHAVE = process.env.FIRESTORE_API_KEY || "AIzaSyAsHpGbvRwEinIanr9EKeJPb9L3pXbZ4-k";
const BASE = `https://firestore.googleapis.com/v1/projects/${PROJETO}/databases/(default)/documents`;

export function decodificar(v) {
  if (!v || typeof v !== "object") return null;
  if ("nullValue" in v) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("timestampValue" in v) return v.timestampValue;
  if ("referenceValue" in v) return v.referenceValue;
  if ("bytesValue" in v) return v.bytesValue;
  if ("geoPointValue" in v) return v.geoPointValue;
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodificar);
  if ("mapValue" in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, decodificar(x)]));
  return null;
}

async function pedir(url) {
  for (let tentativa = 1; ; tentativa++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    if (r.status === 404) return null;
    if (tentativa >= 4) throw new Error(`Firestore respondeu ${r.status} para ${url.replace(/key=[^&]+/, "key=…")}: ${(await r.text()).slice(0, 200)}`);
    await new Promise(res => setTimeout(res, 1500 * tentativa));
  }
}

export async function lerDocumento(caminho) {
  const j = await pedir(`${BASE}/${caminho}?key=${CHAVE}`);
  return j ? decodificar({ mapValue: { fields: j.fields || {} } }) : null;
}

export async function lerColecao(colecao) {
  const docs = {};
  let token = "";
  do {
    const j = await pedir(`${BASE}/${colecao}?pageSize=300&key=${CHAVE}${token ? `&pageToken=${encodeURIComponent(token)}` : ""}`);
    for (const d of (j && j.documents) || []) docs[d.name.split("/").pop()] = decodificar({ mapValue: { fields: d.fields || {} } });
    token = (j && j.nextPageToken) || "";
  } while (token);
  return docs;
}
