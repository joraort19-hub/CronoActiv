/* CronoActiv · 01_util.js · utilidades sin DOM: ids, fechas, codificaciones, SHA-256, deflate */
(function () {
  'use strict';
  const CA = (globalThis.CA = globalThis.CA || {});
  const U = (CA.util = {});
  CA.VERSION = '1.0.1';

  // ---------- azar e identificadores ----------
  const ABC = 'abcdefghijkmnpqrstuvwxyz23456789'; // sin l, o, 0, 1
  U.azar = function (n) {
    const b = new Uint8Array(n);
    if (globalThis.crypto && crypto.getRandomValues) crypto.getRandomValues(b);
    else for (let i = 0; i < n; i++) b[i] = Math.floor(Math.random() * 256);
    return b;
  };
  U.id = function (n) {
    n = n || 4;
    const b = U.azar(n);
    let s = '';
    for (let i = 0; i < n; i++) s += ABC[b[i] % ABC.length];
    return s;
  };

  // ---------- texto ----------
  U.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  U.norm = function (s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  };
  U.plural = function (n, uno, varios) { return n + ' ' + (Math.abs(n) === 1 ? uno : varios); };
  U.clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  U.recorta = function (s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n) : s; };
  U.iniciales = function (nombre) {
    const p = String(nombre || '').trim().split(/\s+/).filter(Boolean);
    if (!p.length) return '?';
    return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  };
  /* Texto seguro para las fuentes estándar del PDF (Latin-1). Lo demás se sustituye o se quita. */
  const SUST = { '\u2013': '-', '\u2014': '-', '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"',
    '\u2026': '...', '\u2022': '\u00b7', '\u2192': '->', '\u2190': '<-', '\u2265': '>=', '\u2264': '<=',
    '\u20ac': 'EUR', '\u2122': '(TM)', '\u00a0': ' ', '\u2009': ' ', '\u200b': '', '\u2713': 'si', '\u2714': 'si' };
  U.latin1 = function (s) {
    let o = '';
    for (const ch of String(s == null ? '' : s)) {
      const c = ch.codePointAt(0);
      if (c === 9 || c === 10) o += ' ';
      else if (c < 32) continue;
      else if (c <= 0xff && !(c >= 0x7f && c <= 0x9f)) o += ch;
      else if (SUST[ch] != null) o += SUST[ch];
    }
    return o.replace(/ {2,}/g, ' ').trim();
  };

  // ---------- fechas: 'AAAA-MM-DD' y número de día desde 1970-01-01 (UTC) ----------
  const MS = 86400000;
  const p2 = function (n) { return (n < 10 ? '0' : '') + n; };
  U.MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  U.MES3 = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  U.DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  U.DIA3 = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  U.DIA1 = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

  U.dia = function (a, m, d) { return Math.round(Date.UTC(a, m - 1, d) / MS); };
  U.aDia = function (iso) {
    if (typeof iso === 'number') return iso;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
    if (!m) return NaN;
    return U.dia(+m[1], +m[2], +m[3]);
  };
  U.partes = function (n) {
    const d = new Date(n * MS);
    return { a: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay() };
  };
  U.deDia = function (n) { const p = U.partes(n); return p.a + '-' + p2(p.m) + '-' + p2(p.d); };
  U.hoy = function () {
    if (globalThis.CA_HOY) return globalThis.CA_HOY; // fecha fija para pruebas
    const d = new Date();
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  };
  U.hoyDia = function () { return U.aDia(U.hoy()); };
  U.dow = function (n) { return (((n % 7) + 11) % 7); }; // 0 = domingo; el día 0 fue jueves
  U.esFecha = function (iso) { return typeof iso === 'string' && !isNaN(U.aDia(iso)) && U.deDia(U.aDia(iso)) === iso; };

  U.fmt = function (x, estilo) {
    const n = U.aDia(x);
    if (isNaN(n)) return '';
    const p = U.partes(n);
    switch (estilo) {
      case 'num': return p2(p.d) + '/' + p2(p.m) + '/' + p.a;
      case 'corto': return p.d + ' ' + U.MES3[p.m - 1];
      case 'dia': return U.DIA3[p.dow] + ' ' + p.d + ' ' + U.MES3[p.m - 1];
      case 'largo': return U.DIAS[p.dow] + ' ' + p.d + ' de ' + U.MESES[p.m - 1] + ' de ' + p.a;
      case 'mes': return U.MESES[p.m - 1] + ' ' + p.a;
      default: return p.d + ' ' + U.MES3[p.m - 1] + ' ' + p.a; // medio
    }
  };
  U.rango = function (a, b) {
    a = U.aDia(a); b = U.aDia(b);
    if (isNaN(a) || isNaN(b)) return '';
    const pa = U.partes(a), pb = U.partes(b);
    if (a === b) return U.fmt(a);
    if (pa.a === pb.a && pa.m === pb.m) return pa.d + '\u2013' + pb.d + ' ' + U.MES3[pb.m - 1] + ' ' + pb.a;
    if (pa.a === pb.a) return U.fmt(a, 'corto') + ' \u2013 ' + U.fmt(b);
    return U.fmt(a) + ' \u2013 ' + U.fmt(b);
  };

  function mesDe(txt) {
    const t = U.norm(txt).replace(/\.$/, '');
    if (t.length < 3) return 0;
    for (let i = 0; i < 12; i++) {
      const full = U.norm(U.MESES[i]);
      if (t === full || t === U.MES3[i] || (t === 'set' && i === 8) || (t === 'sept' && i === 8)) return i + 1;
    }
    return 0;
  }
  function fechaValida(a, m, d) {
    if (!(a >= 1970 && a <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return null;
    const n = U.dia(a, m, d), p = U.partes(n);
    return (p.a === a && p.m === m && p.d === d) ? U.deDia(n) : null;
  }
  /* Lee una fecha escrita por una persona. refISO da el año cuando falta. Devuelve ISO o null. */
  U.leerFecha = function (txt, refISO) {
    let t = U.norm(txt).replace(/^(el|desde|inicia|inicio|a partir del?|dia)\s+/, '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    const ref = U.aDia(refISO || U.hoy());
    const pr = U.partes(ref);
    if (t === 'hoy') return U.deDia(U.hoyDia());
    if (t === 'manana') return U.deDia(U.hoyDia() + 1);
    let m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) return fechaValida(+m[1], +m[2], +m[3]);
    const sinAnio = function (mes, d) {
      let iso = fechaValida(pr.a, mes, d);
      if (iso && U.aDia(iso) < ref - 120) iso = fechaValida(pr.a + 1, mes, d) || iso;
      return iso;
    };
    if ((m = /^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2}|\d{4}))?$/.exec(t))) {
      if (m[3] == null) return sinAnio(+m[2], +m[1]);
      let a = +m[3]; if (a < 100) a += 2000;
      return fechaValida(a, +m[2], +m[1]);
    }
    if ((m = /^(?:(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo|lun|mar|mie|jue|vie|sab|dom)\.? )?(\d{1,2})(?: de)? ([a-z]{3,10})\.?(?:(?: de| del)? (\d{4}))?$/.exec(t))) {
      const mes = mesDe(m[2]);
      if (!mes) return null;
      return m[3] ? fechaValida(+m[3], mes, +m[1]) : sinAnio(mes, +m[1]);
    }
    return null;
  };

  // ---------- bytes y codificaciones ----------
  const enc = new TextEncoder(), dec = new TextDecoder();
  U.utf8 = function (s) { return enc.encode(s); };
  U.deUtf8 = function (b) { return dec.decode(b); };
  U.b64 = function (bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  U.deB64 = function (str) {
    str = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    const bin = atob(str), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  };
  U.b64normal = function (bytes) { // base64 clásico, para incrustar binarios
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  };
  U.hex = function (bytes) { let s = ''; for (let i = 0; i < bytes.length; i++) s += p2h(bytes[i]); return s; };
  function p2h(n) { return (n < 16 ? '0' : '') + n.toString(16); }

  /* Base 43: los 45 caracteres del modo alfanumérico del QR menos el espacio y el %.
     2 bytes -> 3 caracteres; 1 byte suelto -> 2 caracteres. */
  const A43 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$*+-./:';
  U.A43 = A43;
  U.b43 = function (bytes) {
    let s = '';
    let i = 0;
    for (; i + 1 < bytes.length; i += 2) {
      const v = bytes[i] * 256 + bytes[i + 1];
      s += A43[v % 43] + A43[Math.floor(v / 43) % 43] + A43[Math.floor(v / 1849)];
    }
    if (i < bytes.length) { const v = bytes[i]; s += A43[v % 43] + A43[Math.floor(v / 43)]; }
    return s;
  };
  U.deB43 = function (str) {
    const L = str.length;
    if (L % 3 === 1) throw new Error('base43: longitud inválida');
    const out = new Uint8Array(Math.floor(L / 3) * 2 + (L % 3 === 2 ? 1 : 0));
    let o = 0, i = 0;
    const val = function (ch) { const k = A43.indexOf(ch); if (k < 0) throw new Error('base43: carácter inválido'); return k; };
    for (; i + 2 < L; i += 3) {
      const v = val(str[i]) + val(str[i + 1]) * 43 + val(str[i + 2]) * 1849;
      if (v > 65535) throw new Error('base43: valor fuera de rango');
      out[o++] = v >> 8; out[o++] = v & 255;
    }
    if (i < L) { const v = val(str[i]) + val(str[i + 1]) * 43; if (v > 255) throw new Error('base43: valor fuera de rango'); out[o++] = v; }
    return out;
  };
  /* Dígito de control (0-9, A-Z) para detectar enlaces cortados. */
  U.control = function (bytes) {
    let a = 7;
    for (let i = 0; i < bytes.length; i++) a = (a * 31 + bytes[i]) % 46633;
    return A43[a % 36];
  };

  // ---------- SHA-256 (JS puro: mismo resultado en cualquier contexto) ----------
  const K256 = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  U.sha256 = function (bytes) {
    if (typeof bytes === 'string') bytes = U.utf8(bytes);
    const L = bytes.length, total = ((L + 9 + 63) >> 6) << 6;
    const m = new Uint8Array(total);
    m.set(bytes); m[L] = 0x80;
    const dv = new DataView(m.buffer);
    dv.setUint32(total - 8, Math.floor((L * 8) / 4294967296));
    dv.setUint32(total - 4, (L * 8) >>> 0);
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const w = new Uint32Array(64);
    const rr = function (x, n) { return (x >>> n) | (x << (32 - n)); };
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
        const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22);
        const mj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + mj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    const out = new Uint8Array(32), odv = new DataView(out.buffer);
    for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i]);
    return out;
  };
  U.sha256hex = function (x) { return U.hex(U.sha256(x)); };

  // ---------- deflate (API nativa) ----------
  U.hayDeflate = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function' && typeof Response === 'function';
  async function tubo(bytes, flujo) {
    const s = new Blob([bytes]).stream().pipeThrough(flujo);
    return new Uint8Array(await new Response(s).arrayBuffer());
  }
  U.comprimir = function (bytes) { return tubo(bytes, new CompressionStream('deflate-raw')); };
  U.descomprimir = function (bytes) { return tubo(bytes, new DecompressionStream('deflate-raw')); };

  // ---------- varios ----------
  U.espera = function (fn, ms) {
    let t = null;
    const f = function () { const a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { t = null; fn.apply(self, a); }, ms); };
    f.ya = function () { if (t) { clearTimeout(t); t = null; fn(); } };
    f.cancelar = function () { clearTimeout(t); t = null; };
    return f;
  };
  U.copia = function (o) { return JSON.parse(JSON.stringify(o)); };
  U.hace = function (ms) { // "hace 3 min"
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 10) return 'ahora mismo';
    if (s < 60) return 'hace ' + s + ' s';
    if (s < 3600) return 'hace ' + Math.round(s / 60) + ' min';
    if (s < 86400) return 'hace ' + Math.round(s / 3600) + ' h';
    return 'hace ' + U.plural(Math.round(s / 86400), 'día', 'días');
  };
})();
