/* CronoActiv · 10_zip.js · ZIP sin compresión (suficiente para .xlsx y .docx) y ayudas de XML */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util;
  const E = (CA.exp = CA.exp || {});

  let TABLA = null;
  E.crc32 = function (bytes) {
    if (!TABLA) {
      TABLA = new Uint32Array(256);
      for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); TABLA[n] = c >>> 0; }
    }
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) crc = TABLA[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  };

  /* archivos: [{nombre, datos: Uint8Array | string}] -> Uint8Array */
  E.zip = function (archivos) {
    const partes = [], central = [];
    let pos = 0;
    const FECHA = ((2027 - 1980) << 9) | (1 << 5) | 1, HORA = 0;
    archivos.forEach(function (a) {
      const nombre = U.utf8(a.nombre);
      const datos = typeof a.datos === 'string' ? U.utf8(a.datos) : a.datos;
      const crc = E.crc32(datos);
      const loc = new Uint8Array(30 + nombre.length), dl = new DataView(loc.buffer);
      dl.setUint32(0, 0x04034b50, true); dl.setUint16(4, 20, true); dl.setUint16(6, 0x0800, true); dl.setUint16(8, 0, true);
      dl.setUint16(10, HORA, true); dl.setUint16(12, FECHA, true); dl.setUint32(14, crc, true);
      dl.setUint32(18, datos.length, true); dl.setUint32(22, datos.length, true); dl.setUint16(26, nombre.length, true); dl.setUint16(28, 0, true);
      loc.set(nombre, 30);
      const cen = new Uint8Array(46 + nombre.length), dc = new DataView(cen.buffer);
      dc.setUint32(0, 0x02014b50, true); dc.setUint16(4, 20, true); dc.setUint16(6, 20, true); dc.setUint16(8, 0x0800, true); dc.setUint16(10, 0, true);
      dc.setUint16(12, HORA, true); dc.setUint16(14, FECHA, true); dc.setUint32(16, crc, true);
      dc.setUint32(20, datos.length, true); dc.setUint32(24, datos.length, true); dc.setUint16(28, nombre.length, true);
      dc.setUint32(42, pos, true);
      cen.set(nombre, 46);
      partes.push(loc, datos); central.push(cen);
      pos += loc.length + datos.length;
    });
    let tamCentral = 0;
    central.forEach(function (c) { tamCentral += c.length; });
    const fin = new Uint8Array(22), df = new DataView(fin.buffer);
    df.setUint32(0, 0x06054b50, true); df.setUint16(8, archivos.length, true); df.setUint16(10, archivos.length, true);
    df.setUint32(12, tamCentral, true); df.setUint32(16, pos, true);
    const out = new Uint8Array(pos + tamCentral + 22);
    let o = 0;
    partes.concat(central, [fin]).forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  };

  /* Texto seguro dentro de XML 1.0. */
  E.x = function (s) {
    return String(s == null ? '' : s)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g, '$1')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
  E.nombreArchivo = function (titulo, ext) {
    const base = U.norm(titulo).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'cronograma';
    return 'cronoactiv-' + base + '.' + ext;
  };
  /* Bytes de una imagen data: y su tamaño en pixeles (PNG o JPEG). null si no se puede usar. */
  E.imagen = function (dataURL) {
    const m = /^data:image\/(png|jpeg);base64,(.+)$/.exec(dataURL || '');
    if (!m) return null;
    let b;
    try { b = U.deB64(m[2].replace(/=+$/, '')); } catch (e) { return null; }
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    if (m[1] === 'png') {
      if (b.length < 24 || dv.getUint32(0) !== 0x89504e47) return null;
      return { tipo: 'png', bytes: b, w: dv.getUint32(16), h: dv.getUint32(20) };
    }
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xFF) return null;
      const marca = b[i + 1], largo = dv.getUint16(i + 2);
      if (marca >= 0xC0 && marca <= 0xCF && marca !== 0xC4 && marca !== 0xC8 && marca !== 0xCC) return { tipo: 'jpeg', bytes: b, w: dv.getUint16(i + 7), h: dv.getUint16(i + 5) };
      i += 2 + largo;
    }
    return null;
  };
})();
