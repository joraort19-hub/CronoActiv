/* CronoActiv · 23_editor.js · editor de actividad, captura rápida y ajustes del cronograma */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, M = CA.modelo, UI = CA.ui, e = U.esc, ico = UI.ico, app = CA.app, $ = UI.$;
  const repintar = U.espera(function () { app.tocar(); }, 160);
  /* Abre una hoja de edición en vivo: toma una foto para deshacer y la descarta si nada cambió. */
  function hojaViva(opc) {
    const antes = opc.antes || JSON.stringify(app.doc);
    app.undo.push(antes); if (app.undo.length > 60) app.undo.shift(); app.redo.length = 0;
    const alCerrar = opc.alCerrar;
    opc.alCerrar = function () {
      repintar.ya();
      if (alCerrar) alCerrar();
      const sinCambio = (function () { const a = JSON.parse(antes), b = JSON.parse(JSON.stringify(app.doc)); a.modificado = b.modificado = a.rev = b.rev = 0; a.nube = b.nube = null; return JSON.stringify(a) === JSON.stringify(b); })();
      if (sinCambio && app.undo[app.undo.length - 1] === antes) app.undo.pop();
      app.pintar();
    };
    return UI.hoja(opc);
  }
  const unidad = function () { return app.doc.cal.modo === 'naturales' ? 'días naturales' : 'días hábiles'; };

  // ---------- actividad ----------
  function editarAct(id, esNueva, antes) {
    const d = app.doc, a = M.act(d, id);
    if (!a) return;
    const otros = function () { return d.acts.filter(function (x) { return x.id !== a.id; }); };
    const num = function (x) { return d.acts.indexOf(x) + 1; };
    const html =
      '<form class="form" novalidate autocomplete="off">' +
      '<label class="campo-g"><span>Nombre</span><input class="campo" id="a-nombre" maxlength="140" value="' + e(a.nombre) + '" placeholder="¿Qué se va a hacer?"' + (esNueva ? ' autofocus' : '') + '></label>' +
      '<div class="dos"><label class="campo-g"><span>Responsable</span><input class="campo" id="a-resp" maxlength="80" list="dl-resp" value="' + e(a.resp) + '" placeholder="Persona o área"><datalist id="dl-resp">' + M.responsables(d).map(function (r) { return '<option value="' + e(r) + '">'; }).join('') + '</datalist></label>' +
      '<label class="campo-g"><span>Fase</span><select class="campo" id="a-fase"></select></label></div>' +
      '<fieldset class="campo-g"><legend>Duración</legend><div class="paso"><button type="button" class="btn-ico" data-paso="-1" aria-label="Un día menos">' + ico('menos') + '</button><input class="campo" id="a-dur" type="number" min="0" max="1500" inputmode="numeric" value="' + a.dur + '" aria-label="Duración en días"><button type="button" class="btn-ico" data-paso="1" aria-label="Un día más">' + ico('mas') + '</button><span class="unidad">' + unidad() + '</span></div>' +
      '<label class="marca"><input type="checkbox" id="a-hito"' + (a.dur > 0 ? '' : ' checked') + '><span>Es un hito: un momento clave, sin duración</span></label></fieldset>' +
      '<fieldset class="campo-g"><legend>¿Cuándo empieza?</legend><div class="segmentos"><label><input type="radio" name="a-modo" value="fecha"' + (a.modo === 'fecha' ? ' checked' : '') + '><span>En una fecha</span></label><label><input type="radio" name="a-modo" value="tras"' + (a.modo === 'tras' ? ' checked' : '') + (otros().length ? '' : ' disabled') + '><span>Al terminar otra</span></label></div>' +
      '<div id="a-caja-fecha"><input class="campo" id="a-fecha" type="date" value="' + e(a.fecha || d.inicio) + '" aria-label="Fecha de inicio"></div>' +
      '<div id="a-caja-tras"><div id="a-preds" class="chips-pred"></div><select class="campo" id="a-pred" aria-label="Agregar actividad previa"></select><label class="en-linea"><span>Días de espera después</span><input class="campo corto" id="a-desfase" type="number" min="-60" max="400" value="' + (a.desfase || 0) + '"></label></div>' +
      '<p class="calc" id="a-calc"></p></fieldset>' +
      '<fieldset class="campo-g"><legend>Avance</legend><div class="avance-ctl"><input type="range" id="a-av" min="0" max="100" step="5" value="' + a.avance + '" aria-label="Porcentaje de avance"><output id="a-av-o" for="a-av">' + a.avance + ' %</output></div>' +
      '<div class="rapidos">' + [0, 25, 50, 75, 100].map(function (v) { return '<button type="button" class="btn" data-av="' + v + '">' + (v === 100 ? 'Terminada' : v + ' %') + '</button>'; }).join('') + '</div></fieldset>' +
      '<label class="campo-g"><span>Notas</span><textarea class="campo" id="a-notas" rows="2" maxlength="500" placeholder="Detalles, pendientes, materiales…">' + e(a.notas) + '</textarea></label></form>';
    const pie = '<button type="button" class="btn-ico peligro" data-x="quitar" aria-label="Eliminar actividad" title="Eliminar">' + ico('papelera') + '</button><button type="button" class="btn-ico" data-x="duplicar" aria-label="Duplicar actividad" title="Duplicar">' + ico('copiar') + '</button><button type="button" class="btn-ico" data-x="subir" aria-label="Subir en la lista" title="Subir en la lista">' + ico('arriba') + '</button><button type="button" class="btn-ico" data-x="bajar" aria-label="Bajar en la lista" title="Bajar en la lista">' + ico('abajo') + '</button><span class="estira"></span><button type="button" class="btn pri" data-cerrar>Listo</button>';
    let quitada = false;
    const h = hojaViva({ titulo: esNueva ? 'Nueva actividad' : 'Actividad ' + num(a), html: html, pie: pie, antes: antes, alCerrar: function () {
      if (quitada) return;
      if (!a.nombre.trim()) { if (esNueva) M.quitarAct(d, a.id, app.plan); else a.nombre = 'Actividad sin nombre'; app.tocar(); }
    } });
    const c = h.cuerpo;
    const pintaFases = function () {
      $('#a-fase', c).innerHTML = '<option value="">Sin fase</option>' + d.fases.map(function (f) { return '<option value="' + f.id + '"' + (a.fase === f.id ? ' selected' : '') + '>' + e(f.nombre) + '</option>'; }).join('') + '<option value="+">Nueva fase…</option>';
    };
    const pintaPreds = function () {
      $('#a-preds', c).innerHTML = a.pred.map(function (pid) { const x = M.act(d, pid); return x ? '<span class="chip-pred">' + num(x) + '. ' + e(x.nombre) + '<button type="button" data-quita="' + pid + '" aria-label="Quitar ' + e(x.nombre) + '">' + ico('cerrar', 'mini') + '</button></span>' : ''; }).join('') || '<span class="nota">Elige la actividad que debe terminar antes.</span>';
      $('#a-pred', c).innerHTML = '<option value="">' + (a.pred.length ? 'Agregar otra actividad previa…' : 'Elegir actividad previa…') + '</option>' + otros().filter(function (x) { return a.pred.indexOf(x.id) < 0; }).map(function (x) { return '<option value="' + x.id + '">' + num(x) + '. ' + e(x.nombre) + '</option>'; }).join('');
    };
    const refresca = function () {
      const modo = a.modo;
      $('#a-caja-fecha', c).hidden = modo !== 'fecha';
      $('#a-caja-tras', c).hidden = modo !== 'tras';
      const hito = !(a.dur > 0);
      $('#a-dur', c).disabled = hito;
      UI.$$('[data-paso]', c).forEach(function (b) { b.disabled = hito; });
      const p = app.plan.por[a.id];
      if (p) $('#a-calc', c).innerHTML = (p.hito ? 'Hito el <b>' + U.fmt(p.ini, 'largo') + '</b>' : 'Del <b>' + U.fmt(p.ini, 'dia') + '</b> al <b>' + U.fmt(p.fin, 'dia') + ' ' + U.partes(p.fin).a + '</b>') + ' ' + UI.pildora(p.estado) +
        (a.modo === 'fecha' && a.fecha && U.aDia(a.fecha) !== p.ini ? '<br><span class="nota">El ' + U.fmt(a.fecha, 'corto') + ' es inhábil; se recorre al siguiente día hábil.</span>' : '');
      $('#a-av-o', c).textContent = a.avance + ' %';
    };
    const aplica = function () { app.doc.modificado = Date.now(); app.recalcular(); refresca(); repintar(); };
    pintaFases(); pintaPreds(); refresca();
    c.addEventListener('input', function (ev) {
      const t = ev.target;
      if (t.id === 'a-nombre') a.nombre = U.recorta(t.value, 140);
      else if (t.id === 'a-resp') a.resp = U.recorta(t.value, 80);
      else if (t.id === 'a-notas') a.notas = U.recorta(t.value, 500);
      else if (t.id === 'a-dur') { const v = Math.round(+t.value); if (isFinite(v) && v >= 1) a.dur = U.clamp(v, 1, 1500); }
      else if (t.id === 'a-fecha') { if (U.esFecha(t.value)) a.fecha = t.value; }
      else if (t.id === 'a-desfase') { const v = Math.round(+t.value); if (isFinite(v)) a.desfase = U.clamp(v, -60, 400); }
      else if (t.id === 'a-av') a.avance = U.clamp(Math.round(+t.value), 0, 100);
      else return;
      aplica();
    });
    c.addEventListener('change', function (ev) {
      const t = ev.target;
      if (t.id === 'a-fase') {
        if (t.value === '+') { const f = M.nuevaFase(d); a.fase = f.id; pintaFases(); aplica(); editarFases(); return; }
        a.fase = t.value || null;
      } else if (t.id === 'a-hito') { a.dur = t.checked ? 0 : 1; $('#a-dur', c).value = a.dur; }
      else if (t.name === 'a-modo') {
        if (t.value === 'tras') {
          const previa = d.acts[d.acts.indexOf(a) - 1] || otros()[0];
          if (!a.pred.length && previa && !M.haceCiclo(d, a.id, previa.id)) a.pred = [previa.id];
          if (!a.pred.length) { UI.aviso('No hay otra actividad de la que pueda depender.'); t.checked = false; c.querySelector('[name="a-modo"][value="fecha"]').checked = true; return; }
          a.modo = 'tras';
        } else { a.fecha = U.deDia(app.plan.por[a.id].ini); $('#a-fecha', c).value = a.fecha; a.modo = 'fecha'; }
        pintaPreds();
      } else if (t.id === 'a-pred') {
        if (!t.value) return;
        if (M.haceCiclo(d, a.id, t.value)) { UI.aviso('Esa actividad ya depende de esta; no pueden esperarse la una a la otra.', { tipo: 'alerta' }); t.value = ''; return; }
        if (a.pred.length < 8) a.pred.push(t.value);
        pintaPreds();
      } else return;
      aplica();
    });
    c.addEventListener('click', function (ev) {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.paso) { a.dur = U.clamp((a.dur || 1) + (+b.dataset.paso), 1, 1500); $('#a-dur', c).value = a.dur; aplica(); }
      else if (b.dataset.av != null) { a.avance = +b.dataset.av; $('#a-av', c).value = a.avance; aplica(); }
      else if (b.dataset.quita) { a.pred = a.pred.filter(function (x) { return x !== b.dataset.quita; }); if (!a.pred.length) { a.fecha = U.deDia(app.plan.por[a.id].ini); a.modo = 'fecha'; c.querySelector('[name="a-modo"][value="fecha"]').checked = true; $('#a-fecha', c).value = a.fecha; } pintaPreds(); aplica(); }
    });
    c.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); h.cerrar(); });
    h.pie.addEventListener('click', function (ev) {
      const b = ev.target.closest('[data-x]');
      if (!b) return;
      const x = b.dataset.x;
      if (x === 'quitar') { quitada = true; M.quitarAct(d, a.id, app.plan); app.tocar(); h.cerrar(); UI.aviso('Actividad eliminada', { accion: { texto: 'Deshacer', fn: app.deshacer } }); }
      else if (x === 'duplicar') { const n = M.duplicarAct(d, a.id); app.tocar(); h.cerrar(); editarAct(n.id); }
      else if (x === 'subir' || x === 'bajar') { if (M.moverAct(d, a.id, x === 'subir' ? -1 : 1)) { app.tocar(); h.el.querySelector('h2').textContent = 'Actividad ' + num(a); pintaPreds(); } }
    });
  }
  app.editarAct = editarAct;
  app.acc.act = function (b) { if (app.soloLectura()) return CA.visor.detalle(b.dataset.id); editarAct(b.dataset.id); };
  app.acc['nueva-act'] = function () {
    if (app.soloLectura()) return;
    if (app.doc.acts.length >= M.MAX_ACTS) return UI.aviso('Un cronograma admite hasta ' + M.MAX_ACTS + ' actividades.', { tipo: 'alerta' });
    const antes = JSON.stringify(app.doc), ult = app.doc.acts[app.doc.acts.length - 1];
    const a = M.nuevaAct(app.doc, ult ? { modo: 'tras', pred: [ult.id], fase: ult.fase } : { fecha: app.doc.inicio });
    a.nombre = '';
    app.recalcular();
    editarAct(a.id, true, antes);
  };
  app.acc.terminar = function (b) {
    if (app.soloLectura()) return CA.visor.marcar(b.dataset.id, 100);
    app.cambiar(function (d) { const a = M.act(d, b.dataset.id); if (a) a.avance = 100; });
    UI.aviso('Marcada como terminada', { accion: { texto: 'Deshacer', fn: app.deshacer } });
  };

  // ---------- captura rápida ----------
  app.acc.captura = function () {
    if (app.soloLectura()) return;
    const d = app.doc, hay = d.acts.length > 0;
    const html = '<p class="parrafo">Una actividad por línea: <b>nombre, duración, responsable, fecha</b>. También puedes pegar celdas copiadas de Excel.</p>' +
      '<textarea class="campo mono" id="cap-txt" rows="7" autofocus spellcheck="false" placeholder="Convocatoria, 3 días, Ana&#10;Registro de participantes, 1 semana, Luis&#10;Taller, del 12 al 14 de mayo&#10;Entrega de constancias, hito"></textarea>' +
      '<label class="marca"><input type="checkbox" id="cap-enc" checked><span>Encadenar: cada actividad empieza al terminar la anterior</span></label>' +
      (hay ? '<label class="marca"><input type="checkbox" id="cap-seg" checked><span>Continuar después de la última actividad del cronograma</span></label>' : '') +
      '<div id="cap-prev" class="previa" aria-live="polite"></div>' +
      '<details class="ayuda"><summary>Cómo escribir cada línea</summary><ul><li><b>Duración:</b> «3 días», «2 d», «1 semana» o «hito».</li><li><b>Fecha fija:</b> «12/05», «12 de mayo» o un rango «del 12 al 14 de mayo».</li><li><b>Responsable:</b> después de la duración, o en cualquier lugar con @ («@Ana»).</li><li><b>Orden:</b> «tras 2» empieza al terminar la actividad 2 de la lista; «en paralelo» empieza junto con la anterior.</li><li><b>Fases:</b> una línea que empieza con # abre una fase («# Preparación»).</li><li><b>Avance:</b> «50%».</li></ul></details>';
    const h = UI.hoja({ titulo: 'Captura rápida', ancha: true, html: html, pie: '<button type="button" class="btn" data-cerrar>Cancelar</button><button type="button" class="btn pri" id="cap-ok" disabled>Agregar</button>' });
    const c = h.cuerpo, txt = $('#cap-txt', c), ok = $('#cap-ok', h.pie);
    let res = null;
    const opciones = function () { return { encadenar: $('#cap-enc', c).checked, tras: hay && $('#cap-seg', c).checked && $('#cap-enc', c).checked ? d.acts[d.acts.length - 1].id : null }; };
    const previa = function () {
      res = CA.captura.analizar(txt.value, { inicio: d.inicio, cal: app.plan.cal });
      const caja = $('#cap-prev', c);
      if (!txt.value.trim()) { caja.innerHTML = ''; ok.disabled = true; ok.textContent = 'Agregar'; return; }
      const copia = M.normalizar(U.copia(d));
      const ids = CA.captura.aplicar(copia, res, Object.assign(opciones(), { tras: opciones().tras }));
      const plan = M.calcular(copia);
      let s = '';
      if (ids.length) s += '<ol class="previa-lista">' + ids.slice(0, 60).map(function (id) { const a = M.act(copia, id), p = plan.por[id]; return '<li><b>' + e(a.nombre) + '</b><span>' + (a.resp ? e(a.resp) + ' · ' : '') + (p.hito ? 'hito el ' + U.fmt(p.ini, 'dia') : U.rango(p.ini, p.fin) + ' · ' + e(M.durTexto(copia, a))) + (a.avance ? ' · ' + a.avance + ' %' : '') + '</span></li>'; }).join('') + '</ol>' + (ids.length > 60 ? '<p class="nota">…y ' + (ids.length - 60) + ' más.</p>' : '');
      if (res.fases.length) s = '<p class="nota">' + U.plural(res.fases.length, 'fase', 'fases') + ': ' + res.fases.map(function (f) { return e(f.nombre); }).join(', ') + '</p>' + s;
      res.avisos.forEach(function (a) { s += '<p class="nota alerta">' + (a.linea ? 'Línea ' + a.linea + ': ' : '') + e(a.texto) + '</p>'; });
      caja.innerHTML = s;
      ok.disabled = !ids.length;
      ok.textContent = ids.length ? 'Agregar ' + U.plural(ids.length, 'actividad', 'actividades') : 'Agregar';
    };
    const prev = U.espera(previa, 180);
    txt.addEventListener('input', prev);
    c.addEventListener('change', previa);
    ok.addEventListener('click', function () {
      prev.ya(); previa();
      if (!res || !res.acts.length) return;
      let n = 0;
      app.cambiar(function (doc) { n = CA.captura.aplicar(doc, res, opciones()).length; });
      h.cerrar();
      UI.aviso(U.plural(n, 'actividad agregada', 'actividades agregadas'), { accion: { texto: 'Deshacer', fn: app.deshacer } });
      if (app.vista === 'hoy') { app.vista = 'gantt'; app.pintar(); }
    });
  };

  // ---------- datos del cronograma ----------
  app.acc.datos = function () {
    const d = app.doc;
    const h = hojaViva({ titulo: 'Datos del cronograma', html: '<form class="form" novalidate autocomplete="off"><label class="campo-g"><span>Título</span><input class="campo" id="d-titulo" maxlength="120" value="' + e(d.titulo) + '"></label>' +
      '<label class="campo-g"><span>Dependencia u organización</span><input class="campo" id="d-org" maxlength="120" value="' + e(d.org) + '" placeholder="Opcional"></label>' +
      '<label class="campo-g"><span>Descripción</span><textarea class="campo" id="d-desc" rows="3" maxlength="600" placeholder="Opcional. Aparece bajo el título en el PDF y en Word.">' + e(d.descripcion) + '</textarea></label>' +
      '<label class="campo-g"><span>Fecha de inicio del cronograma</span><input class="campo" id="d-inicio" type="date" value="' + e(d.inicio) + '"><small class="nota">Las actividades nuevas sin fecha arrancan aquí. Para mover todo el cronograma usa «Reprogramar».</small></label></form>',
      pie: '<button type="button" class="btn" id="d-reprog">' + ico('calendario') + '<span>Reprogramar…</span></button><span class="estira"></span><button type="button" class="btn pri" data-cerrar>Listo</button>',
      alCerrar: function () { if (!d.titulo.trim()) d.titulo = 'Cronograma sin título'; } });
    h.cuerpo.addEventListener('input', function (ev) {
      const t = ev.target;
      if (t.id === 'd-titulo') d.titulo = U.recorta(t.value, 120);
      else if (t.id === 'd-org') d.org = U.recorta(t.value, 120);
      else if (t.id === 'd-desc') d.descripcion = U.recorta(t.value, 600);
      else if (t.id === 'd-inicio' && U.esFecha(t.value)) d.inicio = t.value;
      repintar();
    });
    h.cuerpo.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); h.cerrar(); });
    $('#d-reprog', h.pie).addEventListener('click', function () { h.cerrar(); app.acc.reprogramar(); });
  };
  app.acc.reprogramar = function () {
    const d = app.doc;
    const h = UI.hoja({ titulo: 'Reprogramar', clase: 'chica', html: '<p class="parrafo">Mueve todas las actividades a una nueva fecha de inicio. Se conservan las duraciones y las separaciones en ' + unidad() + '.</p>' +
      '<label class="campo-g"><span>Nueva fecha de inicio</span><input class="campo" id="r-fecha" type="date" value="' + e(U.deDia(app.plan.ini)) + '"></label>' +
      '<label class="marca"><input type="checkbox" id="r-cero"><span>Reiniciar avances a 0 % (para reutilizarlo como plantilla)</span></label>',
      pie: '<button type="button" class="btn" data-cerrar>Cancelar</button><button type="button" class="btn pri" id="r-ok">Reprogramar</button>' });
    $('#r-ok', h.pie).addEventListener('click', function () {
      const f = $('#r-fecha', h.cuerpo).value;
      if (!U.esFecha(f)) return UI.aviso('Elige una fecha válida.', { tipo: 'alerta' });
      // el inicio real puede no coincidir con d.inicio: se mueve respecto de la primera actividad
      app.cambiar(function (doc) { doc.inicio = U.deDia(app.plan.ini); M.reprogramar(doc, f, { reiniciar: $('#r-cero', h.cuerpo).checked }); });
      h.cerrar();
      UI.aviso('Cronograma movido al ' + U.fmt(app.plan.ini, 'largo'), { accion: { texto: 'Deshacer', fn: app.deshacer } });
    });
  };

  // ---------- calendario laboral ----------
  app.acc.calendario = function () {
    const d = app.doc;
    const pinta = function (c) {
      const cal = d.cal, anios = [];
      for (let a = U.partes(app.plan.ini).a; a <= Math.min(U.partes(app.plan.fin).a, U.partes(app.plan.ini).a + 2); a++) anios.push(a);
      const fest = [].concat.apply([], anios.map(CA.cal.festivosMX)).filter(function (f) { return f.dia >= app.plan.ini - 31 && f.dia <= app.plan.fin + 31; });
      c.innerHTML = '<fieldset class="campo-g"><legend>Las duraciones se cuentan en</legend><div class="segmentos"><label><input type="radio" name="c-modo" value="habiles"' + (cal.modo === 'habiles' ? ' checked' : '') + '><span>Días hábiles</span></label><label><input type="radio" name="c-modo" value="naturales"' + (cal.modo === 'naturales' ? ' checked' : '') + '><span>Días naturales</span></label></div></fieldset>' +
        '<div' + (cal.modo === 'naturales' ? ' hidden' : '') + '><fieldset class="campo-g"><legend>Días que se trabajan</legend><div class="semana">' + [1, 2, 3, 4, 5, 6, 0].map(function (i) { return '<label><input type="checkbox" data-dow="' + i + '"' + (cal.habiles[i] ? ' checked' : '') + '><span>' + U.DIA3[i] + '</span></label>'; }).join('') + '</div></fieldset>' +
        '<label class="marca"><input type="checkbox" id="c-mx"' + (cal.festivosMX ? ' checked' : '') + '><span>Descontar los días de descanso obligatorio de México (artículo 74 de la Ley Federal del Trabajo)</span></label>' +
        (cal.festivosMX && fest.length ? '<ul class="lista-fest">' + fest.map(function (f) { return '<li><span>' + U.fmt(f.dia, 'dia') + ' ' + U.partes(f.dia).a + '</span>' + e(f.nombre) + '</li>'; }).join('') + '</ul>' : '') +
        '<fieldset class="campo-g"><legend>Días inhábiles propios</legend><p class="nota">Vacaciones, asuetos locales, Semana Santa o cualquier día que no se trabaje.</p><ul class="lista-fest propios">' + (cal.extra.map(function (x, i) { return '<li><span>' + U.fmt(x.fecha, 'dia') + ' ' + U.partes(U.aDia(x.fecha)).a + '</span>' + e(x.nombre) + '<button type="button" class="btn-ico" data-quita="' + i + '" aria-label="Quitar ' + e(x.nombre) + '">' + ico('cerrar', 'mini') + '</button></li>'; }).join('') || '<li class="nota">Ninguno todavía.</li>') + '</ul>' +
        '<div class="agrega"><input class="campo" type="date" id="c-fecha" aria-label="Fecha inhábil"><input class="campo" id="c-nombre" maxlength="60" placeholder="Motivo (opcional)" aria-label="Motivo"><button type="button" class="btn" id="c-mas">' + ico('mas') + '<span>Agregar</span></button></div></fieldset></div>';
    };
    const h = hojaViva({ titulo: 'Calendario laboral', html: '', pie: '<span class="estira"></span><button type="button" class="btn pri" data-cerrar>Listo</button>' });
    const c = h.cuerpo;
    const aplica = function () { app.doc.modificado = Date.now(); app.recalcular(); const y = c.scrollTop; pinta(c); c.scrollTop = y; repintar(); };
    pinta(c);
    c.addEventListener('change', function (ev) {
      const t = ev.target;
      if (t.name === 'c-modo') d.cal.modo = t.value;
      else if (t.dataset.dow != null) { d.cal.habiles[+t.dataset.dow] = t.checked ? 1 : 0; if (!d.cal.habiles.some(Boolean)) { d.cal.habiles[+t.dataset.dow] = 1; UI.aviso('Debe quedar al menos un día de trabajo.'); } }
      else if (t.id === 'c-mx') d.cal.festivosMX = t.checked;
      else return;
      aplica();
    });
    c.addEventListener('click', function (ev) {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.quita != null) { d.cal.extra.splice(+b.dataset.quita, 1); aplica(); }
      else if (b.id === 'c-mas') {
        const f = $('#c-fecha', c).value;
        if (!U.esFecha(f)) return UI.aviso('Elige la fecha del día inhábil.', { tipo: 'alerta' });
        if (d.cal.extra.some(function (x) { return x.fecha === f; })) return UI.aviso('Ese día ya está en la lista.');
        if (d.cal.extra.length >= 120) return UI.aviso('Se admiten hasta 120 días inhábiles propios.', { tipo: 'alerta' });
        d.cal.extra.push({ fecha: f, nombre: U.recorta($('#c-nombre', c).value.trim(), 60) || 'Día inhábil' });
        d.cal.extra.sort(function (x, y) { return x.fecha < y.fecha ? -1 : 1; });
        aplica();
      }
    });
  };

  // ---------- fases ----------
  function editarFases() {
    const d = app.doc;
    const h = hojaViva({ titulo: 'Fases y colores', html: '', pie: '<button type="button" class="btn" id="f-mas">' + ico('mas') + '<span>Nueva fase</span></button><span class="estira"></span><button type="button" class="btn pri" data-cerrar>Listo</button>' });
    const c = h.cuerpo;
    const pinta = function () {
      c.innerHTML = '<p class="parrafo">Las fases agrupan actividades y les dan color en el Gantt, el calendario y los documentos.</p>' + (d.fases.length ? '<ul class="fases">' + d.fases.map(function (f, i) {
        return '<li><div class="colores" role="group" aria-label="Color de ' + e(f.nombre) + '">' + M.COLORES.map(function (col, k) { return '<button type="button" class="color' + (f.color === k ? ' sel' : '') + '" data-f="' + i + '" data-color="' + k + '" style="--c:' + col.claro + ';--f:' + col.fuerte + '" aria-label="' + col.nombre + '" title="' + col.nombre + '"></button>'; }).join('') + '</div>' +
          '<input class="campo" data-f="' + i + '" maxlength="60" value="' + e(f.nombre) + '" aria-label="Nombre de la fase"><button type="button" class="btn-ico peligro" data-borra="' + i + '" aria-label="Eliminar la fase ' + e(f.nombre) + '">' + ico('papelera') + '</button></li>';
      }).join('') + '</ul>' : '<p class="nota">Todavía no hay fases.</p>');
    };
    pinta();
    c.addEventListener('input', function (ev) { const t = ev.target; if (t.tagName === 'INPUT' && t.dataset.f != null) { d.fases[+t.dataset.f].nombre = U.recorta(t.value, 60) || 'Fase'; repintar(); } });
    c.addEventListener('click', function (ev) {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.color != null) { d.fases[+b.dataset.f].color = +b.dataset.color; pinta(); repintar(); }
      else if (b.dataset.borra != null) { M.quitarFase(d, d.fases[+b.dataset.borra].id); pinta(); repintar(); }
    });
    $('#f-mas', h.pie).addEventListener('click', function () { if (d.fases.length >= 40) return; M.nuevaFase(d); pinta(); repintar(); const ins = UI.$$('input.campo', c); if (ins.length) { ins[ins.length - 1].focus(); ins[ins.length - 1].select(); } });
  }
  app.acc.fases = editarFases;

  // ---------- membrete y firmas ----------
  function leerLogo(archivo) {
    return new Promise(function (ok, mal) {
      if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(archivo.type) && !/\.(png|jpe?g|webp|gif|svg)$/i.test(archivo.name)) return mal(new Error('Elige una imagen PNG o JPG.'));
      const url = URL.createObjectURL(archivo), img = new Image();
      img.onload = function () {
        let w = img.naturalWidth || 300, h = img.naturalHeight || 150;
        const k = Math.min(1, 520 / w, 240 / h);
        w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        let data = cv.toDataURL('image/png');
        if (data.length > 380000) data = cv.toDataURL('image/jpeg', 0.86);
        if (data.length > 380000) return mal(new Error('La imagen es demasiado pesada. Usa una más pequeña.'));
        ok(data);
      };
      img.onerror = function () { URL.revokeObjectURL(url); mal(new Error('No se pudo leer la imagen.')); };
      img.src = url;
    });
  }
  app.acc.membrete = function () {
    const d = app.doc, mb = d.membrete;
    const h = hojaViva({ titulo: 'Membrete y firmas', ancha: true, html: '', pie: '<span class="estira"></span><button type="button" class="btn pri" data-cerrar>Listo</button>' });
    const c = h.cuerpo;
    const pinta = function () {
      c.innerHTML = '<p class="parrafo">Aparecen en el PDF y en Word. Se guardan con este cronograma.</p>' +
        '<fieldset class="campo-g"><legend>Logotipo</legend><div class="logo-caja">' + (mb.logo ? '<img src="' + mb.logo + '" alt="Logotipo actual">' : '<span class="nota">Sin logotipo</span>') + '<div><button type="button" class="btn" id="m-logo">' + ico('imagen') + '<span>' + (mb.logo ? 'Cambiar' : 'Subir imagen') + '</span></button>' + (mb.logo ? '<button type="button" class="btn" id="m-sin">Quitar</button>' : '') + '</div></div></fieldset>' +
        '<fieldset class="campo-g"><legend>Encabezado</legend>' + [0, 1, 2].map(function (i) { return '<input class="campo" data-linea="' + i + '" maxlength="110" value="' + e(mb.lineas[i]) + '" placeholder="' + ['Institución u organización', 'Dependencia o dirección', 'Área o unidad'][i] + '" aria-label="Línea ' + (i + 1) + ' del encabezado">'; }).join('') + '</fieldset>' +
        '<label class="campo-g"><span>Pie de página</span><input class="campo" id="m-pie" maxlength="200" value="' + e(mb.pie) + '" placeholder="Domicilio, teléfono, sitio web…"></label>' +
        '<fieldset class="campo-g"><legend>Firmas</legend>' + (mb.firmas.length ? '<ul class="firmas">' + mb.firmas.map(function (f, i) {
          return '<li><input class="campo" data-fi="' + i + '" data-k="rol" maxlength="30" value="' + e(f.rol) + '" placeholder="Elaboró" aria-label="Papel de la firma ' + (i + 1) + '"><input class="campo" data-fi="' + i + '" data-k="nombre" maxlength="80" value="' + e(f.nombre) + '" placeholder="Nombre" aria-label="Nombre de la firma ' + (i + 1) + '"><input class="campo" data-fi="' + i + '" data-k="cargo" maxlength="90" value="' + e(f.cargo) + '" placeholder="Cargo" aria-label="Cargo de la firma ' + (i + 1) + '"><button type="button" class="btn-ico peligro" data-fq="' + i + '" aria-label="Quitar firma ' + (i + 1) + '">' + ico('papelera') + '</button></li>';
        }).join('') + '</ul>' : '<p class="nota">Sin firmas.</p>') +
        '<div class="fila-btn">' + (mb.firmas.length < 4 ? '<button type="button" class="btn" id="m-fmas">' + ico('mas') + '<span>Agregar firma</span></button>' : '') + (mb.firmas.length ? '' : '<button type="button" class="btn" id="m-f3">Elaboró, Revisó y Autorizó</button>') + '</div></fieldset>';
    };
    pinta();
    c.addEventListener('input', function (ev) {
      const t = ev.target;
      if (t.dataset.linea != null) mb.lineas[+t.dataset.linea] = U.recorta(t.value, 110);
      else if (t.id === 'm-pie') mb.pie = U.recorta(t.value, 200);
      else if (t.dataset.fi != null) mb.firmas[+t.dataset.fi][t.dataset.k] = U.recorta(t.value, 90);
      else return;
      repintar();
    });
    c.addEventListener('click', async function (ev) {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.id === 'm-logo') {
        const f = await UI.plat.pedirArchivo('image/png,image/jpeg,image/webp');
        if (!f) return;
        try { mb.logo = await leerLogo(f); pinta(); repintar(); } catch (err) { UI.aviso(err.message, { tipo: 'alerta' }); }
      } else if (b.id === 'm-sin') { mb.logo = null; pinta(); repintar(); }
      else if (b.id === 'm-fmas') { mb.firmas.push({ rol: '', nombre: '', cargo: '' }); pinta(); repintar(); }
      else if (b.id === 'm-f3') { mb.firmas = ['Elaboró', 'Revisó', 'Autorizó'].map(function (r) { return { rol: r, nombre: '', cargo: '' }; }); pinta(); repintar(); }
      else if (b.dataset.fq != null) { mb.firmas.splice(+b.dataset.fq, 1); pinta(); repintar(); }
    });
  };

  // ---------- menú ----------
  app.acc.menu = function () {
    const d = app.doc, t = UI.temaActual();
    const op = function (acc, icono, titulo, sub) { return '<button type="button" class="opcion" data-m="' + acc + '">' + ico(icono) + '<span><b>' + titulo + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>'; };
    const h = UI.hoja({ titulo: 'Opciones del cronograma', html: '<div class="opciones">' +
      op('datos', 'lapiz', 'Datos del cronograma', 'Título, dependencia, descripción y fecha de inicio') +
      op('calendario', 'calendario', 'Calendario laboral', (d.cal.modo === 'naturales' ? 'Días naturales' : 'Días hábiles' + (d.cal.festivosMX ? ', con festivos de México' : '') + (d.cal.extra.length ? ' y ' + U.plural(d.cal.extra.length, 'inhábil propio', 'inhábiles propios') : ''))) +
      op('fases', 'carpeta', 'Fases y colores', d.fases.length ? U.plural(d.fases.length, 'fase', 'fases') : 'Agrupa las actividades por etapas') +
      op('membrete', 'archivo', 'Membrete y firmas', 'Logotipo, encabezado, pie y firmas para PDF y Word') +
      op('base', 'ancla', d.base ? 'Plan original fijado el ' + U.fmt(d.base.fecha) : 'Fijar plan original', d.base ? 'Toca para actualizarlo o quitarlo' : 'Guarda las fechas de hoy para comparar después') +
      op('reprogramar', 'reloj', 'Reprogramar', 'Mueve todo a otra fecha de inicio') +
      op('duplicar', 'copiar', 'Duplicar cronograma', 'Crea una copia independiente') +
      op('exportar', 'descargar', 'Exportar', 'PDF, Word, Excel, imagen y calendario') +
      op('compartir', 'qr', 'Compartir', 'Código QR, enlace o archivo') +
      '</div><fieldset class="campo-g"><legend>Apariencia</legend><div class="segmentos">' + [['auto', 'Automática'], ['crema', 'Crema'], ['oscuro', 'Oscura']].map(function (x) { return '<label><input type="radio" name="tema" value="' + x[0] + '"' + (t === x[0] ? ' checked' : '') + '><span>' + x[1] + '</span></label>'; }).join('') + '</div></fieldset>' +
      '<div class="opciones">' + op('eliminar', 'papelera', 'Eliminar cronograma', 'Se borra de este dispositivo') + '</div>' });
    h.cuerpo.addEventListener('change', function (ev) { if (ev.target.name === 'tema') UI.tema(ev.target.value); });
    h.cuerpo.addEventListener('click', async function (ev) {
      const b = ev.target.closest('[data-m]');
      if (!b) return;
      const m = b.dataset.m;
      if (m === 'base') {
        h.cerrar();
        if (!d.base) { app.cambiar(function (doc) { M.fijarBase(doc, app.plan); }); return UI.aviso('Plan original fijado. Los cambios de fecha se compararán con él.'); }
        const h2 = UI.hoja({ titulo: 'Plan original', clase: 'chica', html: '<p class="parrafo">Fijado el ' + U.fmt(d.base.fecha, 'largo') + '. En la lista y el Gantt se ve cuánto se movió cada actividad.</p>', pie: '<button type="button" class="btn peligro" data-b="quitar">Quitar</button><button type="button" class="btn pri" data-b="fijar">Fijar con las fechas de hoy</button>' });
        h2.pie.addEventListener('click', function (e2) { const x = e2.target.closest('[data-b]'); if (!x) return; app.cambiar(function (doc) { if (x.dataset.b === 'quitar') doc.base = null; else M.fijarBase(doc, app.plan); }); h2.cerrar(); });
        return;
      }
      if (m === 'duplicar') {
        h.cerrar();
        await app.guardarYa();
        const c = M.normalizar(U.copia(d));
        c.id = U.id(10); c.titulo = U.recorta(d.titulo + ' (copia)', 120); c.nube = null; c.creado = c.modificado = Date.now(); delete c.ejemplo;
        await app.crear(c);
        return UI.aviso('Copia creada');
      }
      if (m === 'eliminar') {
        const si = await UI.confirmar({ titulo: 'Eliminar cronograma', texto: 'Se borrará «' + d.titulo + '» de este dispositivo.' + (d.nube && CA.nube.configurada() ? ' También dejará de estar disponible el QR vivo.' : '') + ' Esta acción no se puede deshacer.', si: 'Eliminar', peligro: true });
        if (!si) return;
        h.cerrar();
        if (d.nube && CA.nube.activa()) { try { await CA.nube.borrar(d); } catch (err) { /* queda en el servidor hasta su limpieza */ } }
        const id = d.id;
        app.modo = 'galeria';
        await CA.almacen.borrar(id);
        return app.irGaleria();
      }
      h.cerrar();
      if (app.acc[m]) app.acc[m]();
    });
  };
})();
