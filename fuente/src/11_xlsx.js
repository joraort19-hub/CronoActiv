/* CronoActiv · 11_xlsx.js · libro de Excel: hoja "Cronograma" (tabla) y hoja "Gantt" (rejilla por día) */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, E = CA.exp, M = CA.modelo;
  const col = function (n) { let s = ''; n++; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
  const SERIAL = 25569; // 1970-01-01 en el calendario de Excel
  const hex = function (c) { return 'FF' + c.replace('#', '').toUpperCase(); };

  // estilos: índice en cellXfs
  const S = { normal: 0, cab: 1, texto: 2, fecha: 3, num: 4, pct: 5, titulo: 6, sub: 7, fase: 8, dia: 9, inhabil: 10, barra0: 11, negrita: 19, hoy: 20 };

  function estilos() {
    const fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    const solido = function (c) { fills.push('<fill><patternFill patternType="solid"><fgColor rgb="' + hex(c) + '"/><bgColor indexed="64"/></patternFill></fill>'); return fills.length - 1; };
    const fCab = solido('#16587B'), fFase = solido('#F2EBCC'), fInh = solido('#EFE8D8');
    const fBar = M.COLORES.map(function (c) { return solido(c.fuerte); });
    const fHoy = solido('#F4874B');
    const borde = '<border><left style="thin"><color rgb="FFD9CFB8"/></left><right style="thin"><color rgb="FFD9CFB8"/></right><top style="thin"><color rgb="FFD9CFB8"/></top><bottom style="thin"><color rgb="FFD9CFB8"/></bottom><diagonal/></border>';
    const xf = function (num, font, fill, bord, alin) {
      return '<xf numFmtId="' + num + '" fontId="' + font + '" fillId="' + fill + '" borderId="' + bord + '" xfId="0"' + (num ? ' applyNumberFormat="1"' : '') + (font ? ' applyFont="1"' : '') + (fill ? ' applyFill="1"' : '') + (bord ? ' applyBorder="1"' : '') + ' applyAlignment="1">' + (alin || '<alignment vertical="center"/>') + '</xf>';
    };
    const centro = '<alignment horizontal="center" vertical="center"/>', envuelve = '<alignment vertical="center" wrapText="1"/>';
    const xfs = [
      xf(0, 0, 0, 0), xf(0, 1, fCab, 1, '<alignment horizontal="center" vertical="center" wrapText="1"/>'), xf(0, 0, 0, 1, envuelve), xf(164, 0, 0, 1, centro), xf(0, 0, 0, 1, centro), xf(9, 0, 0, 1, centro),
      xf(0, 2, 0, 0), xf(0, 3, 0, 0), xf(0, 4, fFase, 1), xf(0, 3, 0, 1, centro), xf(0, 3, fInh, 1, centro)
    ];
    fBar.forEach(function (f) { xfs.push(xf(0, 0, f, 1, centro)); });
    xfs.push(xf(0, 4, 0, 0)); xfs.push(xf(0, 1, fHoy, 1, centro));
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts>' +
      '<fonts count="5"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="14"/><color rgb="FF16587B"/><name val="Arial"/></font><font><sz val="9"/><color rgb="FF4A6272"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts>' +
      '<fills count="' + fills.length + '">' + fills.join('') + '</fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + borde + '</borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }

  function celda(c, f, v, s) {
    const ref = col(c) + f;
    if (v == null || v === '') return '<c r="' + ref + '" s="' + s + '"/>';
    if (typeof v === 'number') return '<c r="' + ref + '" s="' + s + '"><v>' + v + '</v></c>';
    return '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + E.x(v) + '</t></is></c>';
  }
  function fila(n, celdas, alto) { return '<row r="' + n + '"' + (alto ? ' ht="' + alto + '" customHeight="1"' : '') + '>' + celdas.join('') + '</row>'; }
  function hoja(o) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
      '<sheetViews><sheetView workbookViewId="0"' + (o.activa ? ' tabSelected="1"' : '') + '>' + (o.panel || '') + '</sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15"/><cols>' + o.cols.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' +
      '<sheetData>' + o.filas.join('') + '</sheetData>' + (o.filtro ? '<autoFilter ref="' + o.filtro + '"/>' : '') +
      '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
  }

  E.xlsx = function (doc, plan) {
    const r = M.resumen(doc, plan);
    const pos = {};
    doc.acts.forEach(function (a, i) { pos[a.id] = i + 1; });
    // ---- hoja 1: tabla ----
    const f1 = [];
    f1.push(fila(1, [celda(0, 1, doc.titulo, S.titulo)], 22));
    f1.push(fila(2, [celda(0, 2, doc.org || '', S.sub)]));
    f1.push(fila(3, [celda(0, 3, 'Periodo: ' + U.rango(plan.ini, plan.fin) + '   ·   Avance: ' + r.avance + ' % (esperado ' + r.esperado + ' %)   ·   Corte: ' + U.fmt(plan.hoy) + '   ·   Huella: ' + CA.codec.huella(doc), S.sub)]));
    const cab = ['N.º', 'Actividad', 'Responsable', 'Fase', 'Inicio', 'Fin', 'Días', 'Avance', 'Estado', 'Después de', 'Notas'];
    f1.push(fila(5, cab.map(function (t, i) { return celda(i, 5, t, S.cab); }), 20));
    let n = 6;
    doc.acts.forEach(function (a, i) {
      const p = plan.por[a.id], fa = a.fase ? M.fase(doc, a.fase) : null;
      f1.push(fila(n, [
        celda(0, n, i + 1, S.num), celda(1, n, a.nombre, S.texto), celda(2, n, a.resp, S.texto), celda(3, n, fa ? fa.nombre : '', S.texto),
        celda(4, n, p.ini + SERIAL, S.fecha), celda(5, n, p.fin + SERIAL, S.fecha), celda(6, n, a.dur, S.num), celda(7, n, a.avance / 100, S.pct),
        celda(8, n, M.ESTADOS[p.estado], S.texto), celda(9, n, a.modo === 'tras' ? a.pred.map(function (x) { return pos[x]; }).join(', ') : '', S.num), celda(10, n, a.notas, S.texto)]));
      n++;
    });
    const h1 = hoja({ activa: true, cols: [5, 42, 22, 16, 12, 12, 7, 9, 12, 11, 40], filas: f1,
      panel: '<pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/>', filtro: doc.acts.length ? 'A5:K' + (n - 1) : null });

    // ---- hoja 2: Gantt por día ----
    const dias = plan.fin - plan.ini + 1;
    const conGantt = doc.acts.length > 0 && dias <= 400;
    let h2 = null;
    if (conGantt) {
      const f2 = [];
      const c0 = 3;
      const mes = [celda(0, 1, doc.titulo, S.negrita)], num = [celda(0, 2, '', S.normal)], sem = [celda(0, 3, 'N.º', S.cab), celda(1, 3, 'Actividad', S.cab), celda(2, 3, 'Responsable', S.cab)];
      for (let d = 0; d < dias; d++) {
        const dia = plan.ini + d, pt = U.partes(dia), habil = plan.cal.esHabil(dia);
        if (d === 0 || pt.d === 1) mes.push(celda(c0 + d, 1, U.MES3[pt.m - 1] + ' ' + pt.a, S.negrita));
        num.push(celda(c0 + d, 2, pt.d, dia === plan.hoy ? S.hoy : (habil ? S.dia : S.inhabil)));
        sem.push(celda(c0 + d, 3, U.DIA1[pt.dow], habil ? S.dia : S.inhabil));
      }
      f2.push(fila(1, mes), fila(2, num), fila(3, sem));
      let k = 4;
      doc.acts.forEach(function (a, i) {
        const p = plan.por[a.id], fa = a.fase ? M.fase(doc, a.fase) : null, est = S.barra0 + (fa ? fa.color % M.COLORES.length : 0);
        const cs = [celda(0, k, i + 1, S.num), celda(1, k, a.nombre, S.texto), celda(2, k, a.resp, S.texto)];
        for (let d = 0; d < dias; d++) {
          const dia = plan.ini + d;
          if (dia >= p.ini && dia <= p.fin && (p.hito || plan.cal.esHabil(dia))) cs.push(celda(c0 + d, k, p.hito ? '\u25c6' : '', est));
          else cs.push(celda(c0 + d, k, '', plan.cal.esHabil(dia) ? S.dia : S.inhabil));
        }
        f2.push(fila(k, cs));
        k++;
      });
      const cols = [5, 38, 20];
      for (let d = 0; d < dias; d++) cols.push(3.2);
      h2 = hoja({ cols: cols, filas: f2, panel: '<pane xSplit="3" ySplit="3" topLeftCell="D4" activePane="bottomRight" state="frozen"/>' });
    }
    const hojas = [{ nombre: 'Cronograma', xml: h1 }];
    if (h2) hojas.push({ nombre: 'Gantt', xml: h2 });
    const archivos = [
      { nombre: '[Content_Types].xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        hojas.map(function (h, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' },
      { nombre: '_rels/.rels', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { nombre: 'xl/workbook.xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
        hojas.map(function (h, i) { return '<sheet name="' + h.nombre + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' },
      { nombre: 'xl/_rels/workbook.xml.rels', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        hojas.map(function (h, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
        '<Relationship Id="rId' + (hojas.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { nombre: 'xl/styles.xml', datos: estilos() }
    ];
    hojas.forEach(function (h, i) { archivos.push({ nombre: 'xl/worksheets/sheet' + (i + 1) + '.xml', datos: h.xml }); });
    return E.zip(archivos);
  };

  /* CSV simple (separado por comas, con BOM para que Excel respete los acentos). */
  E.csv = function (doc, plan) {
    const q = function (s) { s = String(s == null ? '' : s); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const L = [['N.º', 'Actividad', 'Responsable', 'Fase', 'Inicio', 'Fin', 'Días', 'Avance %', 'Estado', 'Notas'].join(',')];
    doc.acts.forEach(function (a, i) {
      const p = plan.por[a.id], fa = a.fase ? M.fase(doc, a.fase) : null;
      L.push([i + 1, q(a.nombre), q(a.resp), q(fa ? fa.nombre : ''), U.fmt(p.ini, 'num'), U.fmt(p.fin, 'num'), a.dur, a.avance, M.ESTADOS[p.estado], q(a.notas)].join(','));
    });
    return '\ufeff' + L.join('\r\n') + '\r\n';
  };
})();
