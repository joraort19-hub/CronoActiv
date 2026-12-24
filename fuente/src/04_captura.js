/* CronoActiv · 04_captura.js · convierte texto escrito o pegado desde Excel en actividades */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util;
  const P = (CA.captura = {});

  const ENC = {
    nombre: ['actividad', 'actividades', 'nombre', 'tarea', 'tareas', 'descripcion', 'concepto', 'accion', 'acciones', 'nombre de la actividad'],
    dur: ['duracion', 'dias', 'dias habiles', 'duracion (dias)', 'duracion dias', 'duracion en dias', 'plazo'],
    resp: ['responsable', 'responsables', 'encargado', 'encargada', 'quien', 'area', 'area responsable'],
    ini: ['inicio', 'fecha inicio', 'fecha de inicio', 'inicia', 'comienzo', 'desde', 'fecha'],
    fin: ['fin', 'fecha fin', 'fecha de fin', 'termino', 'fecha de termino', 'termina', 'hasta', 'entrega', 'fecha limite'],
    avance: ['avance', '%', '% avance', '% de avance', 'porcentaje', 'progreso'],
    fase: ['fase', 'etapa', 'grupo', 'categoria'],
    notas: ['notas', 'nota', 'observaciones', 'comentarios', 'detalle']
  };
  function campoDe(tok) {
    const t = U.norm(tok).replace(/[:.]$/, '');
    for (const k in ENC) if (ENC[k].indexOf(t) >= 0) return k;
    return null;
  }

  const RE_DUR = /^(\d{1,4})(?:[.,]\d+)?\s*(d|dia|dias|dia habil|dias habiles|dia natural|dias naturales|sem|sems|semana|semanas)?\.?$/;

  function leerRango(t, ref) {
    let m;
    if ((m = /^(?:del? )?(\d{1,2})\s*(?:-|\u2013|\u2014|al?|hasta el|hasta)\s*(\d{1,2}) (?:de )?([a-z]{3,10})\.?(?: (?:de |del )?(\d{4}))?$/.exec(t))) {
      const b = U.leerFecha(m[2] + ' ' + m[3] + (m[4] ? ' ' + m[4] : ''), ref);
      if (b) {
        const pb = U.partes(U.aDia(b));
        const a = U.leerFecha(m[1] + '/' + pb.m + '/' + pb.a, ref);
        if (a && U.aDia(a) <= U.aDia(b)) return { ini: a, fin: b };
      }
      return null;
    }
    if ((m = /^(?:del? )?(.+?)\s+(?:-|\u2013|\u2014|al?|hasta el|hasta)\s+(.+)$/.exec(t)) ||
        (m = /^(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s*[-\u2013\u2014]\s*(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)$/.exec(t))) {
      const b = U.leerFecha(m[2], ref);
      if (!b) return null;
      let a = U.leerFecha(m[1], ref);
      if (!a && /^\d{1,2}$/.test(m[1].trim())) { const pb = U.partes(U.aDia(b)); a = U.leerFecha(m[1].trim() + '/' + pb.m + '/' + pb.a, ref); }
      if (a && U.aDia(a) <= U.aDia(b)) return { ini: a, fin: b };
    }
    return null;
  }

  function clasifica(tok, i, ctx) {
    const crudo = tok.trim();
    if (!crudo) return null;
    if (crudo[0] === '@') return { tipo: 'resp', v: crudo.slice(1).trim() };
    const t = U.norm(crudo);
    let m;
    if ((m = /^(\d{1,3})\s*%$/.exec(t))) return { tipo: 'pct', v: U.clamp(+m[1], 0, 100) };
    if (t === 'hito') return { tipo: 'hito' };
    if ((m = /^(?:tras|despues de|luego de|al terminar)(?: la| el)?(?: actividad)? ?(\d{1,3}|anterior)$/.exec(t))) return { tipo: 'tras', n: m[1] === 'anterior' ? 'anterior' : +m[1] };
    if (/^(en paralelo|paralelo|al mismo tiempo|junto con la anterior|a la par)$/.test(t)) return { tipo: 'paralelo' };
    if ((m = RE_DUR.exec(t)) && (m[2] || i > 0)) {
      let n = +m[1];
      if (m[2] && m[2][0] === 's') n = n * ctx.porSemana;
      if (n >= 0 && n <= 1500) return n === 0 ? { tipo: 'hito' } : { tipo: 'dur', v: n };
    }
    const r = leerRango(t, ctx.ref);
    if (r) return { tipo: 'rango', ini: r.ini, fin: r.fin };
    const f = U.leerFecha(crudo, ctx.ref);
    if (f) return { tipo: 'fecha', iso: f };
    return null;
  }

  function partir(linea, delim) {
    if (delim === ',') return linea.split(',');
    return linea.split(delim);
  }

  /* Devuelve { acts, fases, avisos }. No toca ningún documento. */
  P.analizar = function (texto, opc) {
    opc = opc || {};
    const cal = opc.cal || CA.cal.crear(null);
    const ctx = { ref: opc.inicio || U.hoy(), porSemana: cal.diasPorSemana() };
    const res = { acts: [], fases: [], avisos: [] };
    const lineas = String(texto || '').replace(/\r/g, '').split('\n').map(function (l, i) { return { t: l, n: i + 1 }; })
      .filter(function (l) { return l.t.trim(); });
    if (!lineas.length) return res;
    let delim = ',';
    const cuenta = function (ch) { return lineas.filter(function (l) { return l.t.indexOf(ch) >= 0; }).length; };
    if (cuenta('\t') >= Math.max(1, lineas.length * 0.5)) delim = '\t';
    else if (cuenta('|') >= Math.max(1, lineas.length * 0.6)) delim = '|';
    else if (cuenta(';') >= Math.max(1, lineas.length * 0.6)) delim = ';';
    const tabular = delim !== ',';

    // ¿la primera línea es un encabezado de tabla?
    let columnas = null;
    const t0 = partir(lineas[0].t, delim).map(function (s) { return s.trim(); });
    const campos0 = t0.map(campoDe);
    if (t0.length >= 2 && campos0.filter(Boolean).length >= 2 && campos0.indexOf('nombre') >= 0) {
      columnas = campos0;
      // "fecha" suelta cuenta como inicio solo si no hay otra de inicio
      lineas.shift();
    }

    let faseActual = null;
    const faseIdx = function (nombre) {
      nombre = nombre.trim();
      let i = res.fases.findIndex(function (f) { return U.norm(f.nombre) === U.norm(nombre); });
      if (i < 0) { res.fases.push({ nombre: U.recorta(nombre, 60) }); i = res.fases.length - 1; }
      return i;
    };

    lineas.forEach(function (L) {
      let linea = L.t.trim();
      if (res.acts.length >= CA.modelo.MAX_ACTS) return;
      let m;
      if ((m = /^#+\s*(.+)$/.exec(linea))) { faseActual = faseIdx(m[1].replace(/:$/, '')); return; }
      linea = linea.replace(/^(?:[-*\u2022\u00b7\u25aa\u25e6]|\d{1,3}[.)])\s+/, '');
      const tokens = partir(linea, delim).map(function (s) { return s.trim(); });
      const llenos = tokens.filter(Boolean);
      if (!llenos.length) return;
      if (llenos.length === 1 && /:$/.test(llenos[0]) && !columnas) { faseActual = faseIdx(llenos[0].replace(/:$/, '')); return; }

      const a = { nombre: '', resp: '', dur: 1, fijo: null, predN: null, paralelo: false, avance: 0, notas: '', fase: faseActual, linea: L.n };
      let durPuesta = false, finCol = null;
      const aplica = function (c) {
        if (!c) return false;
        if (c.tipo === 'dur') { a.dur = c.v; durPuesta = true; }
        else if (c.tipo === 'hito') { a.dur = 0; durPuesta = true; }
        else if (c.tipo === 'pct') a.avance = c.v;
        else if (c.tipo === 'fecha') { if (a.fijo) finCol = c.iso; else a.fijo = c.iso; }
        else if (c.tipo === 'rango') { a.fijo = c.ini; a.dur = Math.max(1, cal.contar(cal.sig(U.aDia(c.ini)), U.aDia(c.fin))); durPuesta = true; }
        else if (c.tipo === 'tras') a.predN = c.n;
        else if (c.tipo === 'paralelo') a.paralelo = true;
        else if (c.tipo === 'resp') a.resp = a.resp ? a.resp + ', ' + c.v : c.v;
        return true;
      };

      if (columnas) {
        tokens.forEach(function (tok, i) {
          const campo = columnas[i];
          if (!tok) return;
          if (campo === 'nombre') a.nombre = tok;
          else if (campo === 'resp') a.resp = tok.replace(/^@/, '');
          else if (campo === 'notas') a.notas = tok;
          else if (campo === 'fase') a.fase = faseIdx(tok);
          else if (campo === 'dur') { const c = clasifica(tok, 1, ctx); if (c && (c.tipo === 'dur' || c.tipo === 'hito')) aplica(c); else res.avisos.push({ linea: L.n, texto: 'No entendí la duración "' + tok + '".' }); }
          else if (campo === 'ini') { const f = U.leerFecha(tok, ctx.ref); if (f) a.fijo = f; else res.avisos.push({ linea: L.n, texto: 'No entendí la fecha "' + tok + '".' }); }
          else if (campo === 'fin') { const f = U.leerFecha(tok, ctx.ref); if (f) finCol = f; else res.avisos.push({ linea: L.n, texto: 'No entendí la fecha "' + tok + '".' }); }
          else if (campo === 'avance') { const p = /^(\d{1,3})/.exec(tok); if (p) a.avance = U.clamp(+p[1], 0, 100); }
          else if (!campo) { const c = clasifica(tok, i, ctx); if (!aplica(c) && !a.notas) a.notas = tok; }
        });
      } else {
        const cls = tokens.map(function (tok, i) { return i === 0 ? (tok[0] === '@' ? clasifica(tok, 0, ctx) : null) : clasifica(tok, i, ctx); });
        let k = -1;
        for (let i = 1; i < cls.length; i++) if (cls[i] && cls[i].tipo !== 'resp') { k = i; break; }
        const hastaNombre = tabular ? 1 : (k < 0 ? tokens.length : k);
        const partes = [];
        tokens.forEach(function (tok, i) {
          if (!tok) return;
          if (cls[i]) { aplica(cls[i]); return; }
          if (i < hastaNombre) { partes.push(tok); return; }
          if (!a.resp) a.resp = tok; else a.notas = a.notas ? a.notas + ', ' + tok : tok;
        });
        a.nombre = partes.join(', ');
      }
      if (finCol) {
        if (a.fijo && U.aDia(finCol) >= U.aDia(a.fijo)) { if (!durPuesta) a.dur = Math.max(1, cal.contar(cal.sig(U.aDia(a.fijo)), U.aDia(finCol))); }
        else if (!a.fijo) res.avisos.push({ linea: L.n, texto: 'Hay fecha de fin sin fecha de inicio; usé la duración.' });
      }
      a.nombre = U.recorta(a.nombre.trim(), 140);
      a.resp = U.recorta(a.resp, 80);
      a.notas = U.recorta(a.notas, 500);
      if (!a.nombre) { res.avisos.push({ linea: L.n, texto: 'Línea sin nombre de actividad; la omití.' }); return; }
      if (typeof a.predN === 'number' && (a.predN < 1 || a.predN > res.acts.length)) {
        res.avisos.push({ linea: L.n, texto: '"tras ' + a.predN + '" apunta a una actividad que no está antes en la lista; la encadené con la anterior.' });
        a.predN = 'anterior';
      }
      res.acts.push(a);
    });
    if (lineas.length && !res.acts.length && !res.avisos.length) res.avisos.push({ linea: 0, texto: 'No encontré actividades en el texto.' });
    return res;
  };

  /* Inserta el resultado de analizar() en un documento. Devuelve los ids creados. */
  P.aplicar = function (doc, res, opc) {
    opc = opc || {};
    const M = CA.modelo;
    const encadenar = opc.encadenar !== false;
    const mapaFase = res.fases.map(function (f) {
      const ya = doc.fases.find(function (x) { return U.norm(x.nombre) === U.norm(f.nombre); });
      return (ya || M.nuevaFase(doc, f.nombre)).id;
    });
    const creadas = [];
    let previa = opc.tras ? M.act(doc, opc.tras) : null;
    res.acts.forEach(function (r) {
      if (doc.acts.length >= M.MAX_ACTS) return;
      const d = { nombre: r.nombre, resp: r.resp, dur: r.dur, avance: r.avance, notas: r.notas, fase: r.fase == null ? null : mapaFase[r.fase] };
      const ant = creadas.length ? creadas[creadas.length - 1] : previa;
      if (r.fijo) { d.modo = 'fecha'; d.fecha = r.fijo; }
      else if (r.paralelo && ant) { d.modo = ant.modo; d.fecha = ant.fecha; d.pred = ant.pred.slice(); d.desfase = ant.desfase; }
      else if (typeof r.predN === 'number' && creadas[r.predN - 1]) { d.modo = 'tras'; d.pred = [creadas[r.predN - 1].id]; }
      else if ((encadenar || r.predN === 'anterior') && ant) { d.modo = 'tras'; d.pred = [ant.id]; }
      else { d.modo = 'fecha'; d.fecha = doc.inicio; }
      creadas.push(M.nuevaAct(doc, d));
    });
    return creadas.map(function (a) { return a.id; });
  };

  P.AYUDA = 'Una actividad por línea: nombre, duración, responsable, fecha.\n' +
    'Ejemplos:\n' +
    'Convocatoria, 3 días, Ana\n' +
    'Registro de participantes, 1 semana, @Luis\n' +
    'Taller, del 12 al 14 de mayo\n' +
    'Entrega de constancias, hito\n' +
    '# Fase 2   (una línea con # crea una fase)\n' +
    'También puedes pegar celdas copiadas de Excel.';
})();
