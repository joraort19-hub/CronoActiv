/* CronoActiv · 00_config.js · lo único que cambia entre instalaciones */
(function () {
  'use strict';
  const CA = (globalThis.CA = globalThis.CA || {});
  CA.config = {
    /* Dirección pública de la app. A ella apuntan los QR cuando la app se abre desde un
       archivo suelto o desde la versión de prueba dentro de Claude. */
    urlPublica: 'https://joraort19-hub.github.io/CronoActiv/',
    /* Servidor del QR vivo (proyecto de Supabase con backend/supabase.sql aplicado).
       Con los dos campos vacíos la función queda apagada y la app lo dice. */
    nube: { url: '', clave: '' }
  };
  if (globalThis.CA_CONFIG) {
    if (globalThis.CA_CONFIG.urlPublica) CA.config.urlPublica = globalThis.CA_CONFIG.urlPublica;
    if (globalThis.CA_CONFIG.nube) CA.config.nube = globalThis.CA_CONFIG.nube;
  }
})();
