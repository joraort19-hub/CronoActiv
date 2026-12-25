/* CronoActiv · 00_config.js · lo único que cambia entre instalaciones */
(function () {
  'use strict';
  const CA = (globalThis.CA = globalThis.CA || {});
  CA.config = {
    /* Dirección pública de la app. A ella apuntan los QR cuando la app se abre desde un
       archivo suelto o desde la versión de prueba dentro de Claude. */
    urlPublica: 'https://joraort19-hub.github.io/CronoActiv/',
    /* Servidor del QR vivo. Vacío = apagado: la app no ofrece el QR vivo ni se conecta a ningún servidor.
       Para encenderlo, aplica el SQL de la carpeta backend/ en un Postgres que publique las cuatro funciones ca_*
       en <url>/rest/v1/rpc/ y escribe aquí su dirección y su clave pública (la que puede ir en el navegador). */
    nube: { url: '', clave: '' }
  };
  if (globalThis.CA_CONFIG) {
    if (globalThis.CA_CONFIG.urlPublica) CA.config.urlPublica = globalThis.CA_CONFIG.urlPublica;
    if (globalThis.CA_CONFIG.nube) CA.config.nube = globalThis.CA_CONFIG.nube;
  }
})();
