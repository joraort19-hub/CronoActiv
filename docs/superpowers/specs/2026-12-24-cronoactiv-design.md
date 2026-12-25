# CronoActiv: diseño de la versión 1

> **Nota de la versión 1.0.1 (24 de diciembre de 2026):** la app se publica sin servidor. El QR vivo descrito aquí
> sigue en el código y probado contra un Postgres local, pero está apagado y no aparece en la interfaz.
> Cómo encenderlo: sección «Servidor del QR vivo» del README.

Fecha: 24 de diciembre de 2026.

## Intención
App web para armar, compartir y dar seguimiento a cronogramas de actividades desde
celular, tableta o PC. La diferencia que se busca es la combinación: sin cuenta, sin
conexión, un QR que no depende de nadie, una versión vigente que se puede consultar
siempre y una salida con formato oficial.

## Metas
- Crear un cronograma en menos de un minuto (captura por texto o pegado desde Excel).
- Fechas correctas: días hábiles, festivos del artículo 74 de la LFT, inhábiles propios,
  actividades encadenadas.
- Compartir por QR de dos formas: autocontenido (copia fiel, sin servidor) y vivo
  (versión vigente, con marcado de avances).
- Exportar a PDF (carta u oficio, con membrete y firmas), Word, Excel, imagen y calendario.
- Funcionar sin conexión e instalarse en la pantalla de inicio.

## Fuera de alcance en la versión 1
Cuentas y roles, edición simultánea por varias personas, notificaciones push,
arrastrar barras en el Gantt, dictado por voz, tiendas de apps.

## Lo que haría fracasar la versión aunque "funcione"
- Pedir registro para ver o compartir un cronograma.
- Que el servidor pueda leer el contenido de un cronograma.
- Que un impreso viejo se confunda con la versión vigente.
- Texto desbordado o cortado en el PDF.

## Enfoques considerados
- A. Local, sin servidor: datos en el dispositivo, QR con el cronograma dentro.
- B. Local + nube ligera: lo anterior más un enlace corto a la versión vigente.
- C. Plataforma con cuentas y roles.

Elegido por el usuario: A como base con B añadido. Quien escanea necesita ver siempre la
versión vigente y marcar avances, así que B entra en la versión 1. C queda descartado
mientras no sea un sistema institucional de varias áreas.

## Decisiones de construcción (mías, corregibles)
- Mismo esquema que Trazo y Criatura: `fuente/src/NN_*.js` en JavaScript sin framework,
  `build.py` que genera una página única y una app instalable.
- Guardado en IndexedDB; respaldo en archivo `.cronoactiv`.
- QR autocontenido: formato compacto + deflate + base 43 en modo alfanumérico del QR
  (un 29 % más de capacidad que base64 en modo byte). Los enlaces usan base64url.
- QR vivo: el contenido se cifra en el dispositivo con AES-GCM de 256 bits. La clave
  viaja en el fragmento del enlace (`#v=id.clave`), que el navegador no envía al servidor.
  El servidor guarda solo texto cifrado.
- Tres niveles de acceso por enlace, sin cuentas: consulta (id + clave), avance (además
  un token de avance) y edición (token que solo vive en el dispositivo del autor).
- Servidor: Postgres de Supabase, tablas con RLS sin políticas y cuatro funciones RPC
  `SECURITY DEFINER` que validan los tokens por su SHA-256.
- Los visores consultan cada 25 s y al volver a la pestaña. Sin websockets.
- PDF generado en el dispositivo con jsPDF (Helvetica); texto fuera de Windows-1252 se
  sustituye.
- Impresos verificables: cada PDF lleva un QR, el número de versión y una huella
  SHA-256 corta. Al escanearlo se ve si el impreso sigue vigente.

## Datos
Documento: título, descripción, organización, fecha de inicio, calendario laboral,
fases, actividades, línea base, membrete, bitácora y datos de nube.
Actividad: nombre, responsable, fase, anclaje (`fecha` fija o `tras` predecesoras con
desfase), duración en días (0 = hito), avance, notas.

## Pendiente de decisión del usuario
- Dónde se publica (repositorio `CronoActiv` en GitHub Pages).
- Dónde vive el servidor del QR vivo (el plan gratuito de Supabase ya tiene sus 2
  proyectos activos).
