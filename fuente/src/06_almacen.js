/* CronoActiv · 06_almacen.js · guardado local (IndexedDB con respaldo en memoria) y preferencias */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util;
  const A = (CA.almacen = {});
  const NOMBRE = 'cronoactiv', VER = 1;
  let db = null;
  const mem = { docs: new Map(), kv: new Map() };
  A.persistente = false;

  function pet(req) {
    return new Promise(function (ok, mal) {
      req.onsuccess = function () { ok(req.result); };
      req.onerror = function () { mal(req.error); };
    });
  }
  function almacen(nombre, modo) { return db.transaction(nombre, modo || 'readonly').objectStore(nombre); }

  A.abrir = function () {
    return new Promise(function (ok) {
      let listo = false;
      const fin = function () { if (!listo) { listo = true; ok(A.persistente); } };
      try {
        if (!globalThis.indexedDB) return fin();
        const req = indexedDB.open(NOMBRE, VER);
        req.onupgradeneeded = function () {
          const d = req.result;
          if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs', { keyPath: 'id' });
          if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
        };
        req.onsuccess = function () { db = req.result; A.persistente = true; db.onversionchange = function () { db.close(); }; fin(); };
        req.onerror = fin; req.onblocked = fin;
        setTimeout(fin, 2500);
      } catch (e) { fin(); }
    });
  };

  A.todos = async function () {
    if (db) { try { return await pet(almacen('docs').getAll()); } catch (e) { /* cae a memoria */ } }
    return Array.from(mem.docs.values()).map(U.copia);
  };
  A.lista = async function () {
    const docs = await A.todos();
    return docs.map(function (d) {
      let avance = 0, fin = null, ini = null, atrasadas = 0;
      try {
        const n = CA.modelo.normalizar(d), p = CA.modelo.calcular(n), r = CA.modelo.resumen(n, p);
        avance = r.avance; fin = p.fin; ini = p.ini; atrasadas = r.atrasadas;
      } catch (e) { /* documento ilegible: se lista igual */ }
      return { id: d.id, titulo: d.titulo || 'Sin título', org: d.org || '', modificado: d.modificado || 0, n: (d.acts || []).length, avance: avance, ini: ini, fin: fin, atrasadas: atrasadas, vivo: !!d.nube };
    }).sort(function (a, b) { return b.modificado - a.modificado; });
  };
  A.leer = async function (id) {
    let d = null;
    if (db) { try { d = await pet(almacen('docs').get(id)); } catch (e) { d = null; } }
    if (!d && mem.docs.has(id)) d = U.copia(mem.docs.get(id));
    return d ? CA.modelo.normalizar(d) : null;
  };
  A.guardar = async function (doc) {
    const copia = U.copia(doc);
    mem.docs.set(doc.id, copia);
    if (db) { try { await pet(almacen('docs', 'readwrite').put(copia)); mem.docs.delete(doc.id); return true; } catch (e) { return false; } }
    return false;
  };
  A.borrar = async function (id) {
    mem.docs.delete(id);
    if (db) { try { await pet(almacen('docs', 'readwrite').delete(id)); } catch (e) { /* nada */ } }
  };
  A.kv = async function (k) {
    if (db) { try { return await pet(almacen('kv').get(k)); } catch (e) { /* memoria */ } }
    return mem.kv.get(k);
  };
  A.kvPon = async function (k, v) {
    mem.kv.set(k, v);
    if (db) { try { await pet(almacen('kv', 'readwrite').put(v, k)); } catch (e) { /* memoria */ } }
  };

  /* Respaldo de todo. Al restaurar nunca se reemplaza: lo que ya existe entra como copia. */
  A.respaldo = async function () {
    const docs = await A.todos();
    return JSON.stringify({ tipo: 'cronoactiv-respaldo', v: 1, fecha: U.hoy(), docs: docs });
  };
  A.archivoDe = function (doc) {
    return JSON.stringify({ tipo: 'cronoactiv', v: 1, doc: doc });
  };
  /* Devuelve los documentos importados (ya guardados). Acepta respaldo completo o archivo de un cronograma. */
  A.importar = async function (texto) {
    let o;
    try { o = JSON.parse(texto); } catch (e) { throw new Error('El archivo no es de CronoActiv o está dañado.'); }
    let lista;
    if (o && o.tipo === 'cronoactiv-respaldo' && Array.isArray(o.docs)) lista = o.docs;
    else if (o && o.tipo === 'cronoactiv' && o.doc) lista = [o.doc];
    else throw new Error('El archivo no es de CronoActiv.');
    const existentes = new Set((await A.todos()).map(function (d) { return d.id; }));
    const hechos = [];
    for (const crudo of lista.slice(0, 200)) {
      const d = CA.modelo.normalizar(crudo);
      if (existentes.has(d.id)) { d.id = U.id(10); d.titulo = U.recorta(d.titulo + ' (importado)', 120); d.nube = null; }
      existentes.add(d.id);
      await A.guardar(d);
      hechos.push(d);
    }
    return hechos;
  };

  // ---------- preferencias pequeñas (localStorage con respaldo en memoria) ----------
  const prefMem = {};
  A.pref = function (k, def) {
    try { const v = localStorage.getItem('ca.' + k); if (v != null) return JSON.parse(v); } catch (e) { /* sin almacenamiento */ }
    return (k in prefMem) ? prefMem[k] : def;
  };
  A.prefPon = function (k, v) {
    prefMem[k] = v;
    try { localStorage.setItem('ca.' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ }
  };
})();
