/* CronoActiv · 07_codec.js · formato compacto para QR y enlaces, fragmentos de URL, huella */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util;
  const C = (CA.codec = {});
  const FORMATO = 1;

  function recortaCola(arr, vacios) {
    let n = arr.length;
    while (n > 0 && vacios(arr[n - 1])) n--;
    return arr.slice(0, n);
  }
  const esVacio = function (x) { return x === '' || x === 0 || x == null || (Array.isArray(x) && !x.length); };

  /* Documento -> arreglo corto. Las fechas van como días desde el inicio; las referencias, por posición. */
  C.compacto = function (doc, opc) {
    opc = opc || {};
    const d0 = U.aDia(doc.inicio);
    const pos = {};
    doc.acts.forEach(function (a, i) { pos[a.id] = i; });
    const fpos = {};
    doc.fases.forEach(function (f, i) { fpos[f.id] = i; });
    const c = doc.cal;
    let mask = 0;
    c.habiles.forEach(function (h, i) { if (h) mask |= (1 << i); });
    const cal = [c.modo === 'naturales' ? 1 : 0, mask, c.festivosMX ? 1 : 0, c.extra.map(function (x) { return x.nombre && x.nombre !== 'Día inhábil' ? [U.aDia(x.fecha) - d0, x.nombre] : U.aDia(x.fecha) - d0; })];
    const acts = doc.acts.map(function (a) {
      const anc = a.modo === 'tras' ? [a.desfase || 0].concat(a.pred.map(function (p) { return pos[p]; }).filter(function (x) { return x != null; })) : (U.aDia(a.fecha || doc.inicio) - d0);
      return recortaCola([a.nombre, a.dur, anc, a.resp || '', a.fase == null ? 0 : fpos[a.fase] + 1, a.avance || 0, opc.notas === false ? '' : (a.notas || '')], esVacio);
    });
    const mb = doc.membrete;
    const hayMb = mb.lineas.some(Boolean) || mb.pie || mb.firmas.length;
    const membrete = (hayMb && opc.membrete !== false) ? [recortaCola(mb.lineas.slice(), esVacio), mb.pie || '', mb.firmas.map(function (f) { return [f.rol, f.nombre, f.cargo]; })] : 0;
    let base = 0;
    if (opc.base !== false && doc.base) base = [U.aDia(doc.base.fecha) - d0, doc.acts.map(function (a) { const b = doc.base.acts[a.id]; return b ? [b[0] - d0, b[1] - d0] : 0; })];
    const out = [FORMATO, doc.titulo, d0, cal, doc.fases.map(function (f) { return [f.nombre, f.color]; }), acts, doc.org || '', doc.descripcion || '', membrete, base, doc.rev || 1];
    if (opc.logo && mb.logo) out.push(mb.logo);
    return out;
  };

  C.deCompacto = function (x) {
    if (!Array.isArray(x) || x[0] !== FORMATO) throw new Error('Formato de cronograma no reconocido.');
    const d0 = Math.round(Number(x[2]));
    if (!isFinite(d0)) throw new Error('Cronograma sin fecha de inicio.');
    const fecha = function (off) { return U.deDia(d0 + Math.round(Number(off) || 0)); };
    const idAct = function (i) { return 'q' + (i < 36 ? '0' : '') + i.toString(36); };
    const idFase = function (i) { return 'f' + i.toString(36); };
    const cal = Array.isArray(x[3]) ? x[3] : [0, 62, 1, []];
    const habiles = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return (cal[1] >> i) & 1; });
    const acts = (Array.isArray(x[5]) ? x[5] : []).map(function (a, i) {
      a = Array.isArray(a) ? a : [];
      const anc = a[2];
      const o = { id: idAct(i), nombre: a[0], dur: a[1] == null ? 0 : a[1], resp: a[3] || '', fase: a[4] > 0 ? idFase(a[4] - 1) : null, avance: a[5] || 0, notas: a[6] || '' };
      if (Array.isArray(anc)) { o.modo = 'tras'; o.desfase = anc[0] || 0; o.pred = anc.slice(1).map(function (p) { return idAct(p); }); }
      else { o.modo = 'fecha'; o.fecha = fecha(anc); }
      return o;
    });
    const mb = x[8];
    const doc = {
      id: null, titulo: x[1], inicio: U.deDia(d0), org: x[6] || '', descripcion: x[7] || '',
      cal: { modo: cal[0] ? 'naturales' : 'habiles', habiles: habiles, festivosMX: !!cal[2], extra: (cal[3] || []).map(function (e) { return Array.isArray(e) ? { fecha: fecha(e[0]), nombre: e[1] } : { fecha: fecha(e) }; }) },
      fases: (Array.isArray(x[4]) ? x[4] : []).map(function (f, i) { return { id: idFase(i), nombre: f[0], color: f[1] }; }),
      acts: acts,
      membrete: Array.isArray(mb) ? { lineas: mb[0] || [], pie: mb[1] || '', firmas: (mb[2] || []).map(function (f) { return { rol: f[0], nombre: f[1], cargo: f[2] }; }), logo: typeof x[11] === 'string' ? x[11] : null } : null,
      rev: x[10] || 1
    };
    if (Array.isArray(x[9])) {
      doc.base = { fecha: fecha(x[9][0]), acts: {} };
      (x[9][1] || []).forEach(function (b, i) { if (Array.isArray(b)) doc.base.acts[idAct(i)] = [d0 + b[0], d0 + b[1]]; });
    }
    return CA.modelo.normalizar(doc);
  };

  /* Bytes: [1 = deflate | 0 = sin comprimir] + JSON compacto. */
  C.empacar = async function (doc, opc) {
    const json = U.utf8(JSON.stringify(C.compacto(doc, opc)));
    if (U.hayDeflate) {
      try {
        const z = await U.comprimir(json);
        if (z.length < json.length) { const o = new Uint8Array(z.length + 1); o[0] = 1; o.set(z, 1); return o; }
      } catch (e) { /* sin compresión */ }
    }
    const o = new Uint8Array(json.length + 1); o[0] = 0; o.set(json, 1);
    return o;
  };
  C.desempacar = async function (bytes) {
    if (!bytes || bytes.length < 3) throw new Error('El enlace está incompleto.');
    let cuerpo = bytes.subarray(1);
    if (bytes[0] === 1) {
      if (!U.hayDeflate) throw new Error('Este navegador es muy antiguo para abrir el cronograma. Actualízalo e intenta de nuevo.');
      try { cuerpo = await U.descomprimir(cuerpo); } catch (e) { throw new Error('El enlace está dañado o incompleto.'); }
    } else if (bytes[0] !== 0) throw new Error('Formato de enlace no reconocido.');
    let x;
    try { x = JSON.parse(U.deUtf8(cuerpo)); } catch (e) { throw new Error('El enlace está dañado o incompleto.'); }
    return C.deCompacto(x);
  };

  /* Huella corta del contenido (SHA-256): cambia si cambia el título, una fecha, un avance o cualquier dato
     de las actividades. No depende del membrete ni de las firmas, para que el impreso y el QR coincidan. */
  C.huella = function (doc) {
    const c = C.compacto(doc, { base: false, membrete: false });
    c[10] = 0;
    const h = U.sha256hex(JSON.stringify(c)).slice(0, 8).toUpperCase();
    return h.slice(0, 4) + '-' + h.slice(4);
  };

  // ---------- enlaces ----------
  /* Enlace de texto (base64url) con el cronograma dentro. */
  C.enlace = async function (doc, base, opc) {
    const b = await C.empacar(doc, Object.assign({ base: false }, opc || {}));
    return base + '#c=' + U.b64(b) + U.control(b);
  };
  /* Partes para un QR de dos segmentos: prefijo en modo byte y carga en modo alfanumérico. */
  C.partesQR = async function (doc, base, opc) {
    const b = await C.empacar(doc, Object.assign({ base: false, membrete: false }, opc || {}));
    return { prefijo: base + '#q=', carga: U.b43(b) + U.control(b), bytes: b.length };
  };
  C.RE_ID = /^[A-Za-z0-9_-]{16,32}$/;
  C.RE_CLAVE = /^[A-Za-z0-9_-]{20,64}$/;
  /* Interpreta el fragmento de la URL. Devuelve null si no es de CronoActiv. */
  C.leerFragmento = function (hash) {
    const h = String(hash || '').replace(/^#/, '');
    const m = /^([cqva])=(.+)$/.exec(h);
    if (!m) return null;
    const tipo = m[1], resto = m[2];
    if (tipo === 'c' || tipo === 'q') {
      const cuerpo = resto.slice(0, -1), ctl = resto.slice(-1);
      let bytes;
      try { bytes = tipo === 'c' ? U.deB64(cuerpo) : U.deB43(cuerpo); } catch (e) { return { tipo: 'error', texto: 'El enlace está dañado o incompleto.' }; }
      if (U.control(bytes) !== ctl) return { tipo: 'error', texto: 'El enlace llegó incompleto. Pide que te lo envíen de nuevo o escanea otra vez el código.' };
      return { tipo: 'copia', bytes: bytes };
    }
    const p = resto.split('.');
    if (!C.RE_ID.test(p[0] || '') || !C.RE_CLAVE.test(p[1] || '')) return { tipo: 'error', texto: 'El enlace del cronograma en vivo está incompleto.' };
    if (tipo === 'v') return { tipo: 'vivo', id: p[0], k: p[1], impreso: /^\d{1,9}$/.test(p[2] || '') ? +p[2] : null, ta: null };
    if (!C.RE_CLAVE.test(p[2] || '')) return { tipo: 'error', texto: 'El enlace para marcar avances está incompleto.' };
    return { tipo: 'vivo', id: p[0], k: p[1], ta: p[2], impreso: null };
  };
})();
