/* CronoActiv · 09_nube.js · QR vivo: cifrado en el dispositivo y llamadas al servidor */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util;
  const N = (CA.nube = {});

  N.hayCripto = function () { return !!(globalThis.crypto && crypto.subtle); };
  N.configurada = function () { const c = CA.config.nube; return !!(c && c.url && c.clave); };
  /* La vista de prueba dentro de Claude no puede conectarse a otros servidores. */
  N.aislada = function () { return !!(globalThis.claude && typeof globalThis.claude.use === 'function'); };
  N.activa = function () { return N.configurada() && N.hayCripto() && typeof fetch === 'function' && !N.aislada(); };
  N.motivo = function () {
    if (!N.configurada()) return 'El QR vivo está apagado en esta instalación de CronoActiv. Pide a quien te compartió el cronograma un QR sin internet, el enlace o el archivo.';
    if (N.aislada()) return 'Esta vista de prueba dentro de Claude no puede conectarse al servidor. El QR vivo funciona en la app publicada y en el archivo CronoActiv.html.';
    if (!N.hayCripto()) return 'Este navegador no permite cifrar aquí. Abre la app desde su dirección https.';
    return '';
  };

  // ---------- cifrado: AES-GCM de 256 bits, IV de 12 bytes, datos asociados = id ----------
  function clave(k) { return crypto.subtle.importKey('raw', U.deB64(k), 'AES-GCM', false, ['encrypt', 'decrypt']); }
  N.cifrar = async function (k, bytes, asociado) {
    const iv = U.azar(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: U.utf8(asociado || '') }, await clave(k), bytes));
    const o = new Uint8Array(12 + ct.length);
    o.set(iv); o.set(ct, 12);
    return U.b64(o);
  };
  N.descifrar = async function (k, b64, asociado) {
    const b = U.deB64(b64);
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: U.utf8(asociado || '') }, await clave(k), b.subarray(12)));
  };
  async function sellar(k, asociado, obj) {
    let bytes = U.utf8(JSON.stringify(obj)), marca = 0;
    if (U.hayDeflate && bytes.length > 200) { try { const z = await U.comprimir(bytes); if (z.length < bytes.length) { bytes = z; marca = 1; } } catch (e) { /* sin comprimir */ } }
    const o = new Uint8Array(bytes.length + 1);
    o[0] = marca; o.set(bytes, 1);
    return N.cifrar(k, o, asociado);
  }
  async function abrir(k, asociado, b64) {
    let b;
    try { b = await N.descifrar(k, b64, asociado); } catch (e) { throw new Error('La clave del enlace no abre este cronograma.'); }
    let cuerpo = b.subarray(1);
    if (b[0] === 1) cuerpo = await U.descomprimir(cuerpo);
    return JSON.parse(U.deUtf8(cuerpo));
  }
  N._sellar = sellar; N._abrir = abrir;

  N.crearClaves = function () {
    return { id: U.b64(U.azar(16)), k: U.b64(U.azar(32)), te: U.b64(U.azar(18)), ta: U.b64(U.azar(18)), version: 0, seq: 0, pendiente: true, t: 0 };
  };

  const ERRORES = { permiso: 'El servidor rechazó el cambio: este dispositivo no tiene permiso sobre ese cronograma.', tamano: 'El cronograma es demasiado grande para el servidor. Quita el logotipo o divide el cronograma.',
    lleno: 'El servidor llegó a su límite. Intenta más tarde.', no_existe: 'Ese cronograma ya no existe en el servidor.', id: 'Identificador inválido.', token: 'Token inválido.' };

  async function rpc(fn, args) {
    const c = CA.config.nube;
    /* Sin servidor configurado no sale ninguna petición: ni siquiera a la dirección de la propia app. */
    if (!N.configurada()) { const err = new Error('El QR vivo está apagado en esta instalación.'); err.apagado = true; throw err; }
    const ctl = new AbortController();
    const t = setTimeout(function () { ctl.abort(); }, 15000);
    let r;
    try {
      r = await fetch(String(c.url).replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, {
        method: 'POST', cache: 'no-store', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json', apikey: c.clave, Authorization: 'Bearer ' + c.clave },
        body: JSON.stringify(args)
      });
    } catch (e) { const err = new Error('Sin conexión con el servidor.'); err.red = true; throw err; }
    finally { clearTimeout(t); }
    if (!r.ok) { const err = new Error('El servidor respondió con un error (' + r.status + ').'); err.estado = r.status; throw err; }
    return r.json();
  }
  N._rpc = rpc;

  /* Publica la versión actual. Devuelve {ok, version} o {ok:false, conflicto:true, version}. */
  N.publicar = async function (doc, opc) {
    opc = opc || {};
    if (!doc.nube) doc.nube = N.crearClaves();
    const nb = doc.nube;
    const carga = U.copia(doc);
    delete carga.nube;
    carga.seqAplicado = nb.seq || 0;
    const blob = await sellar(nb.k, nb.id, carga);
    const r = await rpc('ca_publicar', {
      p_id: nb.id, p_blob: blob, p_edit: nb.te, p_avance_hash: opc.sinAvances ? null : U.sha256hex(nb.ta),
      p_version_base: (opc.forzar || !nb.version) ? null : nb.version, p_podar_hasta: nb.seq || 0
    });
    if (r && r.ok) { nb.version = r.version; nb.pendiente = false; nb.t = Date.now(); return { ok: true, version: r.version }; }
    if (r && r.error === 'conflicto') return { ok: false, conflicto: true, version: r.version };
    throw new Error(ERRORES[r && r.error] || 'El servidor no aceptó la publicación.');
  };

  /* Lee lo nuevo desde (version, seq). doc viene solo si la versión cambió. */
  N.leer = async function (id, k, desde) {
    desde = desde || {};
    const r = await rpc('ca_leer', { p_id: id, p_version: desde.version || 0, p_seq: desde.seq || 0 });
    if (!r || !r.existe) return { existe: false };
    const out = { existe: true, version: r.version, aceptaAvances: !!r.acepta_avances, actualizado: r.actualizado, doc: null, aplicado: null, avances: [] };
    if (r.blob) {
      const crudo = await abrir(k, id, r.blob);
      out.aplicado = Math.round(Number(crudo.seqAplicado) || 0);
      out.doc = CA.modelo.normalizar(crudo);
    }
    for (const a of (r.avances || [])) {
      try {
        const e = await abrir(k, id + '/a', a.blob);
        out.avances.push({ seq: a.seq, t: a.t, e: { a: String(e.a || ''), p: e.p == null ? null : U.clamp(Math.round(Number(e.p) || 0), 0, 100), n: U.recorta(String(e.n || ''), 240), q: U.recorta(String(e.q || ''), 40), t: Number(e.t) || a.t } });
      } catch (e) { /* avance ilegible: se ignora */ }
    }
    return out;
  };

  N.enviarAvance = async function (id, k, ta, e) {
    const blob = await sellar(k, id + '/a', e);
    const r = await rpc('ca_avance', { p_id: id, p_token: ta, p_blob: blob });
    if (r && r.ok) return r.seq;
    throw new Error(ERRORES[r && r.error] || 'El servidor no aceptó el avance.');
  };

  N.borrar = async function (doc) {
    const nb = doc.nube;
    if (!nb) return true;
    const r = await rpc('ca_borrar', { p_id: nb.id, p_edit: nb.te });
    if (r && (r.ok || r.error === 'no_existe')) { doc.nube = null; return true; }
    throw new Error(ERRORES[r && r.error] || 'No se pudo retirar del servidor.');
  };

  N.enlaces = function (nb, base) {
    return {
      consulta: base + '#v=' + nb.id + '.' + nb.k,
      avance: base + '#a=' + nb.id + '.' + nb.k + '.' + nb.ta,
      impreso: function (version) { return base + '#v=' + nb.id + '.' + nb.k + '.' + version; }
    };
  };

  /* Suma al documento los avances llegados de los visores. Devuelve cuántos aplicó. */
  N.fusionar = function (doc, avances) {
    let n = 0;
    avances.forEach(function (x) {
      if (x.seq <= (doc.nube ? doc.nube.seq : 0)) return;
      if (CA.modelo.aplicarAvance(doc, x.e)) n++;
      if (doc.nube) doc.nube.seq = Math.max(doc.nube.seq || 0, x.seq);
    });
    return n;
  };
})();
