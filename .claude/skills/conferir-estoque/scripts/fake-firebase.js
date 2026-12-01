// Firebase compat falso em memória para testes (nunca toca o banco real)
(() => {
  const seed = window.__SEED__ || {};
  const store = JSON.parse(JSON.stringify(seed));
  const FV_DELETE = { __apagar__: true };
  window.__STORE__ = store;
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const merge = (a, b) => {
    const out = { ...(a || {}) };
    for (const [k, v] of Object.entries(b || {})) {
      out[k] = v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object" && !Array.isArray(out[k]) ? merge(out[k], v) : clone(v);
    }
    return out;
  };
  const snap = (id, d) => ({ id, exists: d !== undefined, data: () => clone(d) });
  const docRef = (col, id) => ({
    id,
    get: async () => snap(id, (store[col] || {})[id]),
    set: async (d, opt) => { store[col] = store[col] || {}; store[col][id] = opt && opt.merge ? merge(store[col][id], d) : clone(d); },
    update: async d => { store[col] = store[col] || {}; const atual = clone(store[col][id]) || {}; const simples = {};
      for (const [k, v] of Object.entries(d || {})) { if (!k.includes(".")) { simples[k] = v; continue; } const partes = k.split("."); let o = atual; partes.slice(0, -1).forEach(pp => { o[pp] = o[pp] && typeof o[pp] === "object" ? o[pp] : {}; o = o[pp]; }); if (v === FV_DELETE) delete o[partes[partes.length - 1]]; else o[partes[partes.length - 1]] = clone(v); }
      store[col][id] = merge(atual, simples); },
    delete: async () => { if (store[col]) delete store[col][id]; },
    onSnapshot: (cb) => { cb(snap(id, (store[col] || {})[id])); return () => {}; },
  });
  let auto = 0;
  const colRef = col => ({
    doc: id => docRef(col, id),
    add: async d => { const id = "auto" + (++auto); await docRef(col, id).set(d); return docRef(col, id); },
    get: async () => { const docs = Object.entries(store[col] || {}).map(([id, d]) => snap(id, d)); return { docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) }; },
    where() { return this; }, orderBy() { return this; }, limit() { return this; },
    onSnapshot: cb => { colRef(col).get().then(cb); return () => {}; },
  });
  const fs = () => ({ collection: colRef, enablePersistence: async () => {}, settings() {} });
  fs.FieldValue = { serverTimestamp: () => new Date().toISOString(), delete: () => FV_DELETE };
  window.firebase = { apps: [], initializeApp() { this.apps.push({}); return {}; }, firestore: fs, app() { return {}; } };
})();
