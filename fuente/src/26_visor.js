/* CronoActiv · 26_visor.js · lo que ve quien abre un enlace o escanea un código: copia fiel o versión en vivo */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, M = CA.modelo, UI = CA.ui, A = CA.almacen, N = CA.nube, C = CA.codec, e = U.esc, ico = UI.ico, app = CA.app, $ = UI.$;
  const Vz = (CA.visor = {});
  let reloj = null;

  Vz.detener = function () { clearInterval(reloj); reloj = null; };
  function entrar(doc, v) {
    UI.cerrarHojas();
    if (CA.sync) CA.sync.detener();
    app.modo = 'visor'; app.visor = v; app.doc = doc; app.undo = []; app.redo = []; app.gz = null; app.mes = null; app.filtroResp = '';
    app.vista = doc.acts.length ? 'hoy' : 'lista';
    app.recalcular();
    app.pintar();
    window.scrollTo(0, 0);
  }
  /* Recompone el documento visible: lo publicado + avances del servidor + avances propios aún sin enviar. */
  function componer() {
    const v = app.visor;
    if (!v || !v.base) return;
    const d = M.normalizar(U.copia(v.base));
    v.avances.forEach(function (x) { if (x.seq > v.aplicado) M.aplicarAvance(d, x.e); });
    cola().forEach(function (x) { if (x.id === v.id) M.aplicarAvance(d, x.e); });
    app.doc = d;
    app.recalcular();
  }
  const cola = function () { return A.pref('cola', []); };

  Vz.abrir = async function (frag) {
    Vz.detener();
    if (frag.tipo === 'error') { UI.aviso(frag.texto, { tipo: 'alerta', ms: 8000 }); return app.irGaleria(); }
    if (frag.tipo === 'copia') {
      try {
        const doc = await C.desempacar(frag.bytes);
        entrar(doc, { vivo: false, huella: C.huella(doc) });
      } catch (err) { UI.aviso(err.message, { tipo: 'alerta', ms: 8000 }); app.irGaleria(); }
      return;
    }
    const v = { vivo: true, id: frag.id, k: frag.k, ta: frag.ta, impreso: frag.impreso, version: 0, seq: 0, aplicado: 0, base: null, avances: [], estado: 'cargando', t: 0, acepta: false };
    if (!N.activa()) { UI.aviso(N.motivo(), { tipo: 'alerta', ms: 8000 }); return app.irGaleria(); }
    const guardado = await A.kv('vivo:' + v.id);
    if (guardado && guardado.doc) { v.base = guardado.doc; v.version = guardado.version || 0; v.aplicado = guardado.aplicado || 0; v.t = guardado.t || 0; v.acepta = !!guardado.acepta; v.estado = 'guardado'; }
    app.visor = v;
    if (v.base) { entrar(M.normalizar(U.copia(v.base)), v); componer(); app.pintar(); }
    else { app.modo = 'carga'; document.getElementById('app').innerHTML = '<div class="cargando"><div class="giro"></div><p>Abriendo el cronograma…</p></div>'; }
    await Vz.refrescar(true);
    reloj = setInterval(function () { if (!document.hidden) Vz.refrescar(); }, 25000);
  };

  Vz.refrescar = async function (primera) {
    const v = app.visor;
    if (!v || !v.vivo || v.ocupado) return;
    v.ocupado = true;
    try {
      await vaciarCola();
      const r = await N.leer(v.id, v.k, { version: v.base ? v.version : 0, seq: v.seq });
      if (app.visor !== v) return;
      if (!r.existe) {
        v.estado = 'retirado';
        if (!v.base) { Vz.detener(); UI.aviso('Este cronograma ya no está publicado.', { tipo: 'alerta', ms: 8000 }); return app.irGaleria(); }
        v.acepta = false;
        if (!UI.hojaArriba()) app.pintar(); else { v.sucio = true; pintarFranja(); }
      } else {
        const cambio = !!r.doc || r.avances.length > 0 || v.estado !== 'ok';
        if (r.doc) { if (v.base && !primera) UI.aviso('El cronograma se actualizó a la versión ' + r.version + '.'); v.base = r.doc; v.aplicado = r.aplicado || 0; v.avances = v.avances.filter(function (x) { return x.seq > v.aplicado; }); }
        r.avances.forEach(function (x) { v.avances.push(x); v.seq = Math.max(v.seq, x.seq); });
        v.version = r.version; v.acepta = r.aceptaAvances; v.estado = 'ok'; v.t = Date.now();
        A.kvPon('vivo:' + v.id, { doc: v.base, version: v.version, aplicado: v.aplicado, acepta: v.acepta, t: v.t });
        if (app.modo !== 'visor') entrar(M.normalizar(U.copia(v.base)), v);
        if (cambio && !UI.hojaArriba()) { componer(); app.pintar(); } else if (cambio) { componer(); v.sucio = true; } else pintarFranja();
      }
    } catch (err) {
      if (app.visor !== v) return;
      if (!v.base) { Vz.detener(); UI.aviso(err.red ? 'No hay conexión para abrir el cronograma. Intenta de nuevo cuando vuelva la red.' : err.message, { tipo: 'alerta', ms: 9000 }); return app.irGaleria(); }
      v.estado = err.red ? 'sin-red' : 'error'; v.error = err.message;
      pintarFranja();
    } finally { v.ocupado = false; }
  };
  function pintarFranja() { const f = document.querySelector('.franja.visor'); if (f) f.outerHTML = Vz.franja(); }

  Vz.franja = function () {
    const v = app.visor;
    if (!v) return '';
    if (!v.vivo) return '<div class="franja visor info">' + ico('ojo') + '<p><b>Copia del cronograma.</b> Muestra los datos tal como estaban al generar el código. Huella ' + e(v.huella) + '.</p></div>';
    let s = '';
    const cuando = v.t ? U.hace(v.t) : '';
    if (v.estado === 'ok') s = '<b>En vivo · versión ' + v.version + '.</b> Actualizado ' + cuando + '.' + (v.ta && v.acepta ? ' Puedes marcar avances.' : '');
    else if (v.estado === 'sin-red') s = '<b>Sin conexión.</b> Ves lo último que se cargó (' + cuando + ', versión ' + v.version + ').';
    else if (v.estado === 'retirado') s = '<b>Este cronograma ya no se comparte en vivo.</b> Ves la última versión que se cargó (' + v.version + ').';
    else if (v.estado === 'guardado') s = 'Actualizando… Ves lo último que se cargó ' + cuando + '.';
    else if (v.estado === 'error') s = '<b>No se pudo actualizar.</b> ' + e(v.error || '');
    else s = 'Cargando…';
    const pend = cola().filter(function (x) { return x.id === v.id; }).length;
    if (pend) s += ' ' + U.plural(pend, 'avance espera', 'avances esperan') + ' conexión para enviarse.';
    let imp = '';
    if (v.impreso != null && v.estado === 'ok') imp = v.impreso === v.version ? '<div class="franja visor-impreso ok">' + ico('check') + '<p><b>El impreso que escaneaste está vigente</b> (versión ' + v.version + ').</p></div>' :
      '<div class="franja visor-impreso alerta">' + ico('alerta') + '<p><b>El impreso que escaneaste ya no está vigente.</b> Es la versión ' + v.impreso + ' y la actual es la ' + v.version + '. Lo que ves aquí es lo vigente.</p></div>';
    return '<div class="franja visor ' + (v.estado === 'ok' ? 'vivo' : (v.estado === 'sin-red' || v.estado === 'retirado' || v.estado === 'error' ? 'alerta' : 'info')) + '">' + ico(v.estado === 'ok' ? 'nube' : 'reloj') + '<p>' + s + '</p><button type="button" class="btn-txt solo-ancho" data-acc="visor-refrescar">Actualizar</button></div>' + imp;
  };

  // ---------- avances desde el visor ----------
  async function vaciarCola() {
    const v = app.visor;
    let q = cola();
    if (!q.length) return;
    const quedan = [];
    for (const x of q) {
      try { await N.enviarAvance(x.id, x.k, x.ta, x.e); }
      catch (err) { if (err.red) quedan.push(x); else if (v && x.id === v.id) UI.aviso('No se aceptó un avance: ' + err.message, { tipo: 'alerta', ms: 7000 }); }
    }
    A.prefPon('cola', quedan);
  }
  function pedirNombre() {
    return new Promise(function (ok) {
      const ya = A.pref('quien', '');
      if (ya) return ok(ya);
      let nombre = null;
      const h = UI.hoja({ titulo: '¿Quién marca el avance?', clase: 'chica', html: '<p class="parrafo">Tu nombre aparece junto al avance para que el equipo sepa quién lo registró. Se recuerda en este dispositivo.</p><form novalidate autocomplete="off"><input class="campo" id="q-nombre" maxlength="40" autofocus placeholder="Tu nombre" aria-label="Tu nombre"></form>',
        pie: '<button type="button" class="btn" data-cerrar>Cancelar</button><button type="button" class="btn pri" id="q-ok">Continuar</button>', alCerrar: function () { ok(nombre); } });
      const listo = function () { const t = $('#q-nombre', h.cuerpo).value.trim(); if (!t) return UI.aviso('Escribe tu nombre.'); nombre = U.recorta(t, 40); A.prefPon('quien', nombre); h.cerrar(); };
      $('#q-ok', h.pie).addEventListener('click', listo);
      h.cuerpo.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); listo(); });
    });
  }
  Vz.marcar = async function (id, pct, nota) {
    const v = app.visor;
    if (!v || !v.vivo || !v.ta) return UI.aviso('Este enlace es solo de consulta.');
    if (!v.acepta) return UI.aviso('Quien publicó el cronograma no permite marcar avances por ahora.', { tipo: 'alerta' });
    const quien = await pedirNombre();
    if (!quien) return false;
    const a = M.act(app.doc, id);
    if (!a) return false;
    const q = cola();
    q.push({ id: v.id, k: v.k, ta: v.ta, e: { a: id, p: pct, n: U.recorta(nota || '', 240), q: quien, t: Date.now() } });
    A.prefPon('cola', q.slice(-200));
    componer(); app.pintar();
    UI.aviso('Avance registrado: «' + a.nombre + '» al ' + pct + ' %');
    Vz.refrescar();
    return true;
  };

  /* Detalle de una actividad (solo lectura), con controles de avance si el enlace lo permite. */
  Vz.detalle = function (id) {
    const d = app.doc, a = M.act(d, id), v = app.visor;
    if (!a) return;
    const p = app.plan.por[a.id], fa = a.fase ? M.fase(d, a.fase) : null, c = M.colorDe(d, a);
    const puede = v && v.vivo && v.ta && v.acepta && v.estado !== 'retirado';
    const bit = d.bitacora.filter(function (b) { return b.a === a.id; }).slice(-5).reverse();
    const dato = function (k, val) { return val ? '<div><dt>' + k + '</dt><dd>' + val + '</dd></div>' : ''; };
    const h = UI.hoja({ titulo: a.nombre, html: '<p class="det-estado">' + UI.pildora(p.estado, p.estado === 'atrasada' ? U.plural(p.atraso, 'día', 'días') : '') + UI.barra(a.avance, c.fuerte) + '<b>' + a.avance + ' %</b></p>' +
      '<dl class="datos">' + dato('Fechas', p.hito ? e(U.fmt(p.ini, 'largo')) : e(U.fmt(p.ini, 'dia') + ' al ' + U.fmt(p.fin, 'dia') + ' ' + U.partes(p.fin).a)) + dato('Duración', e(M.durTexto(d, a))) + dato('Responsable', e(a.resp)) + dato('Fase', fa ? e(fa.nombre) : '') + dato('Notas', e(a.notas)) + '</dl>' +
      (puede ? '<fieldset class="campo-g"><legend>Marcar avance</legend><div class="avance-ctl"><input type="range" id="v-av" min="0" max="100" step="5" value="' + a.avance + '" aria-label="Porcentaje de avance"><output id="v-av-o">' + a.avance + ' %</output></div><div class="rapidos">' + [25, 50, 75, 100].map(function (x) { return '<button type="button" class="btn" data-av="' + x + '">' + (x === 100 ? 'Terminada' : x + ' %') + '</button>'; }).join('') + '</div>' +
        '<input class="campo" id="v-nota" maxlength="240" placeholder="Nota (opcional)" aria-label="Nota del avance"></fieldset>' : '') +
      (bit.length ? '<h3 class="sub">Últimos registros</h3><ul class="bitacora">' + bit.map(function (b) { return '<li><b>' + e(b.q || 'Sin nombre') + '</b>' + (b.p != null ? ' · ' + b.p + ' %' : '') + '<span>' + U.hace(b.t) + '</span>' + (b.n ? '<p>' + e(b.n) + '</p>' : '') + '</li>'; }).join('') + '</ul>' : ''),
      pie: puede ? '<button type="button" class="btn" data-cerrar>Cerrar</button><button type="button" class="btn pri" id="v-enviar">' + ico('check') + '<span>Enviar avance</span></button>' : '',
      alCerrar: function () { if (v && v.sucio) { v.sucio = false; app.pintar(); } } });
    if (!puede) return;
    const rg = $('#v-av', h.cuerpo), out = $('#v-av-o', h.cuerpo);
    rg.addEventListener('input', function () { out.textContent = rg.value + ' %'; });
    h.cuerpo.addEventListener('click', function (ev) { const b = ev.target.closest('[data-av]'); if (b) { rg.value = b.dataset.av; out.textContent = rg.value + ' %'; } });
    $('#v-enviar', h.pie).addEventListener('click', async function () { const pct = +rg.value, nota = $('#v-nota', h.cuerpo).value.trim(); h.cerrar(); await Vz.marcar(id, pct, nota); });
  };

  Object.assign(app.acc, {
    'visor-refrescar': function () { Vz.refrescar(); UI.aviso('Buscando cambios…', { ms: 1500 }); },
    'guardar-copia': async function () {
      if (app.modo !== 'visor') return;
      const d = M.normalizar(U.copia(app.doc));
      d.id = U.id(10); d.nube = null; d.creado = d.modificado = Date.now();
      Vz.detener();
      try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { /* sin historial */ }
      await app.crear(d);
      UI.aviso('Copia guardada en este dispositivo. Ya puedes editarla.', { ms: 5000 });
    }
  });
  window.addEventListener('online', function () { if (app.modo === 'visor') Vz.refrescar(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && app.modo === 'visor') Vz.refrescar(); });
})();
