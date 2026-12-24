/* CronoActiv · 03_modelo.js · documento, planificador, estados, choques, línea base */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util;
  const M = (CA.modelo = {});

  M.MAX_ACTS = 400;
  M.N_COLORES = 8;
  M.ESTADOS = { terminada: 'Terminada', 'en-curso': 'En curso', atrasada: 'Atrasada', pendiente: 'Pendiente' };
  M.COLOR_ESTADO = { terminada: '#069494', 'en-curso': '#16587B', atrasada: '#C8344F', pendiente: '#7C8A94' };
  /* Colores de fase, tomados de las paletas del proyecto: claro para la barra, fuerte para el avance. */
  M.COLORES = [
    { nombre: 'Cielo', claro: '#C6E2E7', fuerte: '#4E9DB0' }, { nombre: 'Durazno', claro: '#FFD3B8', fuerte: '#F4874B' },
    { nombre: 'Menta', claro: '#CDE5D9', fuerte: '#4FA583' }, { nombre: 'Lila', claro: '#DCC6EA', fuerte: '#9A6CB8' },
    { nombre: 'Mantequilla', claro: '#F6E9A8', fuerte: '#C9A227' }, { nombre: 'Rosa', claro: '#FFCCE1', fuerte: '#D9699A' },
    { nombre: 'Bígaro', claro: '#C8CEEE', fuerte: '#6672C4' }, { nombre: 'Coral', claro: '#F9C3B6', fuerte: '#E2573C' }
  ];
  M.colorDe = function (doc, a) { const f = a && a.fase ? M.fase(doc, a.fase) : null; return M.COLORES[f ? f.color % M.COLORES.length : 0]; };
  /* Filas para mostrar: actividades en su orden, con un encabezado cada vez que cambia la fase. */
  M.filas = function (doc) {
    const out = []; let previa;
    doc.acts.forEach(function (a, i) {
      if (doc.fases.length && (i === 0 || a.fase !== previa)) out.push({ tipo: 'fase', fase: a.fase ? M.fase(doc, a.fase) : null });
      previa = a.fase;
      out.push({ tipo: 'act', act: a, n: i + 1 });
    });
    return out;
  };

  M.nuevo = function (opc) {
    opc = opc || {};
    const ahora = Date.now();
    return {
      v: 1, id: U.id(10), titulo: opc.titulo || 'Cronograma sin título', descripcion: opc.descripcion || '', org: opc.org || '',
      inicio: U.esFecha(opc.inicio) ? opc.inicio : U.hoy(),
      cal: CA.cal.PREDETERMINADO(),
      fases: [], acts: [], base: null,
      membrete: { logo: null, lineas: ['', '', ''], pie: '', firmas: [] },
      bitacora: [], creado: ahora, modificado: ahora, rev: 1, nube: null
    };
  };

  const txt = function (x, n) { return U.recorta(typeof x === 'string' ? x : (x == null ? '' : String(x)), n).replace(/[\u0000-\u0008\u000b-\u001f]/g, ''); };
  const ent = function (x, a, b, d) { x = Math.round(Number(x)); return isFinite(x) ? U.clamp(x, a, b) : d; };

  /* Deja cualquier objeto (archivo importado, enlace, nube) en un documento válido. No confía en la entrada. */
  M.normalizar = function (d) {
    d = (d && typeof d === 'object') ? d : {};
    const o = M.nuevo({});
    o.id = /^[a-z0-9]{6,16}$/.test(d.id || '') ? d.id : o.id;
    o.titulo = txt(d.titulo, 120).trim() || 'Cronograma sin título';
    o.descripcion = txt(d.descripcion, 600);
    o.org = txt(d.org, 120);
    o.inicio = U.esFecha(d.inicio) ? d.inicio : U.hoy();
    const c = (d.cal && typeof d.cal === 'object') ? d.cal : {};
    o.cal = {
      modo: c.modo === 'naturales' ? 'naturales' : 'habiles',
      habiles: (Array.isArray(c.habiles) && c.habiles.length === 7) ? c.habiles.map(function (x) { return x ? 1 : 0; }) : [0, 1, 1, 1, 1, 1, 0],
      festivosMX: c.festivosMX !== false,
      extra: (Array.isArray(c.extra) ? c.extra : []).slice(0, 120).map(function (x) {
        const f = typeof x === 'string' ? x : (x && x.fecha);
        return U.esFecha(f) ? { fecha: f, nombre: txt(x && x.nombre, 60) || 'Día inhábil' } : null;
      }).filter(Boolean)
    };
    if (!o.cal.habiles.some(Boolean)) o.cal.habiles = [0, 1, 1, 1, 1, 1, 0];
    const idsF = new Set();
    o.fases = (Array.isArray(d.fases) ? d.fases : []).slice(0, 40).map(function (f, i) {
      f = f || {};
      let id = /^[a-z0-9]{2,8}$/.test(f.id || '') && !idsF.has(f.id) ? f.id : null;
      while (!id || idsF.has(id)) id = U.id(3);
      idsF.add(id);
      return { id: id, nombre: txt(f.nombre, 60).trim() || ('Fase ' + (i + 1)), color: ent(f.color, 0, M.N_COLORES - 1, i % M.N_COLORES) };
    });
    const ids = new Set();
    const crudas = (Array.isArray(d.acts) ? d.acts : []).slice(0, M.MAX_ACTS);
    const mapa = {};
    o.acts = crudas.map(function (a) {
      a = a || {};
      let id = /^[a-z0-9]{2,8}$/.test(a.id || '') && !ids.has(a.id) ? a.id : null;
      while (!id || ids.has(id)) id = U.id(4);
      ids.add(id);
      if (typeof a.id === 'string' && mapa[a.id] == null) mapa[a.id] = id;
      return {
        id: id, nombre: txt(a.nombre, 140).trim() || 'Actividad', resp: txt(a.resp, 80).trim(),
        fase: idsF.has(a.fase) ? a.fase : null,
        modo: a.modo === 'tras' ? 'tras' : 'fecha',
        fecha: U.esFecha(a.fecha) ? a.fecha : null,
        pred: Array.isArray(a.pred) ? a.pred.slice(0, 8) : [],
        desfase: ent(a.desfase, -60, 400, 0),
        dur: ent(a.dur, 0, 1500, 1),
        avance: ent(a.avance, 0, 100, 0),
        notas: txt(a.notas, 500)
      };
    });
    o.acts.forEach(function (a) {
      a.pred = a.pred.map(function (p) { return mapa[p]; }).filter(function (p, i, arr) { return p && p !== a.id && ids.has(p) && arr.indexOf(p) === i; });
      if (a.modo === 'tras' && !a.pred.length) { a.modo = 'fecha'; }
      if (a.modo === 'fecha' && !a.fecha) a.fecha = o.inicio;
    });
    if (d.base && typeof d.base === 'object' && d.base.acts && typeof d.base.acts === 'object') {
      const b = { fecha: U.esFecha(d.base.fecha) ? d.base.fecha : U.hoy(), acts: {} };
      o.acts.forEach(function (a) {
        const orig = Object.keys(mapa).find(function (k) { return mapa[k] === a.id; });
        const v = d.base.acts[orig];
        if (Array.isArray(v) && isFinite(v[0]) && isFinite(v[1])) b.acts[a.id] = [Math.round(v[0]), Math.round(v[1])];
      });
      o.base = b;
    }
    const mb = (d.membrete && typeof d.membrete === 'object') ? d.membrete : {};
    o.membrete = {
      logo: (typeof mb.logo === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(mb.logo) && mb.logo.length < 400000) ? mb.logo : null,
      lineas: [0, 1, 2].map(function (i) { return txt(Array.isArray(mb.lineas) ? mb.lineas[i] : '', 110); }),
      pie: txt(mb.pie, 200),
      firmas: (Array.isArray(mb.firmas) ? mb.firmas : []).slice(0, 4).map(function (f) {
        f = f || {};
        return { rol: txt(f.rol, 30), nombre: txt(f.nombre, 80), cargo: txt(f.cargo, 90) };
      })
    };
    o.bitacora = (Array.isArray(d.bitacora) ? d.bitacora : []).slice(-300).map(function (b) {
      b = b || {};
      return { t: ent(b.t, 0, 9e15, Date.now()), q: txt(b.q, 40), a: mapa[b.a] || null, p: b.p == null ? null : ent(b.p, 0, 100, 0), n: txt(b.n, 240) };
    });
    o.creado = ent(d.creado, 0, 9e15, Date.now());
    o.modificado = ent(d.modificado, 0, 9e15, Date.now());
    o.rev = ent(d.rev, 1, 1e9, 1);
    const nb = d.nube;
    if (nb && typeof nb === 'object' && /^[A-Za-z0-9_-]{16,32}$/.test(nb.id || '') && typeof nb.k === 'string') {
      o.nube = { id: nb.id, k: txt(nb.k, 64), te: txt(nb.te, 64), ta: txt(nb.ta, 64), version: ent(nb.version, 0, 1e9, 0), seq: ent(nb.seq, 0, 9e15, 0), pendiente: !!nb.pendiente, t: ent(nb.t, 0, 9e15, 0), sa: !!nb.sa };
    }
    if (d.ejemplo === true) o.ejemplo = true;
    return o;
  };

  M.act = function (doc, id) { return doc.acts.find(function (a) { return a.id === id; }) || null; };
  M.fase = function (doc, id) { return doc.fases.find(function (f) { return f.id === id; }) || null; };
  M.resps = function (a) {
    return String((a && a.resp) || '').split(/\s*(?:[,;/&]|\sy\s)\s*/i).map(function (s) { return s.trim(); }).filter(Boolean);
  };
  M.responsables = function (doc) {
    const m = new Map();
    doc.acts.forEach(function (a) { M.resps(a).forEach(function (r) { const k = U.norm(r); if (!m.has(k)) m.set(k, r); }); });
    return Array.from(m.values()).sort(function (a, b) { return a.localeCompare(b, 'es'); });
  };

  /* Calcula fechas y estado de cada actividad. Devuelve el plan; no modifica el documento. */
  M.calcular = function (doc, hoy) {
    hoy = hoy == null ? U.hoyDia() : U.aDia(hoy);
    const cal = CA.cal.crear(doc.cal);
    const por = {}, avisos = [], orden = [];
    const idx = {};
    doc.acts.forEach(function (a) { idx[a.id] = a; });
    const marca = {}; // 1 en visita, 2 lista
    const base0 = U.aDia(doc.inicio);
    function fija(a) { return cal.sig(a.fecha ? U.aDia(a.fecha) : base0); }
    function visita(a) {
      if (marca[a.id] === 2) return por[a.id];
      if (marca[a.id] === 1) return null; // ciclo
      marca[a.id] = 1;
      let ini, ciclo = false;
      if (a.modo === 'tras' && a.pred.length) {
        let maxFin = -Infinity;
        for (let i = 0; i < a.pred.length; i++) {
          const p = idx[a.pred[i]];
          if (!p) continue;
          const r = visita(p);
          if (!r) { ciclo = true; continue; }
          if (r.fin > maxFin) maxFin = r.fin;
        }
        if (ciclo || maxFin === -Infinity) ini = fija(a);
        else ini = cal.sumar(maxFin, 1 + (a.desfase || 0));
      } else ini = fija(a);
      const hito = !(a.dur > 0);
      const fin = hito ? ini : cal.fin(ini, a.dur);
      const r = { ini: ini, fin: fin, hito: hito, ciclo: ciclo };
      por[a.id] = r; marca[a.id] = 2; orden.push(a.id);
      if (ciclo) avisos.push({ tipo: 'ciclo', act: a.id, texto: '"' + a.nombre + '" depende de sí misma a través de otras actividades. Se usó su fecha fija.' });
      return r;
    }
    doc.acts.forEach(visita);
    let gIni = Infinity, gFin = -Infinity;
    doc.acts.forEach(function (a) {
      const r = por[a.id];
      if (r.ini < gIni) gIni = r.ini;
      if (r.fin > gFin) gFin = r.fin;
      const dur = Math.max(1, a.dur || 0);
      let esperado;
      if (hoy < r.ini) esperado = 0;
      else if (hoy >= r.fin) esperado = 100;
      else esperado = Math.round((cal.contar(r.ini, hoy) / dur) * 100);
      r.esperado = U.clamp(esperado, 0, 100);
      if (a.avance >= 100) r.estado = 'terminada';
      else if (r.fin < hoy) r.estado = 'atrasada';
      else if (r.ini <= hoy) r.estado = 'en-curso';
      else r.estado = 'pendiente';
      r.atraso = r.estado === 'atrasada' ? cal.contar(r.fin + 1, hoy) : 0;
      r.riesgo = r.estado === 'en-curso' && (r.esperado - a.avance) > 25;
      r.peso = dur;
      const b = doc.base && doc.base.acts[a.id];
      r.base = b ? { ini: b[0], fin: b[1] } : null;
      r.desvio = b ? r.fin - b[1] : 0;
    });
    if (!doc.acts.length) { gIni = gFin = cal.sig(base0); }
    return { por: por, orden: orden, ini: gIni, fin: gFin, hoy: hoy, cal: cal, avisos: avisos };
  };

  M.resumen = function (doc, plan) {
    const r = { total: doc.acts.length, terminadas: 0, enCurso: 0, atrasadas: 0, pendientes: 0, riesgo: 0, avance: 0, esperado: 0, ini: plan.ini, fin: plan.fin, hitos: 0 };
    let pesos = 0, sa = 0, se = 0;
    doc.acts.forEach(function (a) {
      const p = plan.por[a.id];
      if (p.estado === 'terminada') r.terminadas++; else if (p.estado === 'en-curso') r.enCurso++;
      else if (p.estado === 'atrasada') r.atrasadas++; else r.pendientes++;
      if (p.riesgo) r.riesgo++;
      if (p.hito) r.hitos++;
      pesos += p.peso; sa += p.peso * a.avance; se += p.peso * p.esperado;
    });
    r.avance = pesos ? Math.round(sa / pesos) : 0;
    r.esperado = pesos ? Math.round(se / pesos) : 0;
    r.diasRestantes = plan.fin >= plan.hoy ? plan.cal.contar(plan.hoy, plan.fin) : 0;
    r.diasTotales = plan.cal.contar(plan.ini, plan.fin);
    r.semaforo = !r.total ? 'gris' : (r.atrasadas ? 'rojo' : ((r.riesgo || r.esperado - r.avance > 15) ? 'ambar' : 'verde'));
    return r;
  };

  /* Personas con dos actividades que se traslapan (sin contar hitos ni terminadas). */
  M.choques = function (doc, plan) {
    const por = new Map();
    doc.acts.forEach(function (a) {
      const p = plan.por[a.id];
      if (p.hito || p.estado === 'terminada') return;
      M.resps(a).forEach(function (r) {
        const k = U.norm(r);
        if (!por.has(k)) por.set(k, { nombre: r, lista: [] });
        por.get(k).lista.push({ a: a, p: p });
      });
    });
    const out = [];
    por.forEach(function (v) {
      const L = v.lista.sort(function (x, y) { return x.p.ini - y.p.ini; });
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        if (L[j].p.ini > L[i].p.fin) break;
        out.push({ resp: v.nombre, a: L[i].a.id, b: L[j].a.id, desde: Math.max(L[i].p.ini, L[j].p.ini), hasta: Math.min(L[i].p.fin, L[j].p.fin) });
      }
    });
    return out;
  };

  /* Agrupa lo que toca: atrasadas, hoy, próximos 7 días naturales. */
  M.agenda = function (doc, plan) {
    const g = { atrasadas: [], hoy: [], proximas: [], sinIniciar: [] };
    doc.acts.forEach(function (a) {
      const p = plan.por[a.id];
      if (p.estado === 'atrasada') g.atrasadas.push(a);
      else if (p.estado === 'en-curso') g.hoy.push(a);
      else if (p.estado === 'pendiente' && p.ini <= plan.hoy + 7) g.proximas.push(a);
    });
    const porIni = function (x, y) { return plan.por[x.id].ini - plan.por[y.id].ini; };
    g.atrasadas.sort(function (x, y) { return plan.por[x.id].fin - plan.por[y.id].fin; });
    g.hoy.sort(function (x, y) { return plan.por[x.id].fin - plan.por[y.id].fin; });
    g.proximas.sort(porIni);
    return g;
  };

  // ---------- operaciones ----------
  M.idLibre = function (doc) {
    let id;
    do { id = U.id(4); } while (doc.acts.some(function (a) { return a.id === id; }));
    return id;
  };
  M.nuevaAct = function (doc, datos) {
    datos = datos || {};
    const a = {
      id: M.idLibre(doc), nombre: datos.nombre || 'Nueva actividad', resp: datos.resp || '', fase: datos.fase || null,
      modo: datos.modo === 'tras' && datos.pred && datos.pred.length ? 'tras' : 'fecha',
      fecha: datos.fecha || null, pred: (datos.pred || []).slice(), desfase: datos.desfase || 0,
      dur: datos.dur == null ? 1 : datos.dur, avance: datos.avance || 0, notas: datos.notas || ''
    };
    if (a.modo === 'fecha' && !a.fecha) a.fecha = doc.inicio;
    if (datos.despuesDe != null) {
      const i = doc.acts.findIndex(function (x) { return x.id === datos.despuesDe; });
      doc.acts.splice(i < 0 ? doc.acts.length : i + 1, 0, a);
    } else doc.acts.push(a);
    return a;
  };
  M.quitarAct = function (doc, id, plan) {
    const i = doc.acts.findIndex(function (a) { return a.id === id; });
    if (i < 0) return;
    const quitada = doc.acts[i];
    doc.acts.splice(i, 1);
    doc.acts.forEach(function (a) {
      const k = a.pred.indexOf(id);
      if (k < 0) return;
      a.pred.splice(k, 1);
      // hereda las predecesoras de la quitada para no romper la cadena
      quitada.pred.forEach(function (p) { if (p !== a.id && a.pred.indexOf(p) < 0) a.pred.push(p); });
      if (!a.pred.length) { a.modo = 'fecha'; a.fecha = plan && plan.por[a.id] ? U.deDia(plan.por[a.id].ini) : (a.fecha || doc.inicio); }
    });
    if (doc.base) delete doc.base.acts[id];
  };
  M.duplicarAct = function (doc, id) {
    const a = M.act(doc, id);
    if (!a) return null;
    const c = U.copia(a);
    c.id = M.idLibre(doc); c.nombre = a.nombre + ' (copia)'; c.avance = 0;
    doc.acts.splice(doc.acts.indexOf(a) + 1, 0, c);
    return c;
  };
  M.moverAct = function (doc, id, delta) {
    const i = doc.acts.findIndex(function (a) { return a.id === id; });
    const j = i + delta;
    if (i < 0 || j < 0 || j >= doc.acts.length) return false;
    const a = doc.acts.splice(i, 1)[0];
    doc.acts.splice(j, 0, a);
    return true;
  };
  /* ¿Agregar pred como predecesora de id crearía un ciclo? */
  M.haceCiclo = function (doc, id, pred) {
    if (id === pred) return true;
    const idx = {};
    doc.acts.forEach(function (a) { idx[a.id] = a; });
    const vistos = new Set();
    const pila = [pred];
    while (pila.length) {
      const x = pila.pop();
      if (x === id) return true;
      if (vistos.has(x) || !idx[x]) continue;
      vistos.add(x);
      if (idx[x].modo === 'tras') idx[x].pred.forEach(function (p) { pila.push(p); });
    }
    return false;
  };
  M.nuevaFase = function (doc, nombre) {
    let id;
    do { id = U.id(3); } while (doc.fases.some(function (f) { return f.id === id; }));
    const f = { id: id, nombre: nombre || ('Fase ' + (doc.fases.length + 1)), color: doc.fases.length % M.N_COLORES };
    doc.fases.push(f);
    return f;
  };
  M.quitarFase = function (doc, id) {
    doc.fases = doc.fases.filter(function (f) { return f.id !== id; });
    doc.acts.forEach(function (a) { if (a.fase === id) a.fase = null; });
  };

  M.fijarBase = function (doc, plan) {
    const b = { fecha: U.deDia(plan.hoy), acts: {} };
    doc.acts.forEach(function (a) { const p = plan.por[a.id]; b.acts[a.id] = [p.ini, p.fin]; });
    doc.base = b;
  };

  /* Mueve todo el cronograma a una nueva fecha de inicio conservando las separaciones en días hábiles. */
  M.reprogramar = function (doc, nuevoInicio, opc) {
    opc = opc || {};
    const cal = CA.cal.crear(doc.cal);
    const viejo = cal.sig(U.aDia(doc.inicio)), nuevo = cal.sig(U.aDia(nuevoInicio));
    doc.acts.forEach(function (a) {
      if (a.modo === 'fecha') {
        const off = cal.distancia(viejo, U.aDia(a.fecha || doc.inicio));
        a.fecha = U.deDia(cal.sumar(nuevo, off));
      }
      if (opc.reiniciar) a.avance = 0;
    });
    doc.inicio = U.deDia(nuevo);
    if (opc.reiniciar) { doc.base = null; doc.bitacora = []; }
  };

  /* Registra un avance (del autor o llegado de un visor). */
  M.aplicarAvance = function (doc, e) {
    const a = M.act(doc, e.a);
    if (!a) return false;
    if (e.p != null) a.avance = U.clamp(Math.round(e.p), 0, 100);
    doc.bitacora.push({ t: e.t || Date.now(), q: U.recorta(e.q || '', 40), a: a.id, p: e.p == null ? null : a.avance, n: U.recorta(e.n || '', 240) });
    if (doc.bitacora.length > 300) doc.bitacora = doc.bitacora.slice(-300);
    return true;
  };

  /* Reporte de avance en texto, listo para pegar en un mensaje. */
  M.reporte = function (doc, plan) {
    const r = M.resumen(doc, plan), g = M.agenda(doc, plan);
    const L = [];
    L.push('*' + doc.titulo + '*');
    if (doc.org) L.push(doc.org);
    L.push('Corte: ' + U.fmt(plan.hoy, 'largo'));
    L.push('');
    L.push('Avance: ' + r.avance + ' % (esperado a hoy: ' + r.esperado + ' %)');
    L.push('Terminadas: ' + r.terminadas + ' de ' + r.total + ' · En curso: ' + r.enCurso + ' · Atrasadas: ' + r.atrasadas + ' · Pendientes: ' + r.pendientes);
    L.push('Periodo: ' + U.rango(plan.ini, plan.fin));
    const linea = function (a, extra) { return '• ' + a.nombre + (a.resp ? ' (' + a.resp + ')' : '') + ' · ' + extra; };
    if (g.atrasadas.length) {
      L.push(''); L.push('Atrasadas:');
      g.atrasadas.forEach(function (a) { const p = plan.por[a.id]; L.push(linea(a, 'venció el ' + U.fmt(p.fin, 'corto') + ', va en ' + a.avance + ' %')); });
    }
    if (g.hoy.length) {
      L.push(''); L.push('En curso:');
      g.hoy.forEach(function (a) { const p = plan.por[a.id]; L.push(linea(a, 'termina el ' + U.fmt(p.fin, 'corto') + ', va en ' + a.avance + ' %')); });
    }
    if (g.proximas.length) {
      L.push(''); L.push('Próximos 7 días:');
      g.proximas.forEach(function (a) { const p = plan.por[a.id]; L.push(linea(a, 'inicia el ' + U.fmt(p.ini, 'corto'))); });
    }
    return L.join('\n');
  };

  /* Texto de duración legible. */
  M.durTexto = function (doc, a) {
    if (!(a.dur > 0)) return 'Hito';
    return U.plural(a.dur, 'día', 'días') + (doc.cal.modo === 'naturales' ? '' : (a.dur === 1 ? ' hábil' : ' hábiles'));
  };
})();
