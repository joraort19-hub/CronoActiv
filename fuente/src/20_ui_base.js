/* CronoActiv · 20_ui_base.js · piezas de interfaz: iconos, hojas, avisos, plataforma (descargar, compartir, copiar) */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util;
  const UI = (CA.ui = {});
  UI.$ = function (sel, raiz) { return (raiz || document).querySelector(sel); };
  UI.$$ = function (sel, raiz) { return Array.from((raiz || document).querySelectorAll(sel)); };
  const e = U.esc;

  const IC = {
    mas: 'M12 5v14M5 12h14', atras: 'M15 5l-7 7 7 7', cerrar: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5l4.5 4.5L19 7.5',
    lista: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', gantt: 'M4 6h9M8 12h11M5 18h8',
    calendario: 'M4 7a2 2 0 012-2h12a2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 10h16M8 3v4M16 3v4',
    hoy: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3',
    compartir: 'M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 002 2h10a2 2 0 002-2v-5', descargar: 'M12 4v11M8 11l4 4 4-4M5 19h14',
    ajustes: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', deshacer: 'M8 8L4 12l4 4M4 12h11a5 5 0 015 5v1', rehacer: 'M16 8l4 4-4 4M20 12H9a5 5 0 00-5 5v1',
    qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2M18 18h2v2', rayo: 'M13 3L5 13h6l-1 8 8-10h-6z',
    papelera: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', copiar: 'M9 9h10v11H9zM5 15V4h10', arriba: 'M12 19V5M6 11l6-6 6 6', abajo: 'M12 5v14M6 13l6 6 6-6',
    nube: 'M7 18a4 4 0 01-.5-7.97A6 6 0 0118 9.5a4.5 4.5 0 01-.5 8.5z', persona: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 20a8 8 0 0116 0',
    alerta: 'M12 4l9 16H3zM12 10v4M12 17h.01', puntos: 'M5 12h.01M12 12h.01M19 12h.01',
    imagen: 'M4 6a2 2 0 012-2h12a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2zM4 16l4-4 4 4 3-3 5 5M9 9h.01',
    enlace: 'M10 14a4 4 0 005.66 0l3-3a4 4 0 00-5.66-5.66l-1 1M14 10a4 4 0 00-5.66 0l-3 3a4 4 0 005.66 5.66l1-1',
    archivo: 'M7 3h7l5 5v13H7zM14 3v5h5', reloj: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z', luna: 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z',
    inicio: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', lapiz: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3', bandera: 'M6 21V4M6 5h11l-2 4 2 4H6',
    refrescar: 'M20 11a8 8 0 10-2.3 6.3M20 5v6h-6', ojo: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
    estrella: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', libro: 'M5 4h9a4 4 0 014 4v12H9a4 4 0 01-4-4zM5 16a4 4 0 014-4h9',
    codigo: 'M8 8l-4 4 4 4M16 8l4 4-4 4M13 5l-2 14', casco: 'M4 16a8 8 0 0116 0M3 16h18v3H3zM10 8V5h4v3', carpeta: 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z',
    megafono: 'M4 10v4h3l8 4V6L7 10zM18 9a4 4 0 010 6', birrete: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
    word: 'M7 3h7l5 5v13H7zM14 3v5h5M9.5 12l1.2 5 1.3-4 1.3 4 1.2-5', excel: 'M7 3h7l5 5v13H7zM14 3v5h5M10 12l4 5M14 12l-4 5', pdf: 'M7 3h7l5 5v13H7zM14 3v5h5M9 17v-4h1.5a1.2 1.2 0 010 2.4H9',
    imprimir: 'M7 9V4h10v5M7 17H5a1 1 0 01-1-1v-5a2 2 0 012-2h12a2 2 0 012 2v5a1 1 0 01-1 1h-2M7 14h10v6H7z', mensaje: 'M4 5h16v11H9l-5 4z', ancla: 'M12 8a2 2 0 100-4 2 2 0 000 4zM12 8v12M5 13a7 7 0 0014 0M9 12h6',
    menos: 'M5 12h14', ajustar: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
  };
  UI.ico = function (n, cls) { return '<svg class="ico' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (IC[n] || IC.puntos) + '"/></svg>'; };

  // ---------- hojas (diálogos) ----------
  const pila = [];
  let cajaAvisos = null;
  /* opc: { titulo, html, pie, clase, alCerrar, ancha } -> { el, cuerpo, cerrar, pie } */
  UI.hoja = function (opc) {
    if (cajaAvisos) cajaAvisos.innerHTML = '';
    const velo = document.createElement('div');
    velo.className = 'velo';
    velo.innerHTML = '<div class="hoja' + (opc.clase ? ' ' + opc.clase : '') + (opc.ancha ? ' ancha' : '') + '" role="dialog" aria-modal="true" aria-label="' + e(opc.titulo) + '">' +
      '<header class="hoja-cab"><h2>' + e(opc.titulo) + '</h2><button type="button" class="btn-ico" data-cerrar aria-label="Cerrar">' + UI.ico('cerrar') + '</button></header>' +
      '<div class="hoja-cuerpo"></div>' + (opc.pie ? '<footer class="hoja-pie"></footer>' : '') + '</div>';
    const cuerpo = velo.querySelector('.hoja-cuerpo'), pie = velo.querySelector('.hoja-pie');
    cuerpo.innerHTML = opc.html || '';
    if (pie) pie.innerHTML = opc.pie;
    const previo = document.activeElement;
    let cerrada = false;
    const h = { el: velo, cuerpo: cuerpo, pie: pie, cerrar: function (dato) {
      if (cerrada) return;
      cerrada = true;
      const i = pila.indexOf(h);
      if (i >= 0) pila.splice(i, 1);
      velo.remove();
      if (!pila.length) document.documentElement.classList.remove('con-hoja');
      if (previo && previo.focus && document.contains(previo)) { try { previo.focus({ preventScroll: true }); } catch (err) { /* sin foco */ } }
      if (opc.alCerrar) opc.alCerrar(dato);
    } };
    velo.addEventListener('mousedown', function (ev) { h._fuera = ev.target === velo; });
    velo.addEventListener('click', function (ev) {
      if (ev.target === velo && h._fuera) h.cerrar();
      else if (ev.target.closest('[data-cerrar]')) h.cerrar();
    });
    document.body.appendChild(velo);
    document.documentElement.classList.add('con-hoja');
    pila.push(h);
    const foco = cuerpo.querySelector('[autofocus]') || velo.querySelector('.hoja');
    if (foco) { if (!foco.hasAttribute('tabindex') && foco.classList.contains('hoja')) foco.setAttribute('tabindex', '-1'); try { foco.focus({ preventScroll: true }); } catch (err) { /* sin foco */ } }
    return h;
  };
  UI.hojaArriba = function () { return pila[pila.length - 1] || null; };
  UI.cerrarHojas = function () { pila.slice().reverse().forEach(function (h) { h.cerrar(); }); };
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && pila.length) { ev.preventDefault(); pila[pila.length - 1].cerrar(); }
  });

  /* Pregunta de sí o no. Devuelve una promesa con true o false. */
  UI.confirmar = function (opc) {
    return new Promise(function (ok) {
      let resp = false;
      const h = UI.hoja({ titulo: opc.titulo, clase: 'chica', html: '<p class="parrafo">' + e(opc.texto) + '</p>',
        pie: '<button type="button" class="btn" data-cerrar>' + e(opc.no || 'Cancelar') + '</button><button type="button" class="btn ' + (opc.peligro ? 'peligro' : 'pri') + '" data-si>' + e(opc.si || 'Aceptar') + '</button>',
        alCerrar: function () { ok(resp); } });
      h.pie.querySelector('[data-si]').addEventListener('click', function () { resp = true; h.cerrar(); });
    });
  };

  // ---------- avisos breves ----------
  UI.aviso = function (texto, opc) {
    opc = opc || {};
    if (!cajaAvisos) { cajaAvisos = document.createElement('div'); cajaAvisos.className = 'avisos'; cajaAvisos.setAttribute('role', 'status'); cajaAvisos.setAttribute('aria-live', 'polite'); document.body.appendChild(cajaAvisos); }
    const a = document.createElement('div');
    a.className = 'aviso' + (opc.tipo ? ' ' + opc.tipo : '');
    a.innerHTML = '<span>' + e(texto) + '</span>' + (opc.accion ? '<button type="button" class="btn-txt">' + e(opc.accion.texto) + '</button>' : '');
    if (opc.accion) a.querySelector('button').addEventListener('click', function () { a.remove(); opc.accion.fn(); });
    cajaAvisos.appendChild(a);
    while (cajaAvisos.children.length > 3) cajaAvisos.firstChild.remove();
    setTimeout(function () { a.remove(); }, opc.ms || (opc.accion ? 7000 : 3600));
    return a;
  };

  // ---------- plataforma ----------
  const P = (UI.plat = {});
  /* true dentro de la vista de prueba de Claude (se consulta cada vez: el entorno puede llegar después). */
  Object.defineProperty(P, 'enArtefacto', { get: function () { return !!(globalThis.claude && typeof globalThis.claude.use === 'function'); } });
  /* Dirección a la que apuntan los QR y enlaces. */
  P.baseURL = function () {
    if (!P.enArtefacto && /^https?:$/.test(location.protocol)) return location.origin + location.pathname;
    return CA.config.urlPublica;
  };
  P.esPropia = function () { return !P.enArtefacto && /^https?:$/.test(location.protocol); };
  const MIME = { pdf: 'application/pdf', png: 'image/png', json: 'application/json', csv: 'text/csv;charset=utf-8', ics: 'text/calendar;charset=utf-8', txt: 'text/plain;charset=utf-8',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  P.blob = function (datos, nombre) {
    if (datos instanceof Blob) return datos;
    const ext = (nombre.split('.').pop() || '').toLowerCase();
    return new Blob([datos], { type: MIME[ext] || 'application/octet-stream' });
  };
  P.ultimaDescarga = null; // para pruebas
  P.descargar = async function (datos, nombre) {
    const blob = P.blob(datos, nombre);
    P.ultimaDescarga = { nombre: nombre, blob: blob };
    if (P.enArtefacto) {
      let d = null;
      try { d = await claude.use('downloads'); } catch (err) { d = null; }
      if (!d) { UI.aviso('Esta vista de prueba no permite guardar archivos. En la app publicada sí se descargan.', { tipo: 'alerta', ms: 6000 }); return false; }
      try { await d.save({ filename: nombre, data: blob }); UI.aviso('Archivo guardado: ' + nombre); return true; }
      catch (err) { if (!err || err.code !== 'declined') UI.aviso('No se pudo guardar el archivo aquí.', { tipo: 'alerta' }); return false; }
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = nombre; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    UI.aviso('Descargado: ' + nombre);
    return true;
  };
  P.puedeCompartir = function () { return !P.enArtefacto && typeof navigator.share === 'function'; };
  /* Hoja de compartir del sistema. Si no existe, descarga el archivo o copia el texto. */
  P.compartir = async function (o) {
    const archivo = o.archivo ? new File([P.blob(o.archivo.datos, o.archivo.nombre)], o.archivo.nombre, { type: P.blob(o.archivo.datos, o.archivo.nombre).type }) : null;
    if (P.puedeCompartir()) {
      const datos = { title: o.titulo || 'CronoActiv' };
      if (o.texto) datos.text = o.texto;
      if (o.url) datos.url = o.url;
      if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) datos.files = [archivo];
      try { await navigator.share(datos); return true; } catch (err) { if (err && err.name === 'AbortError') return false; }
    }
    if (archivo) return P.descargar(archivo, o.archivo.nombre);
    return P.copiar(o.url || o.texto || '');
  };
  P.copiar = async function (texto) {
    try { await navigator.clipboard.writeText(texto); UI.aviso('Copiado'); return true; }
    catch (err) {
      try {
        const t = document.createElement('textarea');
        t.value = texto; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
        document.body.appendChild(t); t.select();
        const ok = document.execCommand('copy');
        t.remove();
        if (ok) { UI.aviso('Copiado'); return true; }
      } catch (err2) { /* sin portapapeles */ }
      UI.hoja({ titulo: 'Copia el texto', html: '<p class="parrafo">Este navegador no dejó copiar automáticamente. Selecciona el texto y cópialo.</p><textarea class="campo" rows="6" readonly>' + e(texto) + '</textarea>' });
      return false;
    }
  };
  /* Pide un archivo al usuario y devuelve su texto (o dataURL si esImagen). */
  P.pedirArchivo = function (acepta) {
    return new Promise(function (ok) {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = acepta; inp.style.display = 'none';
      inp.addEventListener('change', function () { ok(inp.files && inp.files[0] ? inp.files[0] : null); inp.remove(); });
      document.body.appendChild(inp);
      inp.click();
    });
  };

  // ---------- tema ----------
  UI.tema = function (valor) {
    const r = document.documentElement;
    if (valor === 'crema') r.setAttribute('data-theme', 'light');
    else if (valor === 'oscuro') r.setAttribute('data-theme', 'dark');
    else if (!P.enArtefacto) r.removeAttribute('data-theme');
    CA.almacen.prefPon('tema', valor);
  };
  UI.temaActual = function () { return CA.almacen.pref('tema', 'auto'); };

  // ---------- trozos de HTML repetidos ----------
  UI.pildora = function (estado, extra) { return '<span class="pildora ' + estado + '">' + e(CA.modelo.ESTADOS[estado]) + (extra ? ' ' + e(extra) : '') + '</span>'; };
  UI.barra = function (pct, color) { return '<span class="barra" role="img" aria-label="' + pct + ' % de avance"><i style="width:' + pct + '%' + (color ? ';background:' + color : '') + '"></i></span>'; };
  UI.anillo = function (pct, esperado) {
    const R = 26, C = 2 * Math.PI * R, ang = (esperado / 100) * 2 * Math.PI - Math.PI / 2;
    return '<svg class="anillo" viewBox="0 0 64 64" role="img" aria-label="Avance ' + pct + ' por ciento; esperado ' + esperado + ' por ciento">' +
      '<circle cx="32" cy="32" r="' + R + '" class="anillo-fondo"/>' +
      '<circle cx="32" cy="32" r="' + R + '" class="anillo-valor" stroke-dasharray="' + (C * pct / 100).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 32 32)"/>' +
      (esperado > 0 && esperado < 100 ? '<circle cx="' + (32 + R * Math.cos(ang)).toFixed(1) + '" cy="' + (32 + R * Math.sin(ang)).toFixed(1) + '" r="3.2" class="anillo-meta"/>' : '') +
      '<text x="32" y="37" text-anchor="middle" class="anillo-txt">' + pct + '</text></svg>';
  };
})();
