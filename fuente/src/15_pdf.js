/* CronoActiv · 15_pdf.js · PDF carta u oficio con membrete, tabla, Gantt, firmas y QR de verificación */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, E = CA.exp, M = CA.modelo, G = CA.gantt;
  const MM = 72 / 25.4;

  function crear(papel, horizontal) {
    const J = globalThis.jspdf && globalThis.jspdf.jsPDF;
    if (!J) throw new Error('No se cargó el generador de PDF.');
    const p = E.PAPEL[papel] || E.PAPEL.carta;
    const w = p.mm[0] * MM, h = p.mm[1] * MM;
    return new J({ unit: 'pt', format: horizontal ? [h, w] : [w, h], orientation: horizontal ? 'landscape' : 'portrait', compress: true, putOnlyUsedFonts: true });
  }
  function qrEn(pdf, m, x, y, lado) {
    const margen = 2, t = m.n + margen * 2, mod = lado / t;
    pdf.setFillColor('#FFFFFF'); pdf.rect(x, y, lado, lado, 'F');
    pdf.setFillColor('#101820');
    for (let f = 0; f < m.n; f++) {
      let c = 0;
      while (c < m.n) {
        if (!m.oscuro(f, c)) { c++; continue; }
        let k = c;
        while (k < m.n && m.oscuro(f, k)) k++;
        pdf.rect(x + (c + margen) * mod, y + (f + margen) * mod, (k - c) * mod + 0.05, mod + 0.05, 'F');
        c = k;
      }
    }
  }

  /* Construye el marco común (fondo, membrete, pie) y devuelve ayudas de maquetación. */
  function lienzo(doc, opc) {
    const pdf = crear(opc.papel, opc.horizontal);
    const t = opc.crema === false ? G.TEMA.blanco : G.TEMA.crema;
    const p = G.pintorPDF(pdf);
    const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight();
    const mar = 34, mb = doc.membrete;
    let logo = null;
    const im = E.imagen(mb.logo);
    if (im) logo = im;
    const lineas = mb.lineas.map(function (l) { return U.latin1(l); });
    const hayEnc = !!(logo || lineas.some(Boolean));
    const arriba = hayEnc ? mar + 50 : mar, abajo = H - mar - 14;
    const fondo = function () { if (t.papel !== '#FFFFFF') { pdf.setFillColor(t.papel); pdf.rect(0, 0, W, H, 'F'); } };
    fondo();
    const L = { pdf: pdf, p: p, t: t, W: W, H: H, mar: mar, x: mar, w: W - mar * 2, arriba: arriba, abajo: abajo, y: arriba };
    L.nueva = function () { pdf.addPage(); fondo(); L.y = arriba; };
    L.cabe = function (h) { return L.y + h <= abajo; };
    L.cerrar = function (pieExtra) {
      const n = pdf.getNumberOfPages();
      for (let i = 1; i <= n; i++) {
        pdf.setPage(i);
        if (hayEnc) {
          let tx = mar;
          if (logo) {
            const ah = 40, aw = Math.min(ah * logo.w / logo.h, 120), hh = aw * logo.h / logo.w;
            try { pdf.addImage(mb.logo, logo.tipo === 'png' ? 'PNG' : 'JPEG', mar, mar + (40 - hh) / 2, aw, hh, 'logo', 'FAST'); tx = mar + aw + 10; } catch (e) { /* imagen no admitida */ }
          }
          const anchoTx = W - mar - tx;
          let ty = mar + (lineas.filter(Boolean).length >= 3 ? 11 : 15);
          lineas.forEach(function (l, k) {
            if (!l) return;
            const tam = k === 0 ? 11 : 8.5;
            p.texto(G.cortar(p, l, anchoTx, tam, k === 0), tx, ty, { tam: tam, negrita: k === 0, color: k === 0 ? t.primario : t.tenue });
            ty += k === 0 ? 12.5 : 10.5;
          });
          p.linea(mar, mar + 44, W - mar, mar + 44, t.primario, 0.9);
        }
        const yp = H - mar + 2;
        p.linea(mar, yp - 10, W - mar, yp - 10, t.linea, 0.5);
        const der = (pieExtra ? pieExtra + '  ·  ' : '') + 'Página ' + i + ' de ' + n;
        p.texto(der, W - mar, yp, { tam: 7, color: t.tenue, alin: 'der' });
        const libre = W - mar * 2 - p.ancho(der, 7, false) - 12;
        if (mb.pie) p.texto(G.cortar(p, U.latin1(mb.pie), libre, 7, false), mar, yp, { tam: 7, color: t.tenue });
      }
    };
    /* Párrafo con salto de línea automático. Devuelve el alto usado. */
    L.parrafo = function (s, x, y, ancho, o) {
      o = o || {};
      const tam = o.tam || 9;
      pdf.setFont('helvetica', o.negrita ? 'bold' : 'normal'); pdf.setFontSize(tam);
      let ls = pdf.splitTextToSize(U.latin1(s), ancho);
      if (o.max && ls.length > o.max) { ls = ls.slice(0, o.max); ls[o.max - 1] = G.cortar(p, ls[o.max - 1] + ' ...', ancho, tam, o.negrita); }
      ls.forEach(function (l, i) { p.texto(G.cortar(p, l, ancho, tam, o.negrita), o.alin === 'centro' ? x + ancho / 2 : x, y + i * tam * 1.22, { tam: tam, negrita: o.negrita, color: o.color || t.tinta, alin: o.alin }); });
      return ls.length * tam * 1.22;
    };
    L.lineasDe = function (s, ancho, tam, negrita, max) {
      pdf.setFont('helvetica', negrita ? 'bold' : 'normal'); pdf.setFontSize(tam);
      const ls = pdf.splitTextToSize(U.latin1(s), ancho);
      return max ? Math.min(ls.length, max) : ls.length;
    };
    return L;
  }

  /* opc: { papel, horizontal, tabla, gantt, firmas, crema, qr:{matriz, leyenda}, version } */
  E.pdf = function (doc, plan, opc) {
    opc = Object.assign({ papel: 'carta', horizontal: true, tabla: true, gantt: true, firmas: true, crema: true }, opc || {});
    const L = lienzo(doc, opc), pdf = L.pdf, p = L.p, t = L.t;
    const r = M.resumen(doc, plan);
    pdf.setProperties({ title: U.latin1(doc.titulo), subject: 'Cronograma de actividades', creator: 'CronoActiv ' + CA.VERSION });

    // ---- bloque de título ----
    // El QR necesita módulos de al menos 0.42 mm para leerse impreso: si no cabe junto al título, va al final.
    const necesita = opc.qr && opc.qr.matriz ? E.ladoQR(opc.qr.matriz) : 0;
    const ladoQR = necesita && necesita <= 100 ? necesita : 0;
    const qrFinal = necesita > 100 && necesita <= 215;
    const anchoTit = L.w - (ladoQR ? ladoQR + 16 : 0);
    let y = L.y + 16;
    y += L.parrafo(doc.titulo, L.x, y, anchoTit, { tam: 17, negrita: true, color: t.primario, max: 2 }) - 4;
    if (doc.org) y += L.parrafo(doc.org, L.x, y + 8, anchoTit, { tam: 10, color: t.tenue, max: 1 }) + 4;
    if (doc.descripcion) y += L.parrafo(doc.descripcion, L.x, y + 7, anchoTit, { tam: 8.5, max: 3 }) + 4;
    y += 12;
    const datos = [['Periodo', U.rango(plan.ini, plan.fin)], ['Avance', r.avance + ' % (esperado ' + r.esperado + ' %)'], ['Actividades', String(r.total)], ['Terminadas', String(r.terminadas)], ['Atrasadas', String(r.atrasadas)], ['Corte', U.fmt(plan.hoy)]];
    let dx = L.x;
    datos.forEach(function (d) {
      const we = p.ancho(d[0] + ':', 8, true) + 3.5;
      const w = we + p.ancho(d[1], 8, false) + 16;
      if (dx + w - 16 > L.x + anchoTit) { dx = L.x; y += 11; }
      const rojo = d[0] === 'Atrasadas' && r.atrasadas;
      p.texto(d[0] + ':', dx, y, { tam: 8, negrita: true, color: rojo ? M.COLOR_ESTADO.atrasada : t.tenue });
      p.texto(d[1], dx + we, y, { tam: 8, negrita: rojo, color: rojo ? M.COLOR_ESTADO.atrasada : t.tinta });
      dx += w;
    });
    y += 8;
    p.rect(L.x, y, anchoTit, 5, { relleno: t.linea, radio: 2.5 });
    if (r.avance > 0) p.rect(L.x, y, Math.max(anchoTit * r.avance / 100, 5), 5, { relleno: M.COLOR_ESTADO.terminada, radio: 2.5 });
    const xe = L.x + anchoTit * r.esperado / 100;
    p.linea(xe, y - 2, xe, y + 7, t.acento, 1.2);
    y += 14;
    if (ladoQR) {
      const qx = L.x + L.w - ladoQR, qy = L.y + 2;
      qrEn(pdf, opc.qr.matriz, qx, qy, ladoQR);
      p.rect(qx, qy, ladoQR, ladoQR, { trazo: t.linea, grosor: 0.5 });
      const ley = pdf.splitTextToSize(U.latin1(opc.qr.leyenda || 'Escanea para abrir este cronograma'), ladoQR + 12).slice(0, 2);
      ley.forEach(function (l, i) { p.texto(l, qx + ladoQR / 2, qy + ladoQR + 8 + i * 7.5, { tam: 6.2, color: t.tenue, alin: 'centro' }); });
      y = Math.max(y, qy + ladoQR + 8 + ley.length * 7.5 + 4);
    }
    L.y = y;

    // ---- tabla ----
    if (opc.tabla && doc.acts.length) {
      const fijos = { n: 22, ini: 58, fin: 58, dias: 34, av: 66, est: 56 };
      const flex = L.w - fijos.n - fijos.ini - fijos.fin - fijos.dias - fijos.av - fijos.est;
      const wAct = flex * 0.64, wResp = flex * 0.36;
      const cols = [fijos.n, wAct, wResp, fijos.ini, fijos.fin, fijos.dias, fijos.av, fijos.est];
      const xs = [];
      cols.reduce(function (acc, w) { xs.push(acc); return acc + w; }, L.x);
      const cab = ['N.º', 'Actividad', 'Responsable', 'Inicio', 'Fin', 'Días', 'Avance', 'Estado'];
      const tam = 8.3, il = tam * 1.2, pad = 4;
      const cabecera = function () {
        p.rect(L.x, L.y, L.w, 17, { relleno: t.primario });
        cab.forEach(function (c, i) { const centro = i !== 1 && i !== 2; p.texto(c, centro ? xs[i] + cols[i] / 2 : xs[i] + pad, L.y + 11.5, { tam: tam, negrita: true, color: '#FFFFFF', alin: centro ? 'centro' : 'izq' }); });
        L.y += 17;
      };
      cabecera();
      M.filas(doc).forEach(function (f) {
        if (f.tipo === 'fase') {
          if (!L.cabe(15 + 22)) { L.nueva(); cabecera(); }
          const c = f.fase ? M.COLORES[f.fase.color % M.COLORES.length].claro : t.inhabil;
          p.rect(L.x, L.y, L.w, 15, { relleno: c });
          p.texto(G.cortar(p, f.fase ? f.fase.nombre : 'Sin fase', L.w - 10, tam, true), L.x + pad, L.y + 10.3, { tam: tam, negrita: true, color: t.tinta });
          L.y += 15;
          return;
        }
        const a = f.act, pl = plan.por[a.id];
        const nN = L.lineasDe(a.nombre, wAct - pad * 2, tam, false, 3), nR = a.resp ? L.lineasDe(a.resp, wResp - pad * 2, tam, false, 2) : 0;
        const hNota = a.notas ? 9.4 : 0;
        const h = Math.max(nN * il + hNota, nR * il, il) + 7.5;
        if (!L.cabe(h)) { L.nueva(); cabecera(); }
        const y0 = L.y, yb = y0 + 3.5 + tam * 0.86;
        p.texto(String(f.n), xs[0] + cols[0] / 2, yb, { tam: tam, color: t.tenue, alin: 'centro' });
        L.parrafo(a.nombre, xs[1] + pad, yb, wAct - pad * 2, { tam: tam, max: 3 });
        if (a.notas) p.texto(G.cortar(p, U.latin1(a.notas), wAct - pad * 2, 6.8, false), xs[1] + pad, yb + (nN - 1) * il + 9.2, { tam: 6.8, color: t.tenue });
        if (a.resp) L.parrafo(a.resp, xs[2] + pad, yb, wResp - pad * 2, { tam: tam, max: 2 });
        const ym = y0 + h / 2 + tam * 0.34;
        p.texto(U.fmt(pl.ini), xs[3] + cols[3] / 2, ym, { tam: tam, alin: 'centro', color: t.tinta });
        p.texto(pl.hito ? '' : U.fmt(pl.fin), xs[4] + cols[4] / 2, ym, { tam: tam, alin: 'centro', color: t.tinta });
        p.texto(pl.hito ? 'Hito' : String(a.dur), xs[5] + cols[5] / 2, ym, { tam: tam, alin: 'centro', color: t.tinta });
        const bx = xs[6] + 6, bw = 26, byy = y0 + h / 2 - 2.5;
        p.rect(bx, byy, bw, 5, { relleno: t.linea, radio: 2.5 });
        if (a.avance > 0) p.rect(bx, byy, Math.max(bw * a.avance / 100, 5), 5, { relleno: M.COLOR_ESTADO.terminada, radio: 2.5 });
        p.texto(a.avance + ' %', xs[6] + cols[6] - 5, ym, { tam: tam, alin: 'der', color: t.tinta });
        p.texto(M.ESTADOS[pl.estado], xs[7] + cols[7] / 2, ym, { tam: tam, negrita: true, alin: 'centro', color: M.COLOR_ESTADO[pl.estado] });
        L.y += h;
        p.linea(L.x, L.y, L.x + L.w, L.y, t.linea, 0.5);
      });
      L.y += 9;
      const nota = doc.cal.modo === 'naturales' ? 'Duraciones en días naturales.' : 'Duraciones en días hábiles' + (doc.cal.festivosMX ? '; se descuentan los días de descanso obligatorio del artículo 74 de la Ley Federal del Trabajo' : '') + (doc.cal.extra.length ? ' y ' + U.plural(doc.cal.extra.length, 'día inhábil propio', 'días inhábiles propios') : '') + '.';
      if (L.cabe(9)) { p.texto(G.cortar(p, nota, L.w, 6.8, false), L.x, L.y, { tam: 6.8, color: t.tenue }); L.y += 10; }
    }

    // ---- Gantt ----
    if (opc.gantt && doc.acts.length) {
      const filas = M.filas(doc), tam = 7.6, af = 15.5, hc = G.altoCab(tam);
      let i = 0, primera = true;
      while (i < filas.length) {
        const minimo = hc + af * Math.min(6, filas.length - i) + 26;
        if (!primera || opc.tabla || !L.cabe(minimo)) L.nueva();
        p.texto('Diagrama de Gantt' + (i > 0 ? ' (continúa)' : ''), L.x, L.y + 11, { tam: 11, negrita: true, color: t.primario });
        L.y += 18;
        const caben = Math.max(1, Math.floor((L.abajo - L.y - hc - 14) / af));
        const trozo = filas.slice(i, i + caben);
        const alto = G.pintar(p, doc, plan, { x: L.x, y: L.y, w: L.w }, trozo, { tema: t, tam: tam, altoFila: af });
        L.y += alto + 9;
        i += trozo.length; primera = false;
        if (i >= filas.length) {
          let lx = L.x;
          const ley = function (dib, texto) { dib(lx, L.y - 5); lx += 14; p.texto(texto, lx, L.y, { tam: 6.8, color: t.tenue }); lx += p.ancho(texto, 6.8, false) + 14; };
          if (L.cabe(8)) {
            ley(function (x, yy) { p.rect(x, yy, 10, 5, { relleno: M.COLORES[0].claro, radio: 1.5 }); p.rect(x, yy, 5, 5, { relleno: M.COLORES[0].fuerte, radio: 1.5 }); }, 'Avance sobre lo planeado');
            ley(function (x, yy) { p.rombo(x + 5, yy + 2.5, 3.2, M.COLORES[0].fuerte); }, 'Hito');
            ley(function (x, yy) { p.linea(x + 5, yy - 2, x + 5, yy + 7, t.acento, 1.1); }, 'Hoy');
            if (!plan.cal.natural) ley(function (x, yy) { p.rect(x, yy, 10, 5, { relleno: t.inhabil, trazo: t.linea, grosor: 0.3 }); }, 'Día inhábil');
            if (doc.base) ley(function (x, yy) { p.rect(x, yy + 1.5, 10, 2, { relleno: t.base }); }, 'Plan original (' + U.fmt(doc.base.fecha) + ')');
            L.y += 12;
          }
        }
      }
    }

    // ---- firmas ----
    const firmas = doc.membrete.firmas.filter(function (f) { return f.nombre || f.cargo || f.rol; });
    if (opc.firmas && firmas.length) {
      const hF = 84;
      if (!L.cabe(hF)) L.nueva();
      const an = L.w / firmas.length, y0 = Math.max(L.y + 8, Math.min(L.abajo - hF, L.y + 26));
      firmas.forEach(function (f, i) {
        const cx = L.x + an * i + an / 2, wl = Math.min(an - 26, 190);
        if (f.rol) p.texto(G.cortar(p, f.rol, an - 16, 8, false), cx, y0 + 8, { tam: 8, color: t.tenue, alin: 'centro' });
        p.linea(cx - wl / 2, y0 + 50, cx + wl / 2, y0 + 50, t.tinta, 0.7);
        if (f.nombre) p.texto(G.cortar(p, f.nombre, an - 12, 8.6, true), cx, y0 + 61, { tam: 8.6, negrita: true, color: t.tinta, alin: 'centro' });
        if (f.cargo) L.parrafo(f.cargo, L.x + an * i + 6, y0 + 71, an - 12, { tam: 7.6, color: t.tenue, alin: 'centro', max: 2 });
      });
      L.y = y0 + hF;
    }
    // ---- QR grande al final ----
    if (qrFinal) {
      if (!L.cabe(necesita + 34)) L.nueva();
      const y0 = L.y + 14;
      p.rect(L.x, y0, necesita + 16, necesita + 16, { relleno: '#FFFFFF', trazo: t.linea, grosor: 0.6, radio: 6 });
      qrEn(pdf, opc.qr.matriz, L.x + 8, y0 + 8, necesita);
      const tx = L.x + necesita + 34, tw = Math.min(L.w - necesita - 40, 330);
      let ty = y0 + 22;
      p.texto('Código del cronograma', tx, ty, { tam: 12, negrita: true, color: t.primario });
      ty += 16;
      ty += L.parrafo(opc.qr.leyenda || 'Escanea para abrir este cronograma', tx, ty, tw, { tam: 9.5, negrita: true, max: 2 }) + 6;
      ty += L.parrafo(opc.qr.detalle || 'Apunta la cámara del teléfono al código. Se abre en el navegador, sin instalar nada y sin registrarse.', tx, ty, tw, { tam: 8.5, color: t.tenue, max: 5 }) + 8;
      p.texto('Huella: ' + CA.codec.huella(doc), tx, ty, { tam: 8.5, negrita: true, color: t.tinta });
      L.y = y0 + necesita + 26;
    }
    L.cerrar('Huella ' + CA.codec.huella(doc) + (opc.version ? '  ·  Versión ' + opc.version : '') + '  ·  Generado el ' + U.fmt(plan.hoy));
    pdf.caQR = ladoQR ? 'titulo' : (qrFinal ? 'final' : (necesita ? 'omitido' : 'sin'));
    return pdf;
  };
  /* Lado en puntos que necesita un QR impreso para que cada módulo mida al menos 0.42 mm (mínimo 74 pt). */
  E.ladoQR = function (m) { return Math.max(74, (m.n + 4) * 0.42 * MM); };

  /* Cartel de una página con el QR grande para pegar en un muro o compartir. */
  E.cartel = function (doc, plan, opc) {
    opc = Object.assign({ papel: 'carta', crema: true }, opc || {}, { horizontal: false });
    const L = lienzo(doc, opc), pdf = L.pdf, p = L.p, t = L.t;
    pdf.setProperties({ title: U.latin1('QR · ' + doc.titulo), creator: 'CronoActiv ' + CA.VERSION });
    let y = L.y + 34;
    p.texto('CRONOGRAMA DE ACTIVIDADES', L.W / 2, y, { tam: 10, negrita: true, color: t.acento, alin: 'centro' });
    y += 30;
    y += L.parrafo(doc.titulo, L.x + 20, y, L.w - 40, { tam: 25, negrita: true, color: t.primario, alin: 'centro', max: 3 });
    if (doc.org) y += L.parrafo(doc.org, L.x + 20, y + 4, L.w - 40, { tam: 12, color: t.tenue, alin: 'centro', max: 2 }) + 4;
    y += 8;
    p.texto('Periodo: ' + U.rango(plan.ini, plan.fin), L.W / 2, y, { tam: 11, color: t.tinta, alin: 'centro' });
    y += 22;
    const lado = Math.min(330, L.abajo - y - 120, L.w - 80);
    const qx = (L.W - lado) / 2;
    p.rect(qx - 14, y - 2, lado + 28, lado + 28, { relleno: '#FFFFFF', trazo: t.linea, grosor: 0.8, radio: 12 });
    if (opc.matriz) qrEn(pdf, opc.matriz, qx, y + 12, lado);
    y += lado + 28 + 30;
    y += L.parrafo(opc.leyenda || 'Escanea el código con la cámara de tu teléfono', L.x + 30, y, L.w - 60, { tam: 15, negrita: true, color: t.tinta, alin: 'centro', max: 2 });
    if (opc.sub) L.parrafo(opc.sub, L.x + 40, y + 6, L.w - 80, { tam: 10, color: t.tenue, alin: 'centro', max: 3 });
    L.cerrar((opc.pie || ('Huella ' + CA.codec.huella(doc))) + '  ·  Generado el ' + U.fmt(plan.hoy));
    return pdf;
  };
})();
