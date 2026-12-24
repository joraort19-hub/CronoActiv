/* CronoActiv · 30_boot.js · arranque, rutas por fragmento y app instalable */
(function () {
  'use strict';
  const CA = globalThis.CA, UI = CA.ui, A = CA.almacen, app = CA.app;

  async function ruta(datos) {
    const frag = CA.codec.leerFragmento(location.hash);
    if (frag) return CA.visor.abrir(frag);
    CA.visor.detener();
    const pedido = (datos && datos.doc) || A.pref('ultimo', null);
    if (pedido) {
      const d = await A.leer(pedido);
      if (d) return app.abrirDoc(d, datos && datos.vista);
    }
    const lista = await A.lista();
    if (!lista.length && !A.pref('estreno', false)) {
      A.prefPon('estreno', true);
      const ej = CA.galeria.ejemplo();
      await A.guardar(ej);
      return app.abrirDoc(ej, 'gantt');
    }
    app.modo = 'galeria'; app.lista = lista;
    app.pintar();
  }

  async function arrancar(datos) {
    const t = UI.temaActual();
    if (t === 'crema' || t === 'oscuro') UI.tema(t);
    await A.abrir();
    try { await ruta(datos || {}); }
    catch (err) {
      document.getElementById('app').innerHTML = '<div class="vacio"><h3>No se pudo abrir CronoActiv</h3><p>' + CA.util.esc(err && err.message ? err.message : String(err)) + '</p><p>Recarga la página. Si sigue igual, tus cronogramas siguen guardados en este dispositivo.</p></div>';
      throw err;
    }
    window.addEventListener('hashchange', function () { if (CA.codec.leerFragmento(location.hash)) ruta({}); });
    instalar();
    CA.lista = true; // para pruebas
  }

  /* App instalable: solo cuando se sirve desde su propia dirección http(s). */
  function instalar() {
    const B = globalThis.CA_BUILD || {};
    if (!B.pwa || !UI.plat.esPropia() || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      reg.addEventListener('updatefound', function () {
        const nuevo = reg.installing;
        if (!nuevo) return;
        nuevo.addEventListener('statechange', function () {
          if (nuevo.state === 'installed' && navigator.serviceWorker.controller) UI.aviso('Hay una versión nueva de CronoActiv.', { ms: 15000, accion: { texto: 'Actualizar', fn: function () { location.reload(); } } });
        });
      });
    }).catch(function () { /* sin modo sin conexión */ });
  }

  // La vista de prueba dentro de Claude recarga la página al publicar: se conserva qué estaba abierto.
  const hot = globalThis.claude && globalThis.claude.hot;
  if (hot && hot.snapshot) { try { hot.snapshot(function () { return { doc: app.modo === 'editor' && app.doc ? app.doc.id : null, vista: app.vista }; }); } catch (err) { /* opcional */ } }
  const inicio = function () { if (hot && hot.ready) hot.ready(arrancar); else arrancar((hot && hot.data) || {}); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicio); else inicio();
})();
