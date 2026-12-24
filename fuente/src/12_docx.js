/* CronoActiv · 12_docx.js · documento de Word editable: membrete, tabla, Gantt como imagen y firmas */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, E = CA.exp, M = CA.modelo;
  const x = function (s) { return E.x(s); };
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  E.PAPEL = { carta: { nombre: 'Carta', mm: [215.9, 279.4] }, oficio: { nombre: 'Oficio', mm: [215.9, 340] } };

  function run(t, o) {
    o = o || {};
    return '<w:r><w:rPr>' + (o.b ? '<w:b/>' : '') + (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + (o.sz ? '<w:sz w:val="' + o.sz + '"/><w:szCs w:val="' + o.sz + '"/>' : '') + '</w:rPr><w:t xml:space="preserve">' + x(t) + '</w:t></w:r>';
  }
  function par(contenido, o) {
    o = o || {};
    return '<w:p><w:pPr>' + (o.estilo ? '<w:pStyle w:val="' + o.estilo + '"/>' : '') + (o.keep ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.antes || 0) + '" w:after="' + (o.despues == null ? 60 : o.despues) + '"/>' + (o.alin ? '<w:jc w:val="' + o.alin + '"/>' : '') + '</w:pPr>' + contenido + '</w:p>';
  }
  function celda(contenido, ancho, o) {
    o = o || {};
    return '<w:tc><w:tcPr><w:tcW w:w="' + ancho + '" w:type="dxa"/>' + (o.span ? '<w:gridSpan w:val="' + o.span + '"/>' : '') + (o.fondo ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fondo + '"/>' : '') + (o.sinBorde ? '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders>' : '') + '<w:vAlign w:val="' + (o.v || 'center') + '"/></w:tcPr>' + contenido + '</w:tc>';
  }
  function tabla(anchos, filas, o) {
    o = o || {};
    const b = o.sinBordes ? 'nil' : 'single';
    const borde = function (l) { return '<w:' + l + ' w:val="' + b + '" w:sz="4" w:space="0" w:color="D9CFB8"/>'; };
    return '<w:tbl><w:tblPr><w:tblW w:w="' + anchos.reduce(function (a, c) { return a + c; }, 0) + '" w:type="dxa"/><w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(borde).join('') + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' +
      anchos.map(function (a) { return '<w:gridCol w:w="' + a + '"/>'; }).join('') + '</w:tblGrid>' + filas.join('') + '</w:tbl>';
  }
  function imagenXML(rid, n, wEmu, hEmu) {
    return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + wEmu + '" cy="' + hEmu + '"/><wp:docPr id="' + n + '" name="Imagen ' + n + '"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="' + n + '" name="imagen' + n + '"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + wEmu + '" cy="' + hEmu + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
  }
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  function rels(lista) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + lista.map(function (r) { return '<Relationship Id="' + r[0] + '" Type="' + REL + r[1] + '" Target="' + r[2] + '"/>'; }).join('') + '</Relationships>';
  }

  /* opc: { papel:'carta'|'oficio', horizontal:bool, gantt:{bytes,w,h}|null, firmas:bool } */
  E.docx = function (doc, plan, opc) {
    opc = opc || {};
    const papel = E.PAPEL[opc.papel] || E.PAPEL.carta, horizontal = opc.horizontal !== false;
    const tw = function (mm) { return Math.round(mm * 56.6929); };
    let pw = tw(papel.mm[0]), ph = tw(papel.mm[1]);
    if (horizontal) { const t = pw; pw = ph; ph = t; }
    const margen = 720, util = pw - margen * 2;
    const r = M.resumen(doc, plan), mb = doc.membrete;
    const logo = E.imagen(mb.logo);
    const hayEnc = !!(logo || mb.lineas.some(Boolean));
    const archivos = [];
    const relsDoc = [['rIdEst', 'styles', 'styles.xml']];
    let tipos = '';

    // ---- encabezado y pie ----
    if (hayEnc) {
      const lineas = mb.lineas.filter(Boolean).map(function (l, i) { return par(run(l, { b: i === 0, sz: i === 0 ? 22 : 18, color: i === 0 ? '16587B' : '4A6272' }), { despues: 0 }); }).join('') || par('', {});
      let cuerpo;
      if (logo) {
        const alto = 0.75 * 914400, ancho = Math.round(Math.min(alto * logo.w / logo.h, 1.9 * 914400));
        const wLogo = Math.round(ancho / 635) + 200;
        cuerpo = tabla([wLogo, util - wLogo], ['<w:tr>' + celda(par(imagenXML('rIdLogo', 90, ancho, Math.round(ancho * logo.h / logo.w)), { despues: 0 }), wLogo, { sinBorde: true }) + celda(lineas, util - wLogo, { sinBorde: true }) + '</w:tr>'], { sinBordes: true });
        archivos.push({ nombre: 'word/media/logo.' + (logo.tipo === 'png' ? 'png' : 'jpg'), datos: logo.bytes });
        archivos.push({ nombre: 'word/_rels/header1.xml.rels', datos: rels([['rIdLogo', 'image', 'media/logo.' + (logo.tipo === 'png' ? 'png' : 'jpg')]]) });
      } else cuerpo = lineas;
      archivos.push({ nombre: 'word/header1.xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:hdr ' + NS + '>' + cuerpo + par('', { despues: 0 }) + '</w:hdr>' });
      relsDoc.push(['rIdEnc', 'header', 'header1.xml']);
      tipos += '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>';
    }
    const pie = par(run((mb.pie ? mb.pie + '   ·   ' : '') + 'Huella ' + CA.codec.huella(doc) + '   ·   Página ', { sz: 16, color: '4A6272' }) +
      '<w:r><w:rPr><w:sz w:val="16"/><w:color w:val="4A6272"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="4A6272"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="16"/><w:color w:val="4A6272"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r>', { alin: 'center', despues: 0 });
    archivos.push({ nombre: 'word/footer1.xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:ftr ' + NS + '>' + pie + '</w:ftr>' });
    relsDoc.push(['rIdPie', 'footer', 'footer1.xml']);
    tipos += '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>';

    // ---- cuerpo ----
    let b = '';
    b += par(run(doc.titulo, { b: true, sz: 34, color: '16587B' }), { despues: 40 });
    if (doc.org) b += par(run(doc.org, { sz: 22, color: '4A6272' }), { despues: 40 });
    if (doc.descripcion) b += par(run(doc.descripcion, { sz: 20 }), { despues: 80 });
    b += par(run('Periodo: ', { b: true }) + run(U.rango(plan.ini, plan.fin) + '     ') + run('Avance: ', { b: true }) + run(r.avance + ' % (esperado a la fecha: ' + r.esperado + ' %)     ') + run('Fecha de corte: ', { b: true }) + run(U.fmt(plan.hoy)), { despues: 160 });

    const pesos = [5, 33, 19, 11, 11, 6, 7, 8];
    const total = pesos.reduce(function (a, c) { return a + c; }, 0);
    const anchos = pesos.map(function (p) { return Math.floor(util * p / total); });
    const cab = ['N.º', 'Actividad', 'Responsable', 'Inicio', 'Fin', 'Días', 'Avance', 'Estado'];
    const filas = ['<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + cab.map(function (t, i) { return celda(par(run(t, { b: true, color: 'FFFFFF', sz: 18 }), { alin: 'center', despues: 0 }), anchos[i], { fondo: '16587B' }); }).join('') + '</w:tr>'];
    M.filas(doc).forEach(function (f) {
      if (f.tipo === 'fase') {
        const c = f.fase ? M.COLORES[f.fase.color % M.COLORES.length].claro.slice(1) : 'EFE8D8';
        filas.push('<w:tr><w:trPr><w:cantSplit/></w:trPr>' + celda(par(run(f.fase ? f.fase.nombre : 'Sin fase', { b: true, sz: 18 }), { despues: 0, keep: true }), anchos.reduce(function (a, c2) { return a + c2; }, 0), { span: 8, fondo: c }) + '</w:tr>');
        return;
      }
      const a = f.act, p = plan.por[a.id];
      const t = function (s, alin, o) { return par(run(s, Object.assign({ sz: 18 }, o || {})), { alin: alin, despues: 0 }); };
      filas.push('<w:tr><w:trPr><w:cantSplit/></w:trPr>' +
        celda(t(String(f.n), 'center'), anchos[0]) + celda(t(a.nombre, 'left') + (a.notas ? t(a.notas, 'left', { sz: 15, color: '4A6272' }) : ''), anchos[1]) + celda(t(a.resp, 'left'), anchos[2]) +
        celda(t(U.fmt(p.ini), 'center'), anchos[3]) + celda(t(p.hito ? '' : U.fmt(p.fin), 'center'), anchos[4]) + celda(t(p.hito ? 'Hito' : String(a.dur), 'center'), anchos[5]) +
        celda(t(a.avance + ' %', 'center'), anchos[6]) + celda(t(M.ESTADOS[p.estado], 'center', { b: p.estado === 'atrasada', color: M.COLOR_ESTADO[p.estado].slice(1) }), anchos[7]) + '</w:tr>');
    });
    b += tabla(anchos, filas);
    b += par(run(doc.cal.modo === 'naturales' ? 'Duraciones en días naturales.' : 'Duraciones en días hábiles' + (doc.cal.festivosMX ? '; se descuentan los días de descanso obligatorio del artículo 74 de la Ley Federal del Trabajo.' : '.'), { sz: 15, color: '4A6272' }), { antes: 80 });

    if (opc.gantt && opc.gantt.bytes) {
      const g = opc.gantt, anchoEmu = util * 635, altoMax = (ph - 2600) * 635;
      let w = anchoEmu, h = Math.round(w * g.h / g.w);
      if (h > altoMax) { h = altoMax; w = Math.round(h * g.w / g.h); }
      archivos.push({ nombre: 'word/media/gantt.png', datos: g.bytes });
      relsDoc.push(['rIdGantt', 'image', 'media/gantt.png']);
      b += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' + par(run('Diagrama de Gantt', { b: true, sz: 26, color: '16587B' }), { despues: 120 }) + par(imagenXML('rIdGantt', 91, w, h), { alin: 'center' });
    }
    const firmas = mb.firmas.filter(function (f) { return f.nombre || f.cargo || f.rol; });
    if (opc.firmas !== false && firmas.length) {
      const an = Math.floor(util / firmas.length);
      b += par('', { antes: 700, keep: true });
      b += tabla(firmas.map(function () { return an; }), ['<w:tr><w:trPr><w:cantSplit/></w:trPr>' + firmas.map(function (f) {
        return celda(par(run(f.rol || '', { sz: 18, color: '4A6272' }), { alin: 'center', despues: 700, keep: true }) + par(run('______________________________', { sz: 18 }), { alin: 'center', despues: 20, keep: true }) + par(run(f.nombre || '', { b: true, sz: 18 }), { alin: 'center', despues: 0, keep: true }) + par(run(f.cargo || '', { sz: 16 }), { alin: 'center', despues: 0 }), an, { sinBorde: true, v: 'top' });
      }).join('') + '</w:tr>'], { sinBordes: true });
    }
    const sect = '<w:sectPr>' + (hayEnc ? '<w:headerReference w:type="default" r:id="rIdEnc"/>' : '') + '<w:footerReference w:type="default" r:id="rIdPie"/><w:pgSz w:w="' + pw + '" w:h="' + ph + '"' + (horizontal ? ' w:orient="landscape"' : '') + '/><w:pgMar w:top="' + (hayEnc ? 1700 : 900) + '" w:right="' + margen + '" w:bottom="900" w:left="' + margen + '" w:header="500" w:footer="400" w:gutter="0"/></w:sectPr>';
    archivos.unshift(
      { nombre: '[Content_Types].xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' + tipos + '</Types>' },
      { nombre: '_rels/.rels', datos: rels([['rId1', 'officeDocument', 'word/document.xml']]) },
      { nombre: 'word/document.xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ' + NS + '><w:body>' + b + sect + '</w:body></w:document>' },
      { nombre: 'word/_rels/document.xml.rels', datos: rels(relsDoc) },
      { nombre: 'word/styles.xml', datos: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="es-MX"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="252" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>' }
    );
    return E.zip(archivos);
  };
})();
