/* CronoActiv · 14_pintor.js · dibujo del Gantt sobre un "pintor" abstracto (lienzo o PDF) */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, M = CA.modelo;
  const G = (CA.gantt = {});

  G.TEMA = {
    crema: { papel: '#FBF6E9', tinta: '#1F3442', tenue: '#5A6F7C', linea: '#E2D8C2', inhabil: '#F1E9D6', primario: '#16587B', acento: '#F4874B', base: '#9FB3BF', blanco: '#FFFFFF' },
    blanco: { papel: '#FFFFFF', tinta: '#1F3442', tenue: '#5A6F7C', linea: '#DDD8CC', inhabil: '#F3F1EC', primario: '#16587B', acento: '#F4874B', base: '#9FB3BF', blanco: '#FFFFFF' }
  };

  /* Recorta un texto con puntos suspensivos para que quepa en maxW. */
  G.cortar = function (p, s, maxW, tam, negrita) {
    s = String(s == null ? '' : s);
    if (maxW <= 0) return '';
    if (p.ancho(s, tam, negrita) <= maxW) return s;
    const pts = '...';
    let lo = 0, hi = s.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (p.ancho(s.slice(0, mid).trimEnd() + pts, tam, negrita) <= maxW) lo = mid; else hi = mid - 1;
    }
    return lo > 0 ? s.slice(0, lo).trimEnd() + pts : '';
  };

  G.altoCab = function (tam) { return tam * 3.3; };

  /* Dibuja cabecera de tiempo + filas en caja {x,y,w}. filas = trozo de M.filas(doc). Devuelve el alto usado. */
  G.pintar = function (p, doc, plan, caja, filas, opc) {
    opc = opc || {};
    const t = opc.tema || G.TEMA.crema, tam = opc.tam || 8, af = opc.altoFila || tam * 2;
    const x0 = caja.x, y0 = caja.y, W = caja.w;
    // columna de nombres
    let colN = W * 0.24;
    filas.forEach(function (f) {
      if (f.tipo !== 'act') return;
      const w = p.ancho(f.n + '. ' + f.act.nombre, tam, false) + tam * 1.4;
      if (w > colN) colN = w;
    });
    colN = Math.min(colN, W * (opc.maxNombre || 0.36));
    const xt = x0 + colN, Wt = W - colN;
    const D = plan.fin - plan.ini + 1, mar = Math.max(1, Math.round(D * 0.02));
    const T0 = plan.ini - mar, T1 = plan.fin + mar, nd = T1 - T0 + 1, dw = Wt / nd;
    const xd = function (dia) { return xt + (dia - T0) * dw; };
    const hc = G.altoCab(tam), alto = hc + filas.length * af;
    const yf = y0 + hc;

    // fondo de la zona de tiempo y días inhábiles
    p.rect(xt, y0, Wt, alto, { relleno: t.blanco === t.papel ? '#FCFBF8' : '#FFFDF6' });
    if (dw >= 1.6 && !plan.cal.natural) {
      let ini = null;
      for (let d = T0; d <= T1 + 1; d++) {
        const inh = d <= T1 && !plan.cal.esHabil(d);
        if (inh && ini == null) ini = d;
        if (!inh && ini != null) { p.rect(xd(ini), yf, (d - ini) * dw, alto - hc, { relleno: t.inhabil }); ini = null; }
      }
    }
    // cabecera: meses
    p.rect(x0, y0, W, hc, { relleno: t.primario });
    p.texto('Actividad', x0 + tam * 0.6, y0 + hc * 0.62, { tam: tam, negrita: true, color: '#FFFFFF' });
    let d = T0;
    while (d <= T1) {
      const pt = U.partes(d);
      const finMes = Math.min(T1, U.dia(pt.m === 12 ? pt.a + 1 : pt.a, pt.m === 12 ? 1 : pt.m + 1, 1) - 1);
      const xa = xd(d), wm = (finMes - d + 1) * dw;
      if (d > T0) p.linea(xa, y0, xa, y0 + alto, '#FFFFFF', 0.6, false, y0 + hc), p.linea(xa, yf, xa, y0 + alto, t.linea, 0.6);
      const et = G.cortar(p, U.MESES[pt.m - 1] + ' ' + pt.a, wm - tam * 0.6, tam, true) || G.cortar(p, U.MES3[pt.m - 1], wm - 2, tam, true);
      if (et) p.texto(et, xa + tam * 0.3, y0 + hc * 0.42, { tam: tam, negrita: true, color: '#FFFFFF' });
      d = finMes + 1;
    }
    // cabecera: días o semanas
    const ty = y0 + hc * 0.84, ts = tam * 0.82;
    if (dw >= ts * 1.35) {
      for (let k = T0; k <= T1; k++) p.texto(String(U.partes(k).d), xd(k) + dw / 2, ty, { tam: ts, color: '#DCEAF2', alin: 'centro' });
    } else if (dw * 7 >= ts * 1.9) {
      for (let k = T0; k <= T1; k++) if (U.dow(k) === 1) {
        p.texto(String(U.partes(k).d), xd(k) + 1.5, ty, { tam: ts, color: '#DCEAF2' });
        p.linea(xd(k), yf, xd(k), y0 + alto, t.linea, 0.35);
      }
    }
    // filas
    filas.forEach(function (f, i) {
      const y = yf + i * af, yc = y + af / 2;
      if (f.tipo === 'fase') {
        const c = f.fase ? M.COLORES[f.fase.color % M.COLORES.length] : { claro: t.inhabil };
        p.rect(x0, y, W, af, { relleno: c.claro });
        p.texto(G.cortar(p, f.fase ? f.fase.nombre : 'Sin fase', W - tam * 1.2, tam, true), x0 + tam * 0.6, yc + tam * 0.34, { tam: tam, negrita: true, color: t.tinta });
        return;
      }
      const a = f.act, r = plan.por[a.id], c = M.colorDe(doc, a);
      p.linea(x0, y + af, x0 + W, y + af, t.linea, 0.4);
      p.texto(G.cortar(p, f.n + '. ' + a.nombre, colN - tam * 1.2, tam, false), x0 + tam * 0.6, yc + tam * 0.34, { tam: tam, color: t.tinta });
      if (r.base && !r.hito) p.rect(xd(r.base.ini), y + af * 0.76, (r.base.fin - r.base.ini + 1) * dw, af * 0.12, { relleno: t.base });
      if (r.hito) { p.rombo(xd(r.ini) + dw / 2, yc, Math.min(af * 0.3, Math.max(dw * 0.6, tam * 0.5)), a.avance >= 100 ? M.COLOR_ESTADO.terminada : c.fuerte); return; }
      const bx = xd(r.ini), bw = Math.max((r.fin - r.ini + 1) * dw, 1.5), bh = af * 0.52, by = yc - bh / 2, rad = Math.min(bh * 0.3, bw / 2);
      p.rect(bx, by, bw, bh, { relleno: c.claro, radio: rad });
      if (a.avance > 0) p.rect(bx, by, Math.max(bw * a.avance / 100, Math.min(bw, rad * 2)), bh, { relleno: c.fuerte, radio: rad });
      if (r.estado === 'atrasada') p.rect(bx, by, bw, bh, { trazo: M.COLOR_ESTADO.atrasada, grosor: 1, radio: rad });
      const et = a.avance + ' %', we = p.ancho(et, ts, false);
      if (bx + bw + we + tam * 0.6 < x0 + W) p.texto(et, bx + bw + tam * 0.35, yc + ts * 0.34, { tam: ts, color: r.estado === 'atrasada' ? M.COLOR_ESTADO.atrasada : t.tenue });
    });
    // línea de hoy: se resalta su número en la cabecera (o un punto si no hay números)
    if (opc.hoy !== false && plan.hoy >= T0 && plan.hoy <= T1) {
      const xh = xd(plan.hoy) + dw / 2;
      p.linea(xh, yf, xh, y0 + alto, t.acento, 1.1);
      if (dw >= ts * 1.35) {
        const wp = Math.min(Math.max(dw, ts * 1.5), ts * 2.4);
        p.rect(xh - wp / 2, ty - ts * 0.92, wp, ts * 1.25, { relleno: t.acento, radio: ts * 0.3 });
        p.texto(String(U.partes(plan.hoy).d), xh, ty, { tam: ts, negrita: true, color: '#FFFFFF', alin: 'centro' });
      } else p.rombo(xh, yf, tam * 0.36, t.acento);
    }
    p.rect(x0, y0, W, alto, { trazo: t.linea, grosor: 0.6 });
    p.linea(xt, yf, xt, y0 + alto, t.linea, 0.6);
    return alto;
  };

  /* Pintor para jsPDF (unidades en puntos). */
  G.pintorPDF = function (pdf) {
    const fuente = function (tam, negrita) { pdf.setFont('helvetica', negrita ? 'bold' : 'normal'); pdf.setFontSize(tam); };
    return {
      rect: function (x, y, w, h, o) {
        o = o || {};
        if (w <= 0 || h <= 0) return;
        if (o.relleno) pdf.setFillColor(o.relleno);
        if (o.trazo) { pdf.setDrawColor(o.trazo); pdf.setLineWidth(o.grosor || 0.5); }
        const estilo = o.relleno && o.trazo ? 'FD' : (o.relleno ? 'F' : 'S');
        if (o.radio > 0.2) pdf.roundedRect(x, y, w, h, o.radio, o.radio, estilo); else pdf.rect(x, y, w, h, estilo);
      },
      linea: function (x1, y1, x2, y2, color, grosor, _p, hasta) { pdf.setDrawColor(color); pdf.setLineWidth(grosor || 0.5); pdf.line(x1, y1, x2, hasta == null ? y2 : hasta); },
      texto: function (s, x, y, o) {
        o = o || {};
        s = U.latin1(s);
        if (!s) return;
        fuente(o.tam || 8, o.negrita); pdf.setTextColor(o.color || '#000000');
        pdf.text(s, x, y, { align: o.alin === 'centro' ? 'center' : (o.alin === 'der' ? 'right' : 'left') });
      },
      ancho: function (s, tam, negrita) { fuente(tam, negrita); return pdf.getTextWidth(U.latin1(s)); },
      rombo: function (cx, cy, r, color) { pdf.setFillColor(color); pdf.lines([[r, -r], [r, r], [-r, r], [-r, -r]], cx - r, cy, [1, 1], 'F', true); }
    };
  };

  /* Pintor para un lienzo 2D (unidades lógicas; el contexto ya viene escalado). */
  G.pintorLienzo = function (g, familia) {
    familia = familia || 'Figtree, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const fuente = function (tam, negrita) { g.font = (negrita ? '700 ' : '500 ') + tam + 'px ' + familia; };
    const ruta = function (x, y, w, h, r) {
      g.beginPath();
      if (r > 0.2 && g.roundRect) g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else g.rect(x, y, w, h);
    };
    return {
      rect: function (x, y, w, h, o) {
        o = o || {};
        if (w <= 0 || h <= 0) return;
        ruta(x, y, w, h, o.radio || 0);
        if (o.relleno) { g.fillStyle = o.relleno; g.fill(); }
        if (o.trazo) { g.strokeStyle = o.trazo; g.lineWidth = o.grosor || 0.5; g.stroke(); }
      },
      linea: function (x1, y1, x2, y2, color, grosor, _p, hasta) { g.strokeStyle = color; g.lineWidth = grosor || 0.5; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, hasta == null ? y2 : hasta); g.stroke(); },
      texto: function (s, x, y, o) {
        o = o || {};
        fuente(o.tam || 8, o.negrita); g.fillStyle = o.color || '#000';
        g.textAlign = o.alin === 'centro' ? 'center' : (o.alin === 'der' ? 'right' : 'left'); g.textBaseline = 'alphabetic';
        g.fillText(String(s), x, y);
      },
      ancho: function (s, tam, negrita) { fuente(tam, negrita); return g.measureText(String(s)).width; },
      rombo: function (cx, cy, r, color) { g.fillStyle = color; g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.closePath(); g.fill(); }
    };
  };
})();
