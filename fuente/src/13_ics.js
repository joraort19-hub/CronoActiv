/* CronoActiv · 13_ics.js · archivo de calendario (.ics) para Google, Apple y Outlook */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, E = CA.exp, M = CA.modelo;

  function txt(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  /* Pliega a 75 octetos sin partir caracteres UTF-8. */
  function plegar(linea) {
    const b = U.utf8(linea);
    if (b.length <= 75) return linea;
    const out = [];
    let i = 0, tope = 75;
    while (i < b.length) {
      let j = Math.min(b.length, i + tope);
      while (j < b.length && (b[j] & 0xC0) === 0x80) j--;
      out.push(U.deUtf8(b.subarray(i, j)));
      i = j; tope = 74;
    }
    return out.join('\r\n ');
  }
  const fecha = function (n) { return U.deDia(n).replace(/-/g, ''); };

  /* opc: { recordatorio: bool (9:00 del día de inicio), soloPendientes: bool, resp: nombre para filtrar } */
  E.ics = function (doc, plan, opc) {
    opc = opc || {};
    const ahora = new Date(opc.ahora || Date.now());
    const sello = ahora.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CronoActiv//Cronograma//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + txt(doc.titulo)];
    doc.acts.forEach(function (a) {
      const p = plan.por[a.id];
      if (opc.soloPendientes && p.estado === 'terminada') return;
      if (opc.resp && !M.resps(a).some(function (r) { return U.norm(r) === U.norm(opc.resp); })) return;
      const fa = a.fase ? M.fase(doc, a.fase) : null;
      const desc = [doc.titulo + (doc.org ? ' · ' + doc.org : '')];
      if (a.resp) desc.push('Responsable: ' + a.resp);
      desc.push(p.hito ? 'Hito' : 'Duración: ' + M.durTexto(doc, a) + ' (' + U.rango(p.ini, p.fin) + ')');
      desc.push('Avance: ' + a.avance + ' %');
      if (a.notas) desc.push(a.notas);
      L.push('BEGIN:VEVENT', 'UID:' + a.id + '-' + doc.id + '@cronoactiv', 'DTSTAMP:' + sello,
        'DTSTART;VALUE=DATE:' + fecha(p.ini), 'DTEND;VALUE=DATE:' + fecha(p.fin + 1),
        'SUMMARY:' + txt((p.hito ? '\u25c6 ' : '') + a.nombre), 'DESCRIPTION:' + txt(desc.join('\n')), 'TRANSP:TRANSPARENT');
      if (fa) L.push('CATEGORIES:' + txt(fa.nombre));
      if (opc.recordatorio) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + txt(a.nombre), 'TRIGGER;RELATED=START:PT9H', 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(plegar).join('\r\n') + '\r\n';
  };
})();
