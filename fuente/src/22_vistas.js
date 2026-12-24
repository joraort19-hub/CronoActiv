/* CronoActiv · 22_vistas.js · las cuatro vistas: Hoy, Lista, Gantt y Calendario */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, M = CA.modelo, UI = CA.ui, e = U.esc, ico = UI.ico, app = CA.app;
  const V = (CA.vistas = {});

  function visible(a) {
    if (!app.filtroResp) return true;
    return M.resps(a).some(function (r) { return U.norm(r) === app.filtroResp; });
  }
  function filtroHTML() {
    const rs = M.responsables(app.doc);
    if (rs.length < 2) return '';
    return '<label class="filtro"><span>' + ico('persona') + 'Responsable</span><select class="campo" data-cambio="filtro-resp" aria-label="Filtrar por responsable"><option value="">Todos</option>' +
      rs.map(function (r) { return '<option value="' + e(U.norm(r)) + '"' + (U.norm(r) === app.filtroResp ? ' selected' : '') + '>' + e(r) + '</option>'; }).join('') + '</select></label>';
  }
  function meta(a, p) {
    const partes = [];
    if (a.resp) partes.push('<span class="m-resp">' + e(a.resp) + '</span>');
    partes.push('<span>' + (p.hito ? U.fmt(p.ini, 'dia') : U.rango(p.ini, p.fin)) + '</span>');
    partes.push('<span>' + e(M.durTexto(app.doc, a)) + '</span>');
    return partes.join('<i class="sep">·</i>');
  }
  function vacio(titulo, texto, botones) {
    return '<div class="vacio"><h3>' + e(titulo) + '</h3><p>' + e(texto) + '</p>' + (botones && !app.soloLectura() ? '<div class="vacio-acc"><button type="button" class="btn pri" data-acc="nueva-act">' + ico('mas') + '<span>Agregar actividad</span></button><button type="button" class="btn" data-acc="captura">' + ico('rayo') + '<span>Captura rápida</span></button></div>' : '') + '</div>';
  }
  function avisosHTML() {
    const out = [];
    app.plan.avisos.forEach(function (a) { out.push('<div class="franja alerta">' + ico('alerta') + '<p>' + e(a.texto) + '</p><button type="button" class="btn-txt" data-acc="act" data-id="' + a.act + '">Revisar</button></div>'); });
    const ch = M.choques(app.doc, app.plan);
    if (ch.length) {
      const porResp = {};
      ch.forEach(function (c) { (porResp[c.resp] = porResp[c.resp] || []).push(c); });
      const lineas = Object.keys(porResp).slice(0, 4).map(function (r) {
        const c = porResp[r][0], a = M.act(app.doc, c.a), b = M.act(app.doc, c.b);
        return '<li><b>' + e(r) + '</b>: «' + e(a.nombre) + '» y «' + e(b.nombre) + '» coinciden ' + (c.desde === c.hasta ? 'el ' + U.fmt(c.desde, 'corto') : 'del ' + U.rango(c.desde, c.hasta)) + (porResp[r].length > 1 ? ' (y ' + U.plural(porResp[r].length - 1, 'cruce más', 'cruces más') + ')' : '') + '</li>';
      });
      out.push('<details class="franja aviso-choque"><summary>' + ico('persona') + '<span>' + U.plural(Object.keys(porResp).length, 'persona tiene', 'personas tienen') + ' actividades al mismo tiempo</span></summary><ul>' + lineas.join('') + '</ul></details>');
    }
    return out.join('');
  }

  // ---------- Hoy ----------
  function tarjeta(a) {
    const p = app.plan.por[a.id], c = M.colorDe(app.doc, a), lect = app.soloLectura(), puedeAvance = !lect || !!(app.visor && app.visor.vivo && app.visor.ta && app.visor.acepta && app.visor.estado !== 'retirado');
    const extra = p.estado === 'atrasada' ? U.plural(p.atraso, 'día', 'días') : '';
    return '<article class="tarjeta ' + p.estado + '"><button type="button" class="t-toca" data-acc="act" data-id="' + a.id + '" aria-label="Abrir ' + e(a.nombre) + '">' +
      '<span class="t-marca" style="background:' + c.fuerte + '"></span><span class="t-cuerpo"><span class="t-nombre">' + (p.hito ? ico('bandera', 'mini') : '') + e(a.nombre) + '</span><span class="meta">' + meta(a, p) + '</span>' +
      '<span class="t-avance">' + UI.barra(a.avance, c.fuerte) + '<b>' + a.avance + ' %</b>' + UI.pildora(p.estado, extra) + '</span></span></button>' +
      (puedeAvance && a.avance < 100 ? '<button type="button" class="t-listo" data-acc="terminar" data-id="' + a.id + '" aria-label="Marcar «' + e(a.nombre) + '» como terminada" title="Marcar como terminada">' + ico('check') + '</button>' : '') + '</article>';
  }
  V.hoy = function () {
    const d = app.doc;
    if (!d.acts.length) return vacio('Aún no hay actividades', 'Agrega la primera o escribe varias de una vez con la captura rápida.', true);
    const g = M.agenda(d, app.plan);
    const sec = function (titulo, lista, clase, nota) {
      lista = lista.filter(visible);
      if (!lista.length) return '';
      return '<section class="grupo ' + clase + '"><h3>' + titulo + '<span class="cuenta">' + lista.length + '</span></h3>' + (nota ? '<p class="nota">' + nota + '</p>' : '') + '<div class="tarjetas">' + lista.map(tarjeta).join('') + '</div></section>';
    };
    let h = avisosHTML() + '<p class="fecha-hoy">' + e(U.fmt(app.plan.hoy, 'largo')) + (app.plan.cal.esHabil(app.plan.hoy) ? '' : ' · <span class="inh">día inhábil' + (app.plan.cal.festivo(app.plan.hoy) ? ': ' + e(app.plan.cal.festivo(app.plan.hoy)) : '') + '</span>') + '</p>';
    const cuerpo = sec('Atrasadas', g.atrasadas, 'g-atrasadas') + sec('En curso', g.hoy, 'g-curso') + sec('Próximos 7 días', g.proximas, 'g-proximas');
    if (cuerpo) return h + cuerpo;
    if (app.res.terminadas === app.res.total) return h + vacio('Todo terminado', 'Las ' + app.res.total + ' actividades están al 100 %. Puedes exportar el reporte final o reprogramar el cronograma para volver a usarlo.');
    const prox = d.acts.filter(function (a) { return app.plan.por[a.id].estado === 'pendiente'; }).sort(function (x, y) { return app.plan.por[x.id].ini - app.plan.por[y.id].ini; })[0];
    return h + vacio('Nada para hoy', prox ? 'Lo siguiente es «' + prox.nombre + '», que inicia el ' + U.fmt(app.plan.por[prox.id].ini, 'largo') + '.' : 'No hay actividades en curso ni próximas.');
  };

  // ---------- Lista ----------
  V.lista = function () {
    const d = app.doc;
    if (!d.acts.length) return vacio('Aún no hay actividades', 'Agrega la primera o escribe varias de una vez con la captura rápida.', true);
    let h = '<div class="barra-vista">' + filtroHTML() + '<span class="cuenta-txt">' + U.plural(d.acts.filter(visible).length, 'actividad', 'actividades') + '</span></div>';
    h += '<div class="lista" role="list"><div class="fila cab-lista" aria-hidden="true"><span>N.º</span><span>Actividad</span><span>Responsable</span><span>Fechas</span><span>Días</span><span>Avance</span><span>Estado</span></div>';
    M.filas(d).forEach(function (f) {
      if (f.tipo === 'fase') {
        const c = f.fase ? M.COLORES[f.fase.color % M.COLORES.length] : null;
        h += '<div class="fila-fase"' + (c ? ' style="--c:' + c.claro + ';--f:' + c.fuerte + '"' : '') + '><span class="punto"></span>' + e(f.fase ? f.fase.nombre : 'Sin fase') + '</div>';
        return;
      }
      const a = f.act;
      if (!visible(a)) return;
      const p = app.plan.por[a.id], c = M.colorDe(d, a);
      h += '<button type="button" class="fila ' + p.estado + '" role="listitem" data-acc="act" data-id="' + a.id + '"><span class="f-n">' + f.n + '</span>' +
        '<span class="f-nombre"><span class="f-tit">' + (p.hito ? ico('bandera', 'mini') : '') + e(a.nombre) + '</span>' + (a.notas ? '<small>' + e(a.notas) + '</small>' : '') + '</span>' +
        '<span class="f-resp">' + e(a.resp || '—') + '</span><span class="f-fechas">' + (p.hito ? U.fmt(p.ini) : U.rango(p.ini, p.fin)) + (p.desvio ? '<small class="' + (p.desvio > 0 ? 'mal' : 'bien') + '">' + (p.desvio > 0 ? '+' : '') + p.desvio + ' d contra el plan original</small>' : '') + '</span>' +
        '<span class="f-dur">' + (p.hito ? 'Hito' : a.dur) + '</span><span class="f-av">' + UI.barra(a.avance, c.fuerte) + '<b>' + a.avance + ' %</b></span><span class="f-est">' + UI.pildora(p.estado) + '</span></button>';
    });
    return h + '</div>';
  };

  // ---------- Gantt ----------
  const ZOOMS = [3, 5, 9, 16, 26, 40];
  const AF = 38, AFASE = 30, ACAB = 52;
  V.gantt = function () {
    const d = app.doc, p = app.plan;
    if (!d.acts.length) return vacio('Aún no hay actividades', 'El diagrama aparece en cuanto agregues la primera actividad.', true);
    const T0 = p.ini - 2, T1 = p.fin + 4, nd = T1 - T0 + 1;
    if (app.gz == null) {
      const ancho = Math.max(320, (document.getElementById('app') || document.body).clientWidth - 32);
      const libre = ancho - (ancho < 700 ? 132 : 290);
      app.gz = 9;
      for (let i = ZOOMS.length - 1; i >= 0; i--) if (nd * ZOOMS[i] <= libre) { app.gz = Math.max(9, ZOOMS[i]); break; }
      if (nd * 9 > libre * 3) app.gz = 5;
    }
    const dw = app.gz, W = nd * dw;
    const xd = function (dia) { return (dia - T0) * dw; };
    // cabecera
    let meses = '', dias = '', inh = '';
    let k = T0;
    while (k <= T1) {
      const pt = U.partes(k);
      const fin = Math.min(T1, U.dia(pt.m === 12 ? pt.a + 1 : pt.a, pt.m === 12 ? 1 : pt.m + 1, 1) - 1);
      const w = (fin - k + 1) * dw;
      meses += '<div class="g-mes" style="left:' + xd(k) + 'px;width:' + w + 'px"><span>' + (w > 96 ? U.MESES[pt.m - 1] + ' ' + pt.a : (w > 44 ? U.MES3[pt.m - 1] : '')) + '</span></div>';
      k = fin + 1;
    }
    let iniInh = null;
    for (let x = T0; x <= T1 + 1; x++) {
      const es = x <= T1 && !p.cal.esHabil(x);
      if (es && iniInh == null) iniInh = x;
      if (!es && iniInh != null) { inh += '<i class="g-inh" style="left:' + xd(iniInh) + 'px;width:' + (x - iniInh) * dw + 'px"></i>'; iniInh = null; }
      if (x > T1) break;
      const pt = U.partes(x);
      if (dw >= 16) dias += '<div class="g-dia' + (x === p.hoy ? ' es-hoy' : '') + (p.cal.esHabil(x) ? '' : ' inh') + '" style="left:' + xd(x) + 'px;width:' + dw + 'px"' + (p.cal.festivo(x) ? ' title="' + e(p.cal.festivo(x)) + '"' : '') + '><b>' + pt.d + '</b>' + (dw >= 26 ? '<small>' + U.DIA1[pt.dow] + '</small>' : '') + '</div>';
      else if (pt.dow === 1 && dw * 7 >= 22) dias += '<div class="g-dia sem" style="left:' + xd(x) + 'px;width:' + dw * 7 + 'px"><b>' + pt.d + '</b></div>';
    }
    // filas
    const filas = M.filas(d).filter(function (f) { return f.tipo === 'fase' || visible(f.act); });
    let izq = '', der = '', y = 0;
    const yDe = {};
    filas.forEach(function (f) {
      if (f.tipo === 'fase') {
        const c = f.fase ? M.COLORES[f.fase.color % M.COLORES.length] : null, st = c ? ' style="--c:' + c.claro + ';--f:' + c.fuerte + '"' : '';
        izq += '<div class="g-nombre fase"' + st + '><span class="punto"></span>' + e(f.fase ? f.fase.nombre : 'Sin fase') + '</div>';
        der += '<div class="g-fila fase"' + st + '></div>';
        y += AFASE;
        return;
      }
      const a = f.act, r = p.por[a.id], c = M.colorDe(d, a);
      yDe[a.id] = y + AF / 2;
      izq += '<button type="button" class="g-nombre ' + r.estado + '" data-acc="act" data-id="' + a.id + '" title="' + e(a.nombre) + '"><span class="g-num">' + f.n + '</span><span class="g-txt">' + e(a.nombre) + '</span></button>';
      let barra;
      const tit = e(a.nombre + ' · ' + (r.hito ? U.fmt(r.ini, 'dia') : U.rango(r.ini, r.fin)) + ' · ' + a.avance + ' %');
      if (r.hito) barra = '<button type="button" class="g-hito' + (a.avance >= 100 ? ' hecho' : '') + '" data-acc="act" data-id="' + a.id + '" style="left:' + (xd(r.ini) + dw / 2) + 'px;--f:' + c.fuerte + '" title="' + tit + '" aria-label="' + tit + '"></button>';
      else {
        const w = Math.max((r.fin - r.ini + 1) * dw, 4);
        barra = (r.base ? '<i class="g-base" style="left:' + xd(r.base.ini) + 'px;width:' + Math.max((r.base.fin - r.base.ini + 1) * dw, 3) + 'px"></i>' : '') +
          '<button type="button" class="g-barra ' + r.estado + '" data-acc="act" data-id="' + a.id + '" style="left:' + xd(r.ini) + 'px;width:' + w + 'px;--c:' + c.claro + ';--f:' + c.fuerte + '" title="' + tit + '" aria-label="' + tit + '"><i style="width:' + a.avance + '%"></i>' + (w >= 46 ? '<b>' + a.avance + ' %</b>' : '') + '</button>';
      }
      der += '<div class="g-fila">' + barra + '</div>';
      y += AF;
    });
    // flechas de dependencia
    let flechas = '';
    d.acts.forEach(function (a) {
      if (a.modo !== 'tras' || yDe[a.id] == null) return;
      const r = p.por[a.id];
      a.pred.forEach(function (pid) {
        if (yDe[pid] == null) return;
        const rp = p.por[pid];
        const x1 = xd(rp.fin + 1) - (rp.hito ? dw / 2 : 0), y1 = yDe[pid], x2 = xd(r.ini) + (r.hito ? dw / 2 - 7 : 0), y2 = yDe[a.id];
        const xm = Math.max(x1 + 5, Math.min(x2 - 7, x1 + 5));
        flechas += '<path d="M' + x1 + ' ' + y1 + 'H' + xm + 'V' + (y2 - (y2 > y1 ? 9 : -9)) + (x2 - 4 > xm ? 'Q' + xm + ' ' + y2 + ' ' + (xm + 6) + ' ' + y2 + 'H' + (x2 - 4) : 'V' + y2) + '"/>';
      });
    });
    const hoy = (p.hoy >= T0 && p.hoy <= T1) ? '<i class="g-hoy" style="left:' + (xd(p.hoy) + dw / 2) + 'px"></i>' : '';
    const zi = ZOOMS.indexOf(dw);
    const barra = '<div class="barra-vista">' + filtroHTML() + '<div class="zoom" role="group" aria-label="Escala del diagrama"><button type="button" class="btn-ico" data-acc="zoom" data-z="-1" aria-label="Ver más tiempo"' + (zi <= 0 ? ' disabled' : '') + '>' + ico('menos') + '</button><button type="button" class="btn-ico" data-acc="zoom" data-z="1" aria-label="Ver más detalle"' + (zi >= ZOOMS.length - 1 ? ' disabled' : '') + '>' + ico('mas') + '</button><button type="button" class="btn" data-acc="zoom" data-z="0">' + ico('ajustar') + '<span>Ajustar</span></button><button type="button" class="btn" data-acc="ir-hoy">' + ico('hoy') + '<span>Hoy</span></button></div></div>';
    return barra + '<div class="gantt" style="--af:' + AF + 'px;--afase:' + AFASE + 'px;--acab:' + ACAB + 'px"><div class="g-izq"><div class="g-esq">Actividad</div>' + izq + '</div>' +
      '<div class="g-der" tabindex="0" aria-label="Línea de tiempo; desplázala hacia los lados"><div class="g-lienzo" style="width:' + W + 'px"><div class="g-cab">' + meses + dias + '</div><div class="g-cuerpo" style="height:' + y + 'px">' + inh + '<svg class="g-dep" width="' + W + '" height="' + y + '" aria-hidden="true">' + flechas + '</svg>' + der + hoy + '</div></div></div></div>' +
      '<p class="leyenda"><span><i class="l-barra"></i>Avance sobre lo planeado</span><span><i class="l-hito"></i>Hito</span><span><i class="l-hoy"></i>Hoy</span>' + (p.cal.natural ? '' : '<span><i class="l-inh"></i>Día inhábil</span>') + (d.base ? '<span><i class="l-base"></i>Plan original del ' + U.fmt(d.base.fecha) + '</span>' : '') + '</p>';
  };
  V.centrarHoy = function (der) {
    const h = der.querySelector('.g-hoy');
    if (h) der.scrollLeft = Math.max(0, parseFloat(h.style.left) - der.clientWidth * 0.3);
  };
  app.acc.zoom = function (b) {
    const z = +b.dataset.z;
    if (z === 0) app.gz = null;
    else { const i = ZOOMS.indexOf(app.gz); app.gz = ZOOMS[U.clamp((i < 0 ? 2 : i) + z, 0, ZOOMS.length - 1)]; }
    app.pintar();
  };
  app.acc['ir-hoy'] = function () {
    const der = UI.$('.g-der');
    if (!der) return;
    if (der.querySelector('.g-hoy')) V.centrarHoy(der); else UI.aviso('Hoy queda fuera del periodo del cronograma.');
  };

  // ---------- Calendario ----------
  V.calendario = function () {
    const d = app.doc, p = app.plan;
    if (!d.acts.length) return vacio('Aún no hay actividades', 'El calendario se llena en cuanto agregues la primera actividad.', true);
    if (!app.mes) { const base = (p.hoy >= p.ini && p.hoy <= p.fin) ? p.hoy : p.ini, pt = U.partes(base); app.mes = { a: pt.a, m: pt.m }; }
    const a0 = app.mes.a, m0 = app.mes.m, d1 = U.dia(a0, m0, 1), dFin = U.dia(m0 === 12 ? a0 + 1 : a0, m0 === 12 ? 1 : m0 + 1, 1) - 1;
    const ini = d1 - ((U.dow(d1) + 6) % 7), fin = dFin + ((7 - U.dow(dFin)) % 7);
    const acts = d.acts.filter(visible);
    let h = '<div class="barra-vista">' + filtroHTML() + '<div class="mes-nav"><button type="button" class="btn-ico" data-acc="mes" data-m="-1" aria-label="Mes anterior">' + ico('atras') + '</button><h3 class="mes-tit">' + U.MESES[m0 - 1] + ' ' + a0 + '</h3><button type="button" class="btn-ico volteado" data-acc="mes" data-m="1" aria-label="Mes siguiente">' + ico('atras') + '</button><button type="button" class="btn" data-acc="mes" data-m="0">Hoy</button></div></div>';
    h += '<div class="cal"><div class="cal-sem">' + ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="cal-rejilla">';
    for (let x = ini; x <= fin; x++) {
      const pt = U.partes(x), habil = p.cal.esHabil(x), fest = p.cal.festivo(x);
      const delDia = acts.filter(function (a) { const r = p.por[a.id]; return x >= r.ini && x <= r.fin && (r.hito || habil); });
      h += '<button type="button" class="cal-dia' + (pt.m !== m0 ? ' fuera' : '') + (habil ? '' : ' inh') + (x === p.hoy ? ' es-hoy' : '') + (delDia.length ? ' con' : '') + '" data-acc="dia" data-d="' + x + '" aria-label="' + e(U.fmt(x, 'largo') + (fest ? ', ' + fest : '') + ', ' + U.plural(delDia.length, 'actividad', 'actividades')) + '"><span class="cal-num">' + pt.d + '</span>' +
        (fest ? '<small class="cal-fest">' + e(fest) + '</small>' : '') + '<span class="cal-acts">' +
        delDia.slice(0, 3).map(function (a) { const c = M.colorDe(d, a), r = p.por[a.id]; return '<i class="' + r.estado + (r.hito ? ' hito' : '') + '" style="--c:' + c.claro + ';--f:' + c.fuerte + '">' + e(a.nombre) + '</i>'; }).join('') +
        (delDia.length > 3 ? '<em>+' + (delDia.length - 3) + '</em>' : '') + '</span></button>';
    }
    return h + '</div></div>';
  };
  app.acc.mes = function (b) {
    const m = +b.dataset.m;
    if (m === 0) { const pt = U.partes(app.plan.hoy); app.mes = { a: pt.a, m: pt.m }; }
    else { let mm = app.mes.m + m, aa = app.mes.a; if (mm < 1) { mm = 12; aa--; } if (mm > 12) { mm = 1; aa++; } app.mes = { a: aa, m: mm }; }
    app.pintar();
  };
  app.acc.dia = function (b) {
    const x = +b.dataset.d, p = app.plan, habil = p.cal.esHabil(x);
    const lista = app.doc.acts.filter(visible).filter(function (a) { const r = p.por[a.id]; return x >= r.ini && x <= r.fin && (r.hito || habil); });
    const fest = p.cal.festivo(x);
    UI.hoja({ titulo: U.fmt(x, 'largo'), html: (fest ? '<p class="nota">' + ico('bandera', 'mini') + ' ' + e(fest) + ' (día inhábil)</p>' : (!habil ? '<p class="nota">Día inhábil</p>' : '')) +
      (lista.length ? '<div class="tarjetas">' + lista.map(tarjeta).join('') + '</div>' : '<p class="parrafo">No hay actividades este día.</p>') });
  };
})();
