# CronoActiv

App web para armar, compartir y dar seguimiento a cronogramas de actividades desde celular, tableta o PC.
Sin cuenta, sin instalación obligatoria y con modo sin conexión.

- **App:** https://joraort19-hub.github.io/CronoActiv/
- **Versión:** 1.0.1
- **Servidor:** ninguno. La app es una página estática y no se conecta a ningún servicio externo.

## Qué hace

- Captura rápida: una actividad por línea (`Convocatoria, 3 días, Ana`) o celdas pegadas desde Excel.
- Fechas en días hábiles, con los días de descanso obligatorio de México (artículo 74 de la LFT) e inhábiles propios.
- Actividades encadenadas: si una se recorre, las siguientes también.
- Vistas Hoy, Lista, Gantt y Calendario; plan original contra plan actual; aviso de personas con dos actividades a la vez.
- **QR sin internet:** el código lleva el cronograma completo dentro.
- **QR vivo (apagado en esta versión):** un código que siempre abre la versión vigente y, con el enlace de avances, permite
  marcar progreso desde el teléfono. Necesita un servidor; mientras no haya uno configurado, la app no lo ofrece.
- Impresos verificables: el PDF lleva QR, versión y huella; al escanearlo se sabe si sigue vigente.
- Exporta a PDF (carta u oficio, con membrete y firmas), Word, Excel, imagen, calendario (.ics) y CSV.

## Estructura

| Ruta | Contenido |
|---|---|
| `index.html`, `sw.js`, `manifest.webmanifest`, `iconos/` | La app instalable tal como se sirve. Se generan; no se editan a mano. |
| `fuente/src/` | Código, un módulo por archivo (`NN_nombre.js`), sin framework. |
| `fuente/css/app.css` | Estilos. |
| `fuente/vendor/` | jsPDF 4.2.1, qrcode-generator 2.0.4 y las dos fuentes (licencias MIT y OFL). |
| `fuente/build.py` | Construcción. |
| `fuente/pruebas/` | Pruebas unitarias (Node), validación de archivos exportados y batería de navegador. |
| `backend/supabase.sql` | Tablas y funciones del servidor del QR vivo, para cuando se quiera encender. Hoy no está aplicado en ningún lado. |
| `docs/` | Diseño y plan de la versión 1. |

## Construir

```bash
cd fuente
python3 build.py          # dist/app (instalable), dist/CronoActiv.html (página única), dist/artefacto
python3 build.py raiz     # además copia la app a la raíz del repositorio para GitHub Pages
```

Para publicar una versión nueva: sube `CA.VERSION` en `fuente/src/01_util.js`, ejecuta `python3 build.py raiz` y sube los cambios a `main`.
GitHub Pages publica desde la rama `main`, carpeta raíz, y tarda cerca de un minuto en actualizarse.
El nombre de la caché del modo sin conexión cambia solo con cada construcción.

## Probar

```bash
cd fuente
pruebas/levantar_pg.sh && node pruebas/puente_nube.mjs &   # Postgres local desechable y puente, para las pruebas del QR vivo
node --test pruebas/unit/*.test.mjs                 # lógica (33 pruebas; la del servidor real se omite si no se indica uno)
python3 pruebas/validar_export.py                   # abre los archivos exportados con herramientas independientes
python3 pruebas/e2e/bateria.py                      # Chrome: celular, tableta y PC (incluye el estado sin servidor)
python3 pruebas/e2e/publicada.py                    # la app ya publicada: sin servidor y sin peticiones a otros dominios
```

Las pruebas del QR vivo usan un Postgres local, no un servicio externo. Para probar contra un servidor real, indícalo por
variables de entorno (nada de esto se guarda en el código):

```bash
CA_REAL=1 CA_NUBE_URL=https://... CA_NUBE_CLAVE=... node --test pruebas/unit/06_nube_real.test.mjs
CA_NUBE_URL=https://... CA_NUBE_CLAVE=... python3 pruebas/e2e/real_vivo.py
```

## Servidor del QR vivo

**Apagado.** Desde la versión 1.0.1 la app no trae servidor: `nube` está vacío en `fuente/src/00_config.js`, la hoja de
compartir no muestra la pestaña del QR vivo y ninguna petición sale del dominio de la app. Todo lo demás funciona igual.

El código del QR vivo sigue en el repositorio y está probado contra un Postgres local. Para encenderlo:

1. Aplica `backend/supabase.sql` en un Postgres que publique sus funciones en `<url>/rest/v1/rpc/` (Supabase lo hace así;
   en un servidor propio sirve PostgREST detrás de un proxy con esa ruta).
2. Escribe la dirección y la clave pública en `nube` dentro de `fuente/src/00_config.js`.
3. Construye y publica.

La clave pública está pensada para ir en el navegador: solo permite llamar a `ca_publicar`, `ca_leer`, `ca_avance` y
`ca_borrar`. Las tablas tienen RLS sin políticas, así que nadie las lee ni escribe directamente, y el contenido viaja
cifrado desde el dispositivo (AES-GCM de 256 bits).

## Límites conocidos

- El QR sin internet admite hasta unas 150 actividades de nombres normales; con más, la app ofrece el enlace o el archivo.
- El PDF usa Helvetica: los emojis y símbolos fuera de Latin-1 se sustituyen o se omiten.
- En el Gantt las barras no se arrastran; las fechas se cambian en la hoja de la actividad.
- Sin QR vivo, quien escanea ve la copia del día en que se generó el código; para saber si sigue vigente se compara la huella del impreso.
- Cuando se encienda, el QR vivo no tendrá cuentas: quien tenga el enlace de avances podrá marcar avances. El autor puede apagarlos o dejar de compartir.
