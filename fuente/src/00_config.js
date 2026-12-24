/* CronoActiv · 00_config.js · lo único que cambia entre instalaciones */
(function () {
  'use strict';
  const CA = (globalThis.CA = globalThis.CA || {});
  CA.config = {
    /* Dirección pública de la app. A ella apuntan los QR cuando la app se abre desde un
       archivo suelto o desde la versión de prueba dentro de Claude. */
    urlPublica: 'https://joraort19-hub.github.io/CronoActiv/',
    /* Servidor del QR vivo: proyecto "CronoActiv" de Supabase con backend/supabase.sql aplicado.
       La clave es la publicable (pensada para ir en el navegador): solo permite llamar a las cuatro
       funciones ca_*, y el contenido viaja cifrado. Con los dos campos vacíos la función se apaga. */
    nube: { url: 'https://servidor-retirado.invalid', clave: 'CLAVE_RETIRADA' }
  };
  if (globalThis.CA_CONFIG) {
    if (globalThis.CA_CONFIG.urlPublica) CA.config.urlPublica = globalThis.CA_CONFIG.urlPublica;
    if (globalThis.CA_CONFIG.nube) CA.config.nube = globalThis.CA_CONFIG.nube;
  }
})();
