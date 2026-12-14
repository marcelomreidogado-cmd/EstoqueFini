// Firebase compat falso em memória para testes (nunca toca o banco real)
(() => {
  const seed = window.__SEED__ || {};
  // __PERSISTIR__: o banco falso sobrevive a um location.reload (guardado no sessionStorage)
  const guardado = window.__PERSISTIR__ && sessionStorage.getItem("__FAKE_STORE__");
  const store = guardado ? JSON.parse(guardado) : JSON.parse(JSON.stringify(seed));
  if (window.__PERSISTIR__) setInterval(() => sessionStorage.setItem("__FAKE_STORE__", JSON.stringify(store)), 50);
  const FV_DELETE = { __apagar__: true };
  class FieldPath { constructor(...segs) { this.segs = segs; } }
  window.__STORE__ = store;
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const merge = (a, b) => {
    const out = { ...(a || {}) };
    for (const [k, v] of Object.entries(b || {})) {
      out[k] = v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object" && !Array.isArray(out[k]) ? merge(out[k], v) : clone(v);
    }
    return out;
  };
  const snap = (id, d, col, pendente) => ({ id, exists: d !== undefined, data: () => clone(d), ref: col ? docRef(col, id) : undefined, metadata: { hasPendingWrites: !!pendente, fromCache: !!pendente } });
  // como o Firestore: quem escuta um documento (onSnapshot) é avisado a cada gravação nele
  const ouvintes = {};
  // como o Firestore real: a gravação deste aparelho chega primeiro com hasPendingWrites=true; a confirmação do servidor
  // (hasPendingWrites=false) só chega para quem pediu { includeMetadataChanges: true }
  const avisar = (col, id) => setTimeout(() => (ouvintes[col + "/" + id] || []).forEach(o => { o.cb(snap(id, (store[col] || {})[id], col, true)); if (o.meta) setTimeout(() => o.cb(snap(id, (store[col] || {})[id], col, false)), 30); }), 0);
  const docRef = (col, id) => ({
    id,
    get: async () => snap(id, (store[col] || {})[id], col),
    set: async (d, opt) => { store[col] = store[col] || {}; store[col][id] = opt && opt.merge ? merge(store[col][id], d) : clone(d); avisar(col, id); },
    update: async (d, ...resto) => { store[col] = store[col] || {}; const atual = clone(store[col][id]) || {};
      // como o Firestore: update(obj) troca o campo de 1º nível inteiro; "a.b" e FieldPath mexem só naquela chave; FieldValue.delete() apaga
      const pares = d instanceof FieldPath || typeof d === "string" && resto.length ? [[d, resto[0]], ...Array.from({ length: (resto.length - 1) / 2 }, (_, i) => [resto[1 + 2 * i], resto[2 + 2 * i]])] : Object.entries(d || {});
      for (const [k, v] of pares) { const partes = k instanceof FieldPath ? k.segs : String(k).split("."); let o = atual;
        partes.slice(0, -1).forEach(pp => { o[pp] = o[pp] && typeof o[pp] === "object" ? o[pp] : {}; o = o[pp]; });
        const ult = partes[partes.length - 1]; if (v === FV_DELETE) delete o[ult]; else o[ult] = clone(v); }
      store[col][id] = atual; avisar(col, id); },
    delete: async () => { if (store[col]) delete store[col][id]; avisar(col, id); },
    onSnapshot: (a, b) => { const meta = typeof a === "object" && !!(a && a.includeMetadataChanges), cb = typeof a === "function" ? a : b, k = col + "/" + id, o = { cb, meta }; (ouvintes[k] = ouvintes[k] || []).push(o); cb(snap(id, (store[col] || {})[id], col)); return () => { ouvintes[k] = (ouvintes[k] || []).filter(x => x !== o); }; },
  });
  let auto = 0;
  const colRef = col => ({
    doc: id => docRef(col, id),
    add: async d => { const id = "auto" + (++auto); await docRef(col, id).set(d); return docRef(col, id); },
    get: async () => { const docs = Object.entries(store[col] || {}).map(([id, d]) => snap(id, d, col)); return { docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) }; },
    where() { return this; }, orderBy() { return this; }, limit() { return this; },
    onSnapshot: cb => { colRef(col).get().then(cb); return () => {}; },
  });
  const batch = () => { const ops = []; return { set: (r, d, o) => ops.push(() => r.set(d, o)), update: (r, ...a) => ops.push(() => r.update(...a)), delete: r => ops.push(() => r.delete()), commit: async () => { for (const op of ops) await op(); } }; };
  const fs = () => ({ collection: colRef, batch, enablePersistence: async () => {}, settings() {} });
  fs.FieldPath = FieldPath;
  fs.FieldValue = { serverTimestamp: () => new Date().toISOString(), delete: () => FV_DELETE };
  window.firebase = { apps: [], initializeApp() { this.apps.push({}); return {}; }, firestore: fs, app() { return {}; } };
})();
