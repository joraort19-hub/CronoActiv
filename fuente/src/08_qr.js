/* CronoActiv · 08_qr.js · matriz QR (qrcode-generator) y dibujo en SVG o lienzo */
(function () {
  'use strict';
  const CA = globalThis.CA;
  const Q = (CA.qr = {});

  /* prefijo en modo byte + carga opcional en modo alfanumérico. Devuelve null si no cabe en un QR. */
  Q.matriz = function (prefijo, carga, nivel) {
    const gen = globalThis.qrcode;
    if (typeof gen !== 'function') return null;
    try {
      const qr = gen(0, nivel || 'L');
      qr.addData(prefijo, 'Byte');
      if (carga) qr.addData(carga, 'Alphanumeric');
      qr.make();
      const n = qr.getModuleCount();
      return { n: n, version: (n - 17) / 4, oscuro: function (f, c) { return qr.isDark(f, c); } };
    } catch (e) { return null; }
  };

  /* Trazo SVG de los módulos oscuros, agrupando tramos horizontales. */
  Q.trazo = function (m) {
    let d = '';
    for (let f = 0; f < m.n; f++) {
      let c = 0;
      while (c < m.n) {
        if (!m.oscuro(f, c)) { c++; continue; }
        let k = c;
        while (k < m.n && m.oscuro(f, k)) k++;
        d += 'M' + c + ' ' + f + 'h' + (k - c) + 'v1h-' + (k - c) + 'z';
        c = k;
      }
    }
    return d;
  };
  Q.svg = function (m, opc) {
    opc = opc || {};
    const margen = opc.margen == null ? 4 : opc.margen, t = m.n + margen * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (-margen) + ' ' + (-margen) + ' ' + t + ' ' + t + '" role="img" aria-label="' + (opc.titulo || 'Código QR') + '" shape-rendering="crispEdges">' +
      '<rect x="' + (-margen) + '" y="' + (-margen) + '" width="' + t + '" height="' + t + '" fill="' + (opc.fondo || '#ffffff') + '"/>' +
      '<path d="' + Q.trazo(m) + '" fill="' + (opc.color || '#101820') + '"/></svg>';
  };
  /* Lienzo con el QR (para PNG). px = tamaño aproximado del lado. */
  Q.lienzo = function (m, px) {
    const margen = 4, t = m.n + margen * 2, esc = Math.max(2, Math.floor((px || 720) / t));
    const cv = document.createElement('canvas');
    cv.width = cv.height = t * esc;
    const g = cv.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height);
    g.fillStyle = '#101820';
    for (let f = 0; f < m.n; f++) for (let c = 0; c < m.n; c++) if (m.oscuro(f, c)) g.fillRect((c + margen) * esc, (f + margen) * esc, esc, esc);
    return cv;
  };
  /* Qué tan fácil es leerlo: 'facil' (hasta versión 18), 'denso' (hasta 30) o 'excesivo'. */
  Q.lectura = function (m) {
    if (!m) return 'excesivo';
    if (m.version <= 18) return 'facil';
    if (m.version <= 30) return 'denso';
    return 'excesivo';
  };
})();
