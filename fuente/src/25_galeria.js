/* CronoActiv · 25_galeria.js · pantalla de inicio: mis cronogramas, plantillas, importar y respaldo */
(function () {
  'use strict';
  const CA = globalThis.CA, U = CA.util, M = CA.modelo, UI = CA.ui, A = CA.almacen, E = CA.exp, e = U.esc, ico = UI.ico, app = CA.app, $ = UI.$, P = UI.plat;
  const Gal = (CA.galeria = {});
  UI.LOGO = '<svg class="logo" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#16587B"/><rect x="8" y="10" width="15" height="5.4" rx="2.7" fill="#F4874B"/><rect x="13" y="17.3" width="19" height="5.4" rx="2.7" fill="#FFCCE1"/><rect x="10" y="24.6" width="13" height="5.4" rx="2.7" fill="#CDE5D9"/><path d="M26.5 27.6l2.1 2.1 4-4.4" fill="none" stroke="#FCE883" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function tarjetaDoc(d) {
    return '<article class="doc"><button type="button" class="doc-toca" data-acc="abrir" data-id="' + d.id + '"><span class="doc-tit">' + e(d.titulo) + '</span>' +
      '<span class="meta">' + (d.org ? '<span>' + e(d.org) + '</span><i class="sep">·</i>' : '') + '<span>' + (d.n ? U.rango(d.ini, d.fin) : 'Sin actividades') + '</span><i class="sep">·</i><span>' + U.plural(d.n, 'actividad', 'actividades') + '</span></span>' +
      '<span class="doc-av">' + UI.barra(d.avance) + '<b>' + d.avance + ' %</b>' + (d.atrasadas ? '<span class="pildora atrasada">' + U.plural(d.atrasadas, 'atrasada', 'atrasadas') + '</span>' : '') + (d.vivo ? '<span class="pildora vivo">' + ico('nube', 'mini') + 'En vivo</span>' : '') + '</span>' +
      '<span class="doc-mod">Modificado ' + U.hace(d.modificado) + '</span></button>' +
      '<button type="button" class="btn-ico" data-acc="doc-menu" data-id="' + d.id + '" aria-label="Opciones de ' + e(d.titulo) + '">' + ico('puntos') + '</button></article>';
  }
  Gal.html = function () {
    const L = app.lista || [];
    return '<div class="app galeria"><header class="cab"><div class="marca-app">' + UI.LOGO + '<span>CronoActiv</span></div><div class="cab-acc"><button type="button" class="btn-ico" data-acc="tema" aria-label="Cambiar apariencia" title="Cambiar apariencia">' + ico('luna') + '</button></div></header>' +
      '<main class="vista"><section class="portada"><h1>Tus cronogramas</h1><p>Arma el plan, compártelo con un código QR y sigue el avance desde cualquier dispositivo.</p>' +
      '<div class="fila-btn"><button type="button" class="btn pri grande" data-acc="nuevo">' + ico('mas') + '<span>Nuevo cronograma</span></button><button type="button" class="btn grande" data-acc="pegar-lista">' + ico('rayo') + '<span>Pegar una lista</span></button><button type="button" class="btn" data-acc="importar">' + ico('archivo') + '<span>Importar archivo</span></button><button type="button" class="btn" data-acc="abrir-enlace">' + ico('enlace') + '<span>Abrir un enlace</span></button></div></section>' +
      (L.length ? '<section class="docs" aria-label="Cronogramas guardados">' + L.map(tarjetaDoc).join('') + '</section>' : '<div class="vacio"><h3>Aquí aparecerán tus cronogramas</h3><p>Crea el primero en blanco, pega una lista de actividades o parte de una plantilla.</p></div>') +
      '<section class="plantillas-sec"><h2>Empieza con una plantilla</h2><div class="plantillas">' + CA.plantillas.lista.map(function (p) {
        return '<button type="button" class="plantilla" data-acc="plantilla" data-id="' + p.id + '">' + ico(p.icono) + '<span><b>' + e(p.nombre) + '</b><small>' + e(p.descripcion) + '</small></span></button>';
      }).join('') + '</div></section>' +
      '<footer class="pie-app"><span>' + (A.persistente ? 'Todo se guarda en este dispositivo.' : 'Este navegador no deja guardar aquí: descarga un respaldo antes de cerrar.') + '</span>' + (L.length ? '<button type="button" class="btn-txt" data-acc="respaldo">Descargar respaldo</button>' : '') + '<span>CronoActiv ' + CA.VERSION + '</span></footer></main></div>';
  };

  function hojaNuevo(plantillaId) {
    const pl = plantillaId ? CA.plantillas.lista.find(function (x) { return x.id === plantillaId; }) : null;
    const h = UI.hoja({ titulo: pl ? 'Plantilla: ' + pl.nombre : 'Nuevo cronograma', clase: 'chica', html: '<form class="form" novalidate autocomplete="off"><label class="campo-g"><span>Título</span><input class="campo" id="n-titulo" maxlength="120" autofocus placeholder="' + e(pl ? pl.nombre : 'Nombre del proyecto o evento') + '"></label>' +
      '<label class="campo-g"><span>Fecha de inicio</span><input class="campo" id="n-inicio" type="date" value="' + U.hoy() + '"></label>' + (pl ? '<p class="nota">Trae ' + U.plural(CA.captura.analizar(pl.texto, {}).acts.length, 'actividad', 'actividades') + ' de ejemplo que puedes cambiar.</p>' : '') + '</form>',
      pie: '<button type="button" class="btn" data-cerrar>Cancelar</button><button type="button" class="btn pri" id="n-ok">Crear</button>' });
    const crear = async function () {
      const titulo = $('#n-titulo', h.cuerpo).value.trim(), inicio = $('#n-inicio', h.cuerpo).value;
      const ini = U.esFecha(inicio) ? inicio : U.hoy();
      const doc = pl ? CA.plantillas.crear(pl.id, { titulo: titulo || pl.nombre, inicio: ini }) : M.nuevo({ titulo: titulo || 'Cronograma sin título', inicio: ini });
      h.cerrar();
      await app.crear(doc);
    };
    $('#n-ok', h.pie).addEventListener('click', crear);
    h.cuerpo.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); crear(); });
  }
  Gal.ejemplo = function () {
    const cal = CA.cal.crear(null), hoy = U.hoyDia();
    const doc = CA.plantillas.crear('evento', { titulo: 'Ejemplo: Feria de servicios en la colonia', inicio: U.deDia(cal.sumar(hoy, -6)) });
    doc.org = 'Comité organizador';
    [100, 80, 50, 0].forEach(function (v, i) { if (doc.acts[i]) doc.acts[i].avance = v; });
    doc.ejemplo = true;
    return doc;
  };

  Object.assign(app.acc, {
    abrir: function (b) { app.abrir(b.dataset.id); },
    nuevo: function () { hojaNuevo(null); },
    plantilla: function (b) { hojaNuevo(b.dataset.id); },
    'pegar-lista': async function () { const doc = M.nuevo({ titulo: 'Cronograma sin título' }); await app.crear(doc); app.acc.captura(); },
    tema: function () { const orden = ['auto', 'crema', 'oscuro'], t = orden[(orden.indexOf(UI.temaActual()) + 1) % 3]; UI.tema(t); UI.aviso('Apariencia: ' + { auto: 'automática', crema: 'crema', oscuro: 'oscura' }[t]); },
    importar: async function () {
      const f = await P.pedirArchivo('.json,.cronoactiv,application/json');
      if (!f) return;
      try {
        if (f.size > 12e6) throw new Error('El archivo es demasiado grande.');
        const hechos = await A.importar(await f.text());
        if (hechos.length === 1) { app.abrirDoc(hechos[0]); UI.aviso('Cronograma importado'); }
        else { app.lista = await A.lista(); app.pintar(); UI.aviso(U.plural(hechos.length, 'cronograma importado', 'cronogramas importados')); }
      } catch (err) { UI.aviso(err.message, { tipo: 'alerta', ms: 6000 }); }
    },
    respaldo: async function () { P.descargar(await A.respaldo(), 'cronoactiv-respaldo-' + U.hoy() + '.json'); },
    'abrir-enlace': function () {
      const h = UI.hoja({ titulo: 'Abrir un enlace', clase: 'chica', html: '<p class="parrafo">Pega aquí el enlace de CronoActiv que te enviaron.</p><textarea class="campo mono" id="en-txt" rows="4" autofocus spellcheck="false" placeholder="https://…#c=…"></textarea>', pie: '<button type="button" class="btn" data-cerrar>Cancelar</button><button type="button" class="btn pri" id="en-ok">Abrir</button>' });
      $('#en-ok', h.pie).addEventListener('click', function () {
        const t = $('#en-txt', h.cuerpo).value.trim(), i = t.indexOf('#');
        const frag = i >= 0 ? CA.codec.leerFragmento(t.slice(i).replace(/\s+/g, '')) : null;
        if (!frag) return UI.aviso('Ese texto no es un enlace de CronoActiv.', { tipo: 'alerta' });
        if (frag.tipo === 'error') return UI.aviso(frag.texto, { tipo: 'alerta', ms: 6000 });
        h.cerrar();
        CA.visor.abrir(frag);
      });
    },
    'doc-menu': function (b) {
      const id = b.dataset.id, meta = (app.lista || []).find(function (x) { return x.id === id; });
      if (!meta) return;
      const h = UI.hoja({ titulo: meta.titulo, clase: 'chica', html: '<div class="opciones"><button type="button" class="opcion" data-o="abrir">' + ico('lapiz') + '<span><b>Abrir</b></span></button><button type="button" class="opcion" data-o="duplicar">' + ico('copiar') + '<span><b>Duplicar</b></span></button><button type="button" class="opcion" data-o="archivo">' + ico('archivo') + '<span><b>Descargar archivo</b><small>Para pasarlo a otro dispositivo</small></span></button><button type="button" class="opcion" data-o="borrar">' + ico('papelera') + '<span><b>Eliminar</b></span></button></div>' });
      h.cuerpo.addEventListener('click', async function (ev) {
        const o = ev.target.closest('[data-o]');
        if (!o) return;
        const d = await A.leer(id);
        if (!d) { h.cerrar(); return app.irGaleria(); }
        if (o.dataset.o === 'abrir') { h.cerrar(); return app.abrirDoc(d); }
        if (o.dataset.o === 'archivo') { h.cerrar(); return P.descargar(A.archivoDe(d), E.nombreArchivo(d.titulo, 'cronoactiv.json')); }
        if (o.dataset.o === 'duplicar') {
          d.id = U.id(10); d.titulo = U.recorta(d.titulo + ' (copia)', 120); d.nube = null; d.creado = d.modificado = Date.now(); delete d.ejemplo;
          await A.guardar(d); h.cerrar(); app.lista = await A.lista(); app.pintar(); return UI.aviso('Copia creada');
        }
        if (o.dataset.o === 'borrar') {
          const si = await UI.confirmar({ titulo: 'Eliminar cronograma', texto: 'Se borrará «' + d.titulo + '» de este dispositivo.' + (d.nube && CA.nube.configurada() ? ' También dejará de funcionar su QR vivo.' : '') + ' Esta acción no se puede deshacer.', si: 'Eliminar', peligro: true });
          if (!si) return;
          if (d.nube && CA.nube.activa()) { try { await CA.nube.borrar(d); } catch (err) { /* se limpiará después */ } }
          await A.borrar(id); h.cerrar(); app.lista = await A.lista(); app.pintar();
        }
      });
    }
  });
})();
