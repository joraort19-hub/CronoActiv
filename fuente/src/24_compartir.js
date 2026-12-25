/* CronoActiv · 24_compartir.js · sincronización del QR vivo, hoja de compartir, hoja de exportar e imagen PNG */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, M = CA.modelo, UI = CA.ui, E = CA.exp, N = CA.nube, Q = CA.qr, C = CA.codec, A = CA.almacen;
  const e = U.esc, ico = UI.ico, app = CA.app, $ = UI.$, P = UI.plat;

  // ====================== sincronización del autor ======================
  const S = (CA.sync = { estado: '', ocupado: false, reloj: null, conflicto: null });
  const publicarLuego = U.espera(function () { S.publicar(); }, 2500);
  S.vivo = function () { return !!(app.modo === 'editor' && app.doc && app.doc.nube); };
  S.iniciar = function () {
    S.detener();
    if (!S.vivo() || !N.activa()) return S.pintarEstado();
    S.estado = app.doc.nube.pendiente ? 'pendiente' : 'ok';
    S.ciclo();
    S.reloj = setInterval(function () { if (!document.hidden) S.ciclo(); }, 30000);
  };
  S.detener = function () { clearInterval(S.reloj); S.reloj = null; publicarLuego.cancelar(); S.estado = ''; S.conflicto = null; };
  S.cambio = function () {
    if (!S.vivo()) return;
    app.doc.nube.pendiente = true;
    if (S.estado !== 'conflicto') S.estado = 'pendiente';
    S.pintarEstado();
    if (N.activa()) publicarLuego();
  };
  S.ciclo = async function () {
    if (!S.vivo() || S.ocupado || S.estado === 'conflicto') return;
    const doc = app.doc, nb = doc.nube;
    S.ocupado = true;
    try {
      const r = await N.leer(nb.id, nb.k, { version: nb.version, seq: nb.seq });
      if (doc !== app.doc) return;
      if (!r.existe) { nb.version = 0; nb.pendiente = true; }
      else if (r.version > nb.version && nb.version > 0) { S.estado = 'conflicto'; S.conflicto = r.version; S.pintarEstado(); S.avisarConflicto(); return; }
      else if (r.avances.length) {
        const n = N.fusionar(doc, r.avances);
        if (n) {
          const ult = r.avances[r.avances.length - 1].e, a = M.act(doc, ult.a);
          UI.aviso((ult.q || 'Alguien') + ' marcó ' + (a ? '«' + a.nombre + '»' : 'un avance') + (ult.p != null ? ' al ' + ult.p + ' %' : '') + (n > 1 ? ' (y ' + (n - 1) + ' más)' : ''), { ms: 6000 });
          app.tocar({ sinNube: true });
          nb.pendiente = true;
        }
      }
    } catch (err) { if (err.red) S.estado = 'sin-red'; S.pintarEstado(); return; }
    finally { S.ocupado = false; }
    if (nb.pendiente) await S.publicar(); else { S.estado = 'ok'; S.pintarEstado(); }
  };
  S.publicar = async function (opc) {
    if (!S.vivo() || !N.activa()) return false;
    if (S.ocupado) { publicarLuego(); return false; }
    const doc = app.doc;
    S.ocupado = true; S.estado = 'publicando'; S.pintarEstado();
    try {
      const r = await N.publicar(doc, { forzar: opc && opc.forzar, sinAvances: !!doc.nube.sa });
      if (r.ok) { S.estado = 'ok'; S.conflicto = null; A.guardar(doc); }
      else if (r.conflicto) { S.estado = 'conflicto'; S.conflicto = r.version; S.avisarConflicto(); }
    } catch (err) { S.estado = err.red ? 'sin-red' : 'error'; S.error = err.message; if (!err.red) UI.aviso(err.message, { tipo: 'alerta', ms: 7000 }); }
    finally { S.ocupado = false; }
    S.pintarEstado();
    const h = UI.hojaArriba();
    if (h && h.alPublicar) h.alPublicar();
    return S.estado === 'ok';
  };
  S.avisarConflicto = function () {
    if (S._avisado === S.conflicto) return;
    S._avisado = S.conflicto;
    UI.aviso('Otro dispositivo publicó una versión más nueva de este cronograma.', { tipo: 'alerta', ms: 12000, accion: { texto: 'Resolver', fn: S.resolver } });
  };
  S.resolver = function () {
    const h = UI.hoja({ titulo: 'Dos versiones del mismo cronograma', clase: 'chica', html: '<p class="parrafo">En el servidor hay una versión más nueva (la ' + S.conflicto + ') publicada desde otro dispositivo. Elige cuál se queda como vigente.</p>',
      pie: '<button type="button" class="btn" data-r="traer">Traer la del servidor</button><button type="button" class="btn pri" data-r="mia">Publicar la de este dispositivo</button>' });
    h.pie.addEventListener('click', async function (ev) {
      const b = ev.target.closest('[data-r]');
      if (!b) return;
      h.cerrar();
      const nb = app.doc.nube;
      if (b.dataset.r === 'mia') { S.estado = 'pendiente'; return S.publicar({ forzar: true }); }
      try {
        const r = await N.leer(nb.id, nb.k, {});
        if (!r.existe || !r.doc) throw new Error('No se pudo leer la versión del servidor.');
        app.marcar();
        const d = r.doc;
        d.id = app.doc.id; d.nube = Object.assign({}, nb, { version: r.version, seq: Math.max(nb.seq || 0, r.aplicado || 0), pendiente: false });
        N.fusionar(d, r.avances);
        app.doc = d; S.estado = 'ok'; S.conflicto = null;
        app.tocar({ sinNube: true });
        UI.aviso('Se trajo la versión ' + r.version + ' del servidor.');
      } catch (err) { UI.aviso(err.message, { tipo: 'alerta' }); }
    });
  };
  S.pintarEstado = function () {
    const el = document.getElementById('estado-nube');
    if (!el) return;
    if (!S.vivo() || !N.configurada()) { el.innerHTML = ''; return; }
    const nb = app.doc.nube;
    const T = { ok: ['vivo', 'En vivo · v' + nb.version], pendiente: ['pend', 'Por publicar'], publicando: ['pend', 'Publicando…'], 'sin-red': ['mal', 'Sin conexión'], conflicto: ['mal', 'Versión en conflicto'], error: ['mal', 'No se publicó'], '': ['pend', N.activa() ? 'Por publicar' : 'QR vivo apagado'] };
    const t = T[S.estado] || T[''];
    el.innerHTML = '<button type="button" class="chip-nube ' + t[0] + '" data-acc="' + (S.estado === 'conflicto' ? 'resolver' : 'compartir-vivo') + '" title="Estado del QR vivo">' + ico('nube', 'mini') + '<span>' + e(t[1]) + '</span></button>';
  };
  app.acc.resolver = function () { S.resolver(); };
  window.addEventListener('online', function () { if (S.vivo()) S.ciclo(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.vivo() && N.activa()) S.ciclo(); });

  // ====================== imágenes ======================
  async function fuentesListas() {
    try { if (document.fonts && document.fonts.load) { await Promise.all([document.fonts.load('700 16px "Bricolage Grotesque"'), document.fonts.load('500 12px Figtree'), document.fonts.load('700 12px Figtree')]); } } catch (err) { /* fuentes del sistema */ }
  }
  const aBlob = function (cv) { return new Promise(function (ok) { cv.toBlob(ok, 'image/png'); }); };
  /* Imagen del Gantt con título y pie. Devuelve {blob, w, h}. */
  E.png = async function (doc, plan, opc) {
    opc = opc || {};
    await fuentesListas();
    const t = opc.blanco ? CA.gantt.TEMA.blanco : CA.gantt.TEMA.crema;
    const filas = M.filas(doc), tam = 11, af = 24, W = 1100, mar = 28;
    const r = M.resumen(doc, plan);
    const altoG = CA.gantt.altoCab(tam) + filas.length * af;
    const cabeza = opc.sinTitulo ? 0 : 96, pie = opc.sinTitulo ? 0 : 34;
    const H = cabeza + altoG + pie + mar * 2;
    const esc = Math.min(2, 12000 / H, 2);
    const cv = document.createElement('canvas');
    cv.width = Math.round(W * esc); cv.height = Math.round(H * esc);
    const g = cv.getContext('2d');
    g.scale(esc, esc);
    g.fillStyle = t.papel; g.fillRect(0, 0, W, H);
    const p = CA.gantt.pintorLienzo(g);
    let y = mar;
    if (!opc.sinTitulo) {
      g.font = '700 26px "Bricolage Grotesque", Figtree, system-ui, sans-serif'; g.fillStyle = t.primario; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      let tit = doc.titulo;
      while (g.measureText(tit).width > W - mar * 2 && tit.length > 8) tit = tit.slice(0, -2);
      g.fillText(tit === doc.titulo ? tit : tit.trimEnd() + '…', mar, y + 24);
      p.texto((doc.org ? doc.org + '  ·  ' : '') + U.rango(plan.ini, plan.fin), mar, y + 48, { tam: 13, color: t.tenue });
      p.texto('Avance ' + r.avance + ' %  ·  esperado ' + r.esperado + ' %  ·  ' + r.terminadas + ' de ' + r.total + ' terminadas' + (r.atrasadas ? '  ·  ' + U.plural(r.atrasadas, 'atrasada', 'atrasadas') : ''), mar, y + 70, { tam: 13, negrita: true, color: r.atrasadas ? M.COLOR_ESTADO.atrasada : t.tinta });
      y += cabeza;
    }
    CA.gantt.pintar(p, doc, plan, { x: mar, y: y, w: W - mar * 2 }, filas, { tema: t, tam: tam, altoFila: af, maxNombre: 0.32 });
    if (!opc.sinTitulo) p.texto('CronoActiv  ·  Corte ' + U.fmt(plan.hoy) + '  ·  Huella ' + C.huella(doc), mar, y + altoG + 24, { tam: 11, color: t.tenue });
    return { blob: await aBlob(cv), w: cv.width, h: cv.height };
  };
  /* Imagen del QR con título y leyenda. */
  async function pngQR(m, titulo, leyenda, pie) {
    await fuentesListas();
    const q = Q.lienzo(m, 760), mar = 40, W = q.width + mar * 2, H = q.height + 190;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.fillStyle = '#FBF6E9'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#16587B'; g.font = '700 30px "Bricolage Grotesque", Figtree, system-ui, sans-serif'; g.textAlign = 'center';
    let t = titulo;
    while (g.measureText(t).width > W - mar * 2 && t.length > 8) t = t.slice(0, -2);
    g.fillText(t === titulo ? t : t.trimEnd() + '…', W / 2, 58);
    g.drawImage(q, mar, 84);
    g.fillStyle = '#1F3442'; g.font = '700 24px Figtree, system-ui, sans-serif'; g.fillText(leyenda, W / 2, 84 + q.height + 44);
    g.fillStyle = '#5A6F7C'; g.font = '500 17px Figtree, system-ui, sans-serif'; g.fillText(pie, W / 2, 84 + q.height + 76);
    return aBlob(cv);
  }

  // ====================== compartir ======================
  async function copiaLimpia(doc) { const c = U.copia(doc); c.nube = null; delete c.ejemplo; return c; }
  function botonesQR() {
    return '<div class="fila-btn"><button type="button" class="btn pri" data-q="png">' + ico('imagen') + '<span>Guardar imagen</span></button><button type="button" class="btn" data-q="cartel">' + ico('imprimir') + '<span>Cartel en PDF</span></button><button type="button" class="btn" data-q="copiar">' + ico('enlace') + '<span>Copiar enlace</span></button>' + (P.puedeCompartir() ? '<button type="button" class="btn" data-q="compartir">' + ico('compartir') + '<span>Enviar</span></button>' : '') + '</div>';
  }
  function notaBase() {
    return P.esPropia() ? '' : '<p class="nota">Los códigos y enlaces abren la app publicada en <b>' + e(CA.config.urlPublica.replace(/^https?:\/\//, '')) + '</b>.</p>';
  }
  function abrirCompartir(pestana) {
    const doc = app.doc, plan = app.plan, base = P.baseURL();
    /* Sin servidor configurado el QR vivo no se ofrece: la hoja queda con dos pestañas. */
    const hayVivo = N.configurada();
    let tab = pestana || (doc.nube ? 'vivo' : 'copia'), tipoVivo = 'consulta';
    if (tab === 'vivo' && !hayVivo) tab = 'copia';
    let actual = null; // { matriz, enlace, leyenda, sub, pieCartel }
    const h = UI.hoja({ titulo: 'Compartir', ancha: true, html: '' });
    const c = h.cuerpo;
    const tabs = function () {
      const lista = [['copia', 'QR sin internet'], ['vivo', 'QR vivo'], ['otros', 'Enlace o archivo']].filter(function (x) { return hayVivo || x[0] !== 'vivo'; });
      return '<div class="segmentos' + (lista.length === 3 ? ' tres' : '') + '" role="tablist">' + lista.map(function (x) { return '<label><input type="radio" name="tab" value="' + x[0] + '"' + (tab === x[0] ? ' checked' : '') + '><span>' + x[1] + '</span></label>'; }).join('') + '</div>';
    };
    const cajaQR = function (m, clase) { return '<div class="qr-caja ' + (clase || '') + '">' + Q.svg(m, { titulo: 'Código QR del cronograma' }) + '</div>'; };
    async function pinta() {
      actual = null;
      let s = tabs();
      if (!doc.acts.length) { c.innerHTML = s + '<p class="parrafo">Agrega al menos una actividad para poder compartir.</p>'; return; }
      if (tab === 'copia') {
        const q = await C.partesQR(doc, base), m = Q.matriz(q.prefijo, q.carga, 'L'), lec = Q.lectura(m);
        const enlace = await C.enlace(doc, base);
        if (lec === 'excesivo') {
          s += '<div class="franja alerta">' + ico('alerta') + '<p><b>Este cronograma es demasiado grande para un solo código.</b> ' + (hayVivo ? 'Usa el QR vivo, o envía el enlace o el archivo desde la tercera pestaña.' : 'Envía el enlace o el archivo desde la pestaña «Enlace o archivo».') + '</p></div>';
        } else {
          actual = { matriz: m, enlace: enlace, leyenda: 'Escanea para abrir el cronograma', sub: 'El código lleva el cronograma dentro. Se abre en el navegador del teléfono, sin instalar nada y sin registrarse.', pieCartel: 'Copia del ' + U.fmt(plan.hoy) + '  ·  Huella ' + C.huella(doc) };
          s += '<div class="qr-dos">' + cajaQR(m) + '<div class="qr-info"><p class="parrafo"><b>Copia fiel de hoy.</b> El código contiene las ' + U.plural(doc.acts.length, 'actividad', 'actividades') + ': funciona sin internet y sin servidor. Si después cambias algo, hay que generar otro.</p>' +
            '<p class="qr-datos"><span class="pildora ' + (lec === 'facil' ? 'terminada' : 'en-curso') + '">' + (lec === 'facil' ? 'Fácil de leer' : 'Denso: muéstralo grande') + '</span><span>Huella <b>' + C.huella(doc) + '</b></span><span>' + (q.prefijo.length + q.carga.length) + ' caracteres</span></p>' + botonesQR() + notaBase() + '</div></div>';
        }
      } else if (tab === 'vivo') {
        if (!N.activa()) s += '<div class="franja info">' + ico('nube') + '<p><b>El QR vivo no está disponible aquí.</b> ' + e(N.motivo()) + '</p></div>';
        else if (!doc.nube) {
          s += '<div class="vivo-intro"><h3>Un solo código que siempre muestra la versión vigente</h3><ul class="ventajas"><li>' + ico('refrescar') + '<span>Cambias el cronograma y quien escanee ve el cambio, sin reimprimir.</span></li><li>' + ico('check') + '<span>Con el enlace de avances, cada responsable marca su progreso desde el teléfono.</span></li><li>' + ico('ojo') + '<span>El contenido se cifra en este dispositivo. El servidor solo guarda texto ilegible; la clave viaja dentro del enlace.</span></li></ul>' +
            '<button type="button" class="btn pri grande" id="v-activar">' + ico('nube') + '<span>Activar QR vivo</span></button></div>';
        } else {
          const nb = doc.nube, en = N.enlaces(nb, base), enlace = tipoVivo === 'avance' ? en.avance : en.consulta, m = Q.matriz(enlace, null, 'M');
          const est = S.estado === 'ok' ? 'Versión ' + nb.version + ' publicada ' + U.hace(nb.t || Date.now()) : (S.estado === 'publicando' ? 'Publicando…' : (S.estado === 'sin-red' ? 'Sin conexión: se publicará al volver la red' : (S.estado === 'conflicto' ? 'Hay una versión más nueva en el servidor' : 'Cambios por publicar')));
          actual = { matriz: m, enlace: enlace, leyenda: tipoVivo === 'avance' ? 'Escanea para ver y marcar avances' : 'Escanea para ver la versión vigente', sub: 'El código abre el cronograma vigente en el navegador del teléfono. No hace falta instalar nada ni registrarse.', pieCartel: 'Cronograma en vivo' };
          s += '<div class="segmentos"><label><input type="radio" name="tv" value="consulta"' + (tipoVivo === 'consulta' ? ' checked' : '') + '><span>Solo consulta</span></label><label><input type="radio" name="tv" value="avance"' + (tipoVivo === 'avance' ? ' checked' : '') + (nb.sa ? ' disabled' : '') + '><span>Consulta y marcar avances</span></label></div>' +
            '<div class="qr-dos">' + cajaQR(m, tipoVivo) + '<div class="qr-info"><p class="parrafo">' + (tipoVivo === 'avance' ? '<b>Para responsables.</b> Quien tenga este código puede marcar avances y dejar notas. No puede cambiar fechas ni actividades.' : '<b>Para todos.</b> Quien escanee ve siempre la versión vigente, sin poder cambiar nada.') + '</p>' +
            '<p class="qr-datos"><span class="pildora ' + (S.estado === 'ok' ? 'terminada' : (S.estado === 'conflicto' || S.estado === 'sin-red' ? 'atrasada' : 'en-curso')) + '">' + e(est) + '</span></p>' + botonesQR() +
            '<label class="marca"><input type="checkbox" id="v-sa"' + (nb.sa ? '' : ' checked') + '><span>Permitir que se marquen avances con el segundo código</span></label>' + notaBase() +
            '<p class="nota">El contenido viaja cifrado; el servidor no puede leerlo.</p><button type="button" class="btn-txt peligro" id="v-dejar">Dejar de compartir en vivo</button></div></div>';
        }
      } else {
        s += '<div class="opciones">' +
          '<button type="button" class="opcion" data-o="enlace">' + ico('enlace') + '<span><b>Copiar enlace con el cronograma dentro</b><small>Para WhatsApp o correo. Abre una copia de hoy, igual que el primer QR.</small></span></button>' +
          '<button type="button" class="opcion" data-o="archivo">' + ico('archivo') + '<span><b>Archivo de CronoActiv</b><small>Para seguir editándolo en otro dispositivo. Se importa desde «Mis cronogramas».</small></span></button>' +
          '<button type="button" class="opcion" data-o="reporte">' + ico('mensaje') + '<span><b>Reporte de avance en texto</b><small>Resumen listo para pegar en un mensaje.</small></span></button>' +
          '<button type="button" class="opcion" data-o="exportar">' + ico('descargar') + '<span><b>PDF, Word, Excel, imagen o calendario</b><small>Abre las opciones de exportación.</small></span></button></div>';
      }
      c.innerHTML = s;
    }
    h.alPublicar = function () { if (tab === 'vivo') pinta(); };
    pinta();
    c.addEventListener('change', async function (ev) {
      const t = ev.target;
      if (t.name === 'tab') { tab = t.value; pinta(); }
      else if (t.name === 'tv') { tipoVivo = t.value; pinta(); }
      else if (t.id === 'v-sa') { doc.nube.sa = !t.checked; if (doc.nube.sa) tipoVivo = 'consulta'; S.cambio(); await S.publicar(); pinta(); }
    });
    c.addEventListener('click', async function (ev) {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.id === 'v-activar') {
        b.disabled = true; b.querySelector('span').textContent = 'Publicando…';
        doc.nube = N.crearClaves();
        S.detener();
        const ok = await S.publicar();
        if (!ok && S.estado !== 'sin-red') { doc.nube = null; S.detener(); }
        else { const est = S.estado; S.iniciar(); if (est === 'sin-red') S.estado = est; }
        await A.guardar(doc);
        app.pintar(); pinta();
        if (ok) UI.aviso('QR vivo activado');
        else if (S.estado === 'sin-red') UI.aviso('Sin conexión. Se publicará en cuanto vuelva la red.', { tipo: 'alerta' });
        return;
      }
      if (b.id === 'v-dejar') {
        const si = await UI.confirmar({ titulo: 'Dejar de compartir en vivo', texto: 'Los códigos y enlaces en vivo de este cronograma dejarán de funcionar. Los impresos con ese código ya no podrán verificarse.', si: 'Dejar de compartir', peligro: true });
        if (!si) return;
        try { await N.borrar(doc); S.detener(); await A.guardar(doc); app.pintar(); pinta(); UI.aviso('Se dejó de compartir en vivo'); } catch (err) { UI.aviso(err.red ? 'Sin conexión. Intenta de nuevo cuando vuelva la red.' : err.message, { tipo: 'alerta' }); }
        return;
      }
      const nombre = E.nombreArchivo(doc.titulo, 'x').replace(/\.x$/, '');
      if (b.dataset.q && actual) {
        const q = b.dataset.q;
        if (q === 'copiar') return P.copiar(actual.enlace);
        if (q === 'compartir') return P.compartir({ titulo: doc.titulo, texto: doc.titulo + ' · ' + actual.leyenda.replace('Escanea', 'Abre el enlace'), url: actual.enlace });
        if (q === 'png') return P.descargar(await pngQR(actual.matriz, doc.titulo, actual.leyenda, actual.pieCartel), nombre + '-qr.png');
        if (q === 'cartel') { const pdf = E.cartel(doc, plan, { matriz: actual.matriz, leyenda: actual.leyenda, sub: actual.sub, pie: actual.pieCartel, crema: A.pref('pdf', {}).crema !== false }); return P.descargar(pdf.output('blob'), nombre + '-cartel-qr.pdf'); }
      }
      if (b.dataset.o) {
        const o = b.dataset.o;
        if (o === 'enlace') return P.copiar(await C.enlace(doc, base));
        if (o === 'archivo') return P.compartir({ titulo: doc.titulo, archivo: { datos: A.archivoDe(await copiaLimpia(doc)), nombre: nombre + '.cronoactiv.json' } });
        if (o === 'reporte') return reporte();
        if (o === 'exportar') { h.cerrar(); return app.acc.exportar(); }
      }
    });
  }
  app.acc.compartir = function () { if (!app.soloLectura()) abrirCompartir(); };
  app.acc['compartir-vivo'] = function () { if (!app.soloLectura()) abrirCompartir('vivo'); };

  function reporte() {
    const txt = M.reporte(app.doc, app.plan);
    const h = UI.hoja({ titulo: 'Reporte de avance', html: '<textarea class="campo mono" rows="12" readonly aria-label="Reporte de avance">' + e(txt) + '</textarea>',
      pie: (P.puedeCompartir() ? '<button type="button" class="btn" data-r="enviar">' + ico('compartir') + '<span>Enviar</span></button>' : '') + '<span class="estira"></span><button type="button" class="btn pri" data-r="copiar">' + ico('copiar') + '<span>Copiar</span></button>' });
    h.pie.addEventListener('click', function (ev) { const b = ev.target.closest('[data-r]'); if (!b) return; if (b.dataset.r === 'copiar') P.copiar(txt); else P.compartir({ titulo: app.doc.titulo, texto: txt }); });
  }

  // ====================== exportar ======================
  /* QR que va dentro del PDF: el vivo si existe; si no, el autocontenido cuando cabe. */
  async function qrParaPDF() {
    const doc = app.doc, base = P.baseURL();
    if (app.modo === 'visor' && app.visor && app.visor.vivo) {
      const v = app.visor;
      return { qr: { matriz: Q.matriz(base + '#v=' + v.id + '.' + v.k + '.' + v.version, null, 'M'), leyenda: 'Escanea para ver la versión vigente', detalle: 'Este impreso corresponde a la versión ' + v.version + '. Al escanear se indica si sigue vigente.' }, version: v.version };
    }
    if (doc.nube && N.activa() && doc.nube.version > 0) {
      if (doc.nube.pendiente) await S.publicar();
      const v = doc.nube.version;
      return { qr: { matriz: Q.matriz(N.enlaces(doc.nube, base).impreso(v), null, 'M'), leyenda: 'Escanea para ver la versión vigente', detalle: 'Este impreso corresponde a la versión ' + v + '. Al escanear se indica si sigue vigente.' }, version: v };
    }
    const q = await C.partesQR(doc, base), m = Q.matriz(q.prefijo, q.carga, 'L');
    if (!m || Q.lectura(m) === 'excesivo' || E.ladoQR(m) > 215) return { qr: null, omitido: true };
    return { qr: { matriz: m, leyenda: 'Escanea para abrir este cronograma', detalle: 'El código contiene el cronograma completo de esta fecha. Se abre en el navegador del teléfono, sin instalar nada y sin registrarse.' } };
  }
  function hojaPDF() {
    const pref = Object.assign({ papel: 'carta', horizontal: true, tabla: true, gantt: true, firmas: true, qr: true, crema: true }, A.pref('pdf', {}));
    const seg = function (nombre, ops, val) { return '<div class="segmentos">' + ops.map(function (o) { return '<label><input type="radio" name="' + nombre + '" value="' + o[0] + '"' + (String(val) === String(o[0]) ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('') + '</div>'; };
    const chk = function (id, txt, val) { return '<label class="marca"><input type="checkbox" id="' + id + '"' + (val ? ' checked' : '') + '><span>' + txt + '</span></label>'; };
    const h = UI.hoja({ titulo: 'Exportar a PDF', html: '<form class="form" novalidate><fieldset class="campo-g"><legend>Tamaño de hoja</legend>' + seg('p-papel', [['carta', 'Carta'], ['oficio', 'Oficio (21.6 × 34 cm)']], pref.papel) + '</fieldset>' +
      '<fieldset class="campo-g"><legend>Orientación</legend>' + seg('p-hor', [['1', 'Horizontal'], ['0', 'Vertical']], pref.horizontal ? 1 : 0) + '</fieldset>' +
      '<fieldset class="campo-g"><legend>Qué incluye</legend>' + chk('p-tabla', 'Tabla de actividades', pref.tabla) + chk('p-gantt', 'Diagrama de Gantt', pref.gantt) + chk('p-firmas', 'Firmas' + (app.doc.membrete.firmas.length ? '' : ' (aún no hay; se agregan en «Membrete y firmas»)'), pref.firmas) + chk('p-qr', 'Código QR para abrirlo o verificarlo', pref.qr) + '</fieldset>' +
      '<fieldset class="campo-g"><legend>Fondo</legend>' + seg('p-crema', [['1', 'Crema (descansa la vista)'], ['0', 'Blanco (para imprimir)']], pref.crema ? 1 : 0) + '</fieldset></form>',
      pie: (P.puedeCompartir() ? '<button type="button" class="btn" data-p="enviar">' + ico('compartir') + '<span>Enviar</span></button>' : '') + '<span class="estira"></span><button type="button" class="btn pri" data-p="bajar">' + ico('descargar') + '<span>Descargar PDF</span></button>' });
    h.pie.addEventListener('click', async function (ev) {
      const b = ev.target.closest('[data-p]');
      if (!b) return;
      const c = h.cuerpo, v = function (n) { return c.querySelector('[name="' + n + '"]:checked').value; };
      const o = { papel: v('p-papel'), horizontal: v('p-hor') === '1', tabla: $('#p-tabla', c).checked, gantt: $('#p-gantt', c).checked, firmas: $('#p-firmas', c).checked, qr: $('#p-qr', c).checked, crema: v('p-crema') === '1' };
      if (!o.tabla && !o.gantt) return UI.aviso('Elige al menos la tabla o el Gantt.', { tipo: 'alerta' });
      A.prefPon('pdf', o);
      b.disabled = true;
      try {
        const opc = Object.assign({}, o);
        opc.qr = null;
        if (o.qr) { const q = await qrParaPDF(); opc.qr = q.qr; opc.version = q.version; if (q.omitido) UI.aviso('El cronograma es demasiado grande para un QR impreso; el PDF lleva solo la huella.', { ms: 6000 }); }
        const pdf = E.pdf(app.doc, app.plan, opc);
        const nombre = E.nombreArchivo(app.doc.titulo, 'pdf'), blob = pdf.output('blob');
        if (b.dataset.p === 'enviar') await P.compartir({ titulo: app.doc.titulo, archivo: { datos: blob, nombre: nombre } }); else await P.descargar(blob, nombre);
        h.cerrar();
      } catch (err) { UI.aviso('No se pudo generar el PDF: ' + err.message, { tipo: 'alerta', ms: 7000 }); b.disabled = false; }
    });
  }
  function hojaICS() {
    const rs = M.responsables(app.doc);
    const h = UI.hoja({ titulo: 'Exportar al calendario', clase: 'chica', html: '<p class="parrafo">Genera un archivo que se abre con Google Calendar, el calendario del iPhone u Outlook. Cada actividad queda como evento de día completo.</p>' +
      (rs.length ? '<label class="campo-g"><span>Actividades de</span><select class="campo" id="i-resp"><option value="">Todos los responsables</option>' + rs.map(function (r) { return '<option>' + e(r) + '</option>'; }).join('') + '</select></label>' : '') +
      '<label class="marca"><input type="checkbox" id="i-pend" checked><span>Solo las que no están terminadas</span></label><label class="marca"><input type="checkbox" id="i-rec"><span>Recordatorio a las 9:00 del día de inicio</span></label>',
      pie: '<span class="estira"></span><button type="button" class="btn pri" id="i-ok">' + ico('descargar') + '<span>Descargar .ics</span></button>' });
    $('#i-ok', h.pie).addEventListener('click', async function () {
      const c = h.cuerpo, resp = $('#i-resp', c) ? $('#i-resp', c).value : '';
      const txt = E.ics(app.doc, app.plan, { resp: resp, soloPendientes: $('#i-pend', c).checked, recordatorio: $('#i-rec', c).checked });
      if (txt.indexOf('BEGIN:VEVENT') < 0) return UI.aviso('No hay actividades que cumplan esas condiciones.', { tipo: 'alerta' });
      await P.descargar(txt, E.nombreArchivo(app.doc.titulo + (resp ? ' ' + resp : ''), 'ics'));
      h.cerrar();
    });
  }
  app.acc.exportar = function () {
    if (!app.doc.acts.length) return UI.aviso('Agrega al menos una actividad para exportar.');
    const op = function (k, icono, titulo, sub) { return '<button type="button" class="opcion" data-e="' + k + '">' + ico(icono) + '<span><b>' + titulo + '</b><small>' + sub + '</small></span></button>'; };
    const h = UI.hoja({ titulo: 'Exportar', html: '<div class="opciones">' +
      op('pdf', 'pdf', 'PDF', 'Carta u oficio, con membrete, tabla, Gantt, firmas y código QR') +
      op('docx', 'word', 'Word', 'Documento editable con la tabla, el Gantt y las firmas') +
      op('xlsx', 'excel', 'Excel', 'Tabla con fechas reales y una hoja con el Gantt por día') +
      op('png', 'imagen', 'Imagen', 'El Gantt en una imagen, para enviar por mensaje') +
      op('ics', 'calendario', 'Calendario', 'Archivo para Google Calendar, iPhone u Outlook') +
      op('reporte', 'mensaje', 'Reporte de avance', 'Texto listo para pegar en un mensaje') +
      op('csv', 'lista', 'CSV', 'Datos simples para otros sistemas') + '</div>' });
    h.cuerpo.addEventListener('click', async function (ev) {
      const b = ev.target.closest('[data-e]');
      if (!b) return;
      const k = b.dataset.e, doc = app.doc, plan = app.plan;
      try {
        if (k === 'pdf') { h.cerrar(); return hojaPDF(); }
        if (k === 'ics') { h.cerrar(); return hojaICS(); }
        if (k === 'reporte') { h.cerrar(); return reporte(); }
        if (k === 'xlsx') await P.descargar(E.xlsx(doc, plan), E.nombreArchivo(doc.titulo, 'xlsx'));
        else if (k === 'csv') await P.descargar(E.csv(doc, plan), E.nombreArchivo(doc.titulo, 'csv'));
        else if (k === 'png') { const im = await E.png(doc, plan, {}); if (P.puedeCompartir()) await P.compartir({ titulo: doc.titulo, archivo: { datos: im.blob, nombre: E.nombreArchivo(doc.titulo, 'png') } }); else await P.descargar(im.blob, E.nombreArchivo(doc.titulo, 'png')); }
        else if (k === 'docx') {
          const pref = A.pref('pdf', {});
          const im = await E.png(doc, plan, { blanco: true, sinTitulo: true });
          const bytes = new Uint8Array(await im.blob.arrayBuffer());
          await P.descargar(E.docx(doc, plan, { papel: pref.papel || 'carta', horizontal: true, gantt: { bytes: bytes, w: im.w, h: im.h } }), E.nombreArchivo(doc.titulo, 'docx'));
        }
        h.cerrar();
      } catch (err) { UI.aviso('No se pudo exportar: ' + err.message, { tipo: 'alerta', ms: 7000 }); }
    });
  };
})();
