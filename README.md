# CronoActiv

App web para armar, compartir y dar seguimiento a cronogramas de actividades desde celular, tableta o PC.
Sin cuenta, sin instalación obligatoria y con modo sin conexión.

- **App:** https://joraort19-hub.github.io/CronoActiv/
- **Versión:** 1.0.0

## Qué hace

- Captura rápida: una actividad por línea (`Convocatoria, 3 días, Ana`) o celdas pegadas desde Excel.
- Fechas en días hábiles, con los días de descanso obligatorio de México (artículo 74 de la LFT) e inhábiles propios.
- Actividades encadenadas: si una se recorre, las siguientes también.
- Vistas Hoy, Lista, Gantt y Calendario; plan original contra plan actual; aviso de personas con dos actividades a la vez.
- **QR sin internet:** el código lleva el cronograma completo dentro.
- **QR vivo:** un código que siempre abre la versión vigente y, con el enlace de avances, permite marcar progreso desde el teléfono.
  El contenido se cifra en el dispositivo (AES-GCM de 256 bits); el servidor solo guarda texto ilegible.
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
| `backend/supabase.sql` | Tablas y funciones del servidor del QR vivo. |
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
node --test pruebas/unit/*.test.mjs                 # lógica (30 pruebas; la del servidor real se omite sin CA_REAL)
CA_REAL=1 node --test pruebas/unit/06_nube_real.test.mjs   # contra el servidor real; borra lo que crea
python3 pruebas/validar_export.py                   # abre los archivos exportados con herramientas independientes
pruebas/levantar_pg.sh                              # Postgres local desechable para el QR vivo
python3 pruebas/e2e/bateria.py                      # Chrome: celular, tableta y PC
python3 pruebas/e2e/publicada.py                    # la app ya publicada, con el servidor real; borra lo que crea
```

## Servidor del QR vivo

Proyecto de Supabase `CronoActiv`. La dirección y la clave publicable están en `fuente/src/00_config.js`.
La clave publicable está pensada para ir en el navegador: solo permite llamar a `ca_publicar`, `ca_leer`,
`ca_avance` y `ca_borrar`. Las tablas tienen RLS sin políticas, así que nadie las lee ni escribe directamente.
Para usar otro servidor, aplica `backend/supabase.sql` y cambia esos dos valores.

## Límites conocidos

- El QR sin internet admite hasta unas 150 actividades de nombres normales; con más, la app ofrece el QR vivo, el enlace o el archivo.
- El PDF usa Helvetica: los emojis y símbolos fuera de Latin-1 se sustituyen o se omiten.
- En el Gantt las barras no se arrastran; las fechas se cambian en la hoja de la actividad.
- El QR vivo no tiene cuentas: quien tenga el enlace de avances puede marcar avances. El autor puede apagarlos o dejar de compartir.
