# CronoActiv v1: plan de implementación

**Meta:** app web instalable para cronogramas con QR autocontenido, QR vivo cifrado y exportaciones.

**Arquitectura:** JavaScript sin framework en `fuente/src/NN_*.js`, cada archivo cuelga su
módulo de `globalThis.CA`. Los módulos de lógica no tocan el DOM y se prueban en Node.
`build.py` une todo en una página única y arma la app instalable.

**Tecnología:** JS (ES2020), IndexedDB, WebCrypto, CompressionStream, jsPDF 4.2.1,
qrcode-generator 2.0.4, Postgres 16 (Supabase) para el QR vivo.

**Especificación:** `docs/superpowers/specs/2026-12-24-cronoactiv-design.md`

## Restricciones globales
- Interfaz en español. Fondo nunca blanco puro (crema por defecto, tema oscuro).
- Sin llamadas a red salvo el QR vivo. Sin cuentas.
- Fechas como `AAAA-MM-DD` y, para calcular, como número de día desde 1970-01-01 UTC.
- Nada de `alert/confirm/prompt` (el artefacto de Claude los bloquea): diálogos propios.

## Foco de revisión
1. Actividad que empieza en día inhábil o festivo: se recorre al siguiente hábil.
2. Dependencia circular: no se cuelga; avisa y trata la actividad como de fecha fija.
3. Texto con emojis o símbolos fuera de Windows-1252 en el PDF: no rompe ni descuadra.
4. Cronograma demasiado grande para un QR: se avisa y se ofrece archivo o QR vivo.
5. Token de avance o de edición incorrecto en el servidor: rechazado, sin filtrar datos.

## Archivos y responsabilidades
| Archivo | Responsabilidad | Produce |
|---|---|---|
| `01_util.js` | ids, fechas, base64url, base 43, sha256, deflate | `CA.util` |
| `02_calendario.js` | festivos MX, días hábiles | `CA.cal.festivosMX(año)`, `CA.cal.crear(cfg)` |
| `03_modelo.js` | documento, planificador, estados, choques, base | `CA.modelo` |
| `04_captura.js` | texto y pegado tabular a actividades | `CA.captura.analizar(texto, opc)` |
| `05_plantillas.js` | plantillas en sintaxis de captura | `CA.plantillas` |
| `06_almacen.js` | IndexedDB, respaldo | `CA.almacen` |
| `07_codec.js` | formato compacto, enlaces, huella | `CA.codec` |
| `08_qr.js` | matriz QR, SVG y lienzo | `CA.qr` |
| `09_nube.js` | cifrado, RPC, cola sin conexión | `CA.nube` |
| `10_zip.js` … `15_imagen.js` | ZIP, XLSX, DOCX, ICS, PDF, PNG | `CA.exp.*` |
| `20_ui_base.js` … `25_visor.js` | interfaz | `CA.ui`, `CA.app` |
| `30_boot.js` | arranque y rutas por fragmento | |
| `backend/supabase.sql` | tablas y RPC | `ca_publicar`, `ca_leer`, `ca_avance`, `ca_borrar` |

## Tareas
1. **Fechas y modelo.** Pruebas en `pruebas/unit/01_fechas.test.mjs`: festivos de 2026,
   2027 y 2030; `sumar` salta fines de semana y festivos; cascada de dependencias; ciclo;
   estados; choques; reprogramar conserva la separación en días hábiles.
2. **Captura y plantillas.** `02_captura.test.mjs`: comas, tabuladores, encabezados,
   fases, rangos de fechas, hitos, porcentaje; todas las plantillas se analizan sin avisos.
3. **Códec y QR.** `03_codec.test.mjs`: ida y vuelta exacta; base 43; huella estable;
   tamaño medido con 10, 30 y 60 actividades.
4. **Exportaciones.** `04_export.test.mjs` genera archivos; `validar_export.py` los abre con
   openpyxl, python-docx, LibreOffice, pypdf y pdftotext; el PDF se convierte a imagen y
   se revisa a la vista.
5. **Nube.** `backend/supabase.sql` cargado en Postgres 16 local; `puente_nube.mjs` expone
   `/rest/v1/rpc/*`; pruebas de publicar, leer, avance, conflicto y tokens incorrectos.
6. **Interfaz y app instalable.** `e2e/bateria.py` con Chrome a 390, 820 y 1440 px.
7. **Publicación.** Artefacto privado de prueba; GitHub Pages y Supabase cuando el
   usuario lo autorice.

Ejecución: en esta misma sesión, tarea por tarea.
