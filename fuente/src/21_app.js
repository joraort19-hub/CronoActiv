/* CronoActiv · 21_app.js · estado de la app, cambios con deshacer, armazón de pantalla y eventos */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, M = CA.modelo, A = CA.almacen, UI = CA.ui, e = U.esc, ico = UI.ico;
  const app = (CA.app = { modo: 'carga', doc: null, plan: null, res: null, vista: 'hoy', undo: [], redo: [], gz: null, mes: null, filtroResp: '', visor: null, acc: {}, lista: [] });
  const raiz = function () { return document.getElementById('app'); };

  app.recalcular = function () { app.plan = M.calcular(app.doc); app.res = M.resumen(app.doc, app.plan); };
  const guardar = U.espera(function () { if (app.modo === 'editor' && app.doc) A.guardar(app.doc); }, 350);
  app.guardarYa = function () { guardar.cancelar(); return (app.modo === 'editor' && app.doc) ? A.guardar(app.doc) : Promise.resolve(); };
  app.marcar = function () { app.undo.push(JSON.stringify(app.doc)); if (app.undo.length > 60) app.undo.shift(); app.redo.length = 0; };
  /* Después de modificar app.doc: recalcula, repinta, guarda y avisa a la sincronización. */
  app.tocar = function (opc) {
    opc = opc || {};
    app.doc.modificado = Date.now();
    if (!opc.sinRev) app.doc.rev = (app.doc.rev || 1) + 1;
    app.recalcular();
    app.pintar();
    guardar();
    if (CA.sync && !opc.sinNube) CA.sync.cambio();
  };
  app.cambiar = function (fn, opc) { if (!(opc && opc.sinUndo)) app.marcar(); fn(app.doc); app.tocar(opc); };
  function restaurar(json) {
    const nube = app.doc.nube;
    app.doc = M.normalizar(JSON.parse(json));
    app.doc.nube = nube;
    app.tocar();
  }
  app.deshacer = function () { if (!app.undo.length || app.modo !== 'editor') return; app.redo.push(JSON.stringify(app.doc)); restaurar(app.undo.pop()); UI.aviso('Cambio deshecho'); };
  app.rehacer = function () { if (!app.redo.length || app.modo !== 'editor') return; app.undo.push(JSON.stringify(app.doc)); restaurar(app.redo.pop()); UI.aviso('Cambio rehecho'); };
  app.soloLectura = function () { return app.modo !== 'editor'; };

  // ---------- navegación ----------
  app.irGaleria = async function () {
    await app.guardarYa();
    if (CA.sync) CA.sync.detener();
    UI.cerrarHojas();
    app.modo = 'galeria'; app.doc = null; app.visor = null;
    A.prefPon('ultimo', null);
    if (location.hash && CA.codec.leerFragmento(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch (err) { /* sin historial */ } }
    app.lista = await A.lista();
    app.pintar();
    window.scrollTo(0, 0);
  };
  app.abrir = async function (id, vista) {
    const d = await A.leer(id);
    if (!d) { UI.aviso('Ese cronograma ya no está en este dispositivo.', { tipo: 'alerta' }); return app.irGaleria(); }
    app.abrirDoc(d, vista);
  };
  app.abrirDoc = function (d, vista) {
    UI.cerrarHojas();
    app.modo = 'editor'; app.doc = d; app.visor = null; app.undo = []; app.redo = []; app.gz = null; app.mes = null; app.filtroResp = '';
    app.vista = vista || (d.acts.length ? A.pref('vista', 'hoy') : 'lista');
    A.prefPon('ultimo', d.id);
    app.recalcular();
    app.pintar();
    window.scrollTo(0, 0);
    if (CA.sync) CA.sync.iniciar();
  };
  app.crear = async function (doc) { await A.guardar(doc); app.abrirDoc(doc, doc.acts.length ? 'gantt' : 'lista'); };

  // ---------- armazón ----------
  const VISTAS = [['hoy', 'Hoy', 'hoy'], ['lista', 'Lista', 'lista'], ['gantt', 'Gantt', 'gantt'], ['calendario', 'Calendario', 'calendario']];
  function cabecera() {
    const d = app.doc, lect = app.soloLectura();
    return '<header class="cab">' +
      '<button type="button" class="btn-ico" data-acc="inicio" aria-label="Mis cronogramas" title="Mis cronogramas">' + ico('inicio') + '</button>' +
      '<button type="button" class="cab-titulo" data-acc="' + (lect ? 'nada' : 'datos') + '"' + (lect ? ' disabled' : ' title="Editar los datos del cronograma"') + '><span class="cab-nombre">' + e(d.titulo) + '</span>' +
      '<span class="cab-sub">' + e((d.org ? d.org + ' · ' : '') + (d.acts.length ? U.rango(app.plan.ini, app.plan.fin) : 'Sin actividades todavía')) + '</span></button>' +
      '<div class="cab-acc">' + (lect ? '' :
        '<span id="estado-nube"></span>' +
        '<button type="button" class="btn-ico solo-ancho" data-acc="deshacer" aria-label="Deshacer" title="Deshacer (Ctrl+Z)"' + (app.undo.length ? '' : ' disabled') + '>' + ico('deshacer') + '</button>' +
        '<button type="button" class="btn-ico solo-ancho" data-acc="rehacer" aria-label="Rehacer" title="Rehacer (Ctrl+Y)"' + (app.redo.length ? '' : ' disabled') + '>' + ico('rehacer') + '</button>') +
      '<button type="button" class="btn solo-ancho" data-acc="exportar">' + ico('descargar') + '<span>Exportar</span></button>' +
      (lect ? '<button type="button" class="btn pri solo-ancho" data-acc="guardar-copia">' + ico('archivo') + '<span>Guardar copia</span></button>' :
        '<button type="button" class="btn pri solo-ancho" data-acc="compartir">' + ico('qr') + '<span>Compartir</span></button>' +
        '<button type="button" class="btn-ico" data-acc="menu" aria-label="Más opciones" title="Más opciones">' + ico('puntos') + '</button>') +
      '</div></header>';
  }
  function resumen() {
    const r = app.res, p = app.plan, d = app.doc;
    if (!d.acts.length) return '';
    const dif = r.avance - r.esperado;
    const frase = r.terminadas === r.total ? 'Todo terminado' : (r.atrasadas ? U.plural(r.atrasadas, 'actividad atrasada', 'actividades atrasadas') : (dif < -15 ? 'Va ' + (-dif) + ' puntos por debajo de lo esperado' : (dif > 5 ? 'Va ' + dif + ' puntos adelantado' : 'Va conforme al plan')));
    const quedan = p.fin < p.hoy ? 'Terminó el ' + U.fmt(p.fin) : (p.ini > p.hoy ? 'Empieza el ' + U.fmt(p.ini, 'dia') : 'Quedan ' + U.plural(r.diasRestantes, d.cal.modo === 'naturales' ? 'día' : 'día hábil', d.cal.modo === 'naturales' ? 'días' : 'días hábiles'));
    return '<section class="resumen" aria-label="Resumen de avance">' + UI.anillo(r.avance, r.esperado) +
      '<div class="res-txt"><p class="res-frase ' + r.semaforo + '">' + e(frase) + '</p><p class="res-sub">' + r.avance + ' % de avance · esperado a hoy ' + r.esperado + ' % · ' + e(quedan) + '</p></div>' +
      '<div class="res-chips"><span class="chip terminada"><b>' + r.terminadas + '</b> ' + (r.terminadas === 1 ? 'terminada' : 'terminadas') + '</span><span class="chip en-curso"><b>' + r.enCurso + '</b> en curso</span><span class="chip atrasada"><b>' + r.atrasadas + '</b> ' + (r.atrasadas === 1 ? 'atrasada' : 'atrasadas') + '</span><span class="chip pendiente"><b>' + r.pendientes + '</b> ' + (r.pendientes === 1 ? 'pendiente' : 'pendientes') + '</span></div></section>';
  }
  function pestanas() {
    const lect = app.soloLectura();
    return '<div class="franja-vistas"><nav class="pestanas" role="tablist" aria-label="Vistas">' + VISTAS.map(function (v) {
      return '<button type="button" role="tab" aria-selected="' + (app.vista === v[0]) + '" class="pestana' + (app.vista === v[0] ? ' activa' : '') + '" data-acc="vista" data-v="' + v[0] + '">' + ico(v[2]) + '<span>' + v[1] + '</span></button>';
    }).join('') + '</nav>' + (lect ? '' : '<div class="herr solo-ancho"><button type="button" class="btn" data-acc="captura">' + ico('rayo') + '<span>Captura rápida</span></button><button type="button" class="btn pri" data-acc="nueva-act">' + ico('mas') + '<span>Actividad</span></button></div>') + '</div>';
  }
  function barraBase() {
    if (app.soloLectura()) return '<nav class="base" aria-label="Acciones"><button type="button" data-acc="exportar">' + ico('descargar') + '<span>Exportar</span></button><button type="button" data-acc="guardar-copia">' + ico('archivo') + '<span>Guardar copia</span></button>' + (app.visor && app.visor.vivo ? '<button type="button" data-acc="visor-refrescar">' + ico('refrescar') + '<span>Actualizar</span></button>' : '') + '</nav>';
    return '<nav class="base" aria-label="Acciones"><button type="button" data-acc="captura">' + ico('rayo') + '<span>Captura</span></button><button type="button" data-acc="exportar">' + ico('descargar') + '<span>Exportar</span></button><button type="button" class="base-mas" data-acc="nueva-act" aria-label="Nueva actividad">' + ico('mas') + '</button><button type="button" data-acc="compartir">' + ico('qr') + '<span>Compartir</span></button><button type="button" data-acc="deshacer"' + (app.undo.length ? '' : ' disabled') + '>' + ico('deshacer') + '<span>Deshacer</span></button></nav>';
  }
  function franja() {
    if (app.modo === 'visor') return CA.visor.franja();
    if (app.doc && app.doc.ejemplo) return '<div class="franja info">' + ico('ojo') + '<p><b>Este cronograma es un ejemplo.</b> Cámbialo a tu gusto o crea el tuyo.</p><button type="button" class="btn-txt" data-acc="quitar-ejemplo">Entendido</button></div>';
    return '';
  }

  app.pintar = function () {
    const r = raiz();
    if (!r) return;
    if (app.modo === 'galeria') { r.innerHTML = CA.galeria.html(); document.title = 'CronoActiv'; return; }
    if (app.modo === 'carga') return;
    const previo = r.querySelector('.g-der');
    const sx = previo ? previo.scrollLeft : null, mismaVista = r.dataset.vista === app.vista;
    r.dataset.vista = app.vista;
    r.innerHTML = '<div class="app' + (app.soloLectura() ? ' lectura' : '') + '">' + cabecera() + franja() + resumen() + pestanas() + '<main id="vista" class="vista v-' + app.vista + '">' + CA.vistas[app.vista]() + '</main>' + barraBase() + '</div>';
    document.title = app.doc.titulo + ' · CronoActiv';
    const der = r.querySelector('.g-der');
    if (der) { if (mismaVista && sx != null) der.scrollLeft = sx; else CA.vistas.centrarHoy(der); }
    if (CA.sync) CA.sync.pintarEstado();
  };

  // ---------- eventos ----------
  document.addEventListener('click', function (ev) {
    const b = ev.target.closest('[data-acc]');
    if (!b || b.disabled) return;
    const fn = app.acc[b.dataset.acc];
    if (fn) { ev.preventDefault(); fn(b, ev); }
  });
  document.addEventListener('change', function (ev) {
    const b = ev.target.closest('[data-cambio]');
    if (!b) return;
    const fn = app.acc[b.dataset.cambio];
    if (fn) fn(b, ev);
  });
  document.addEventListener('keydown', function (ev) {
    if (app.modo !== 'editor' || UI.hojaArriba()) return;
    const t = ev.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z') { ev.preventDefault(); app.deshacer(); }
    else if ((ev.ctrlKey || ev.metaKey) && (ev.key.toLowerCase() === 'y' || (ev.shiftKey && ev.key.toLowerCase() === 'z'))) { ev.preventDefault(); app.rehacer(); }
    else if (!ev.ctrlKey && !ev.metaKey && !ev.altKey && ev.key.toLowerCase() === 'n') { ev.preventDefault(); app.acc['nueva-act'](); }
  });
  window.addEventListener('pagehide', function () { guardar.ya(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) guardar.ya(); });

  Object.assign(app.acc, {
    nada: function () {},
    inicio: function () { app.irGaleria(); },
    vista: function (b) { app.vista = b.dataset.v; if (app.modo === 'editor') A.prefPon('vista', app.vista); app.pintar(); },
    deshacer: function () { app.deshacer(); },
    rehacer: function () { app.rehacer(); },
    'quitar-ejemplo': function () { app.cambiar(function (d) { delete d.ejemplo; }, { sinUndo: true, sinRev: true }); },
    'filtro-resp': function (b) { app.filtroResp = b.value; app.pintar(); }
  });
})();
