/* CronoActiv · 05_plantillas.js · plantillas escritas en la misma sintaxis de la captura rápida */
(function () {
  'use strict';
  const CA = globalThis.CA;
  const T = (CA.plantillas = {});

  T.lista = [
    { id: 'evento', nombre: 'Evento o ceremonia', icono: 'estrella', descripcion: 'De la planeación al cierre, con hito el día del evento.', texto:
      '# Planeación\n' +
      'Definir objetivo, fecha y sede, 2 días, Coordinación\n' +
      'Presupuesto y autorizaciones, 3 días, Administración\n' +
      'Lista de invitados y programa, 2 días, Coordinación\n' +
      '# Preparación\n' +
      'Invitaciones y confirmaciones, 5 días, Comunicación\n' +
      'Contratar mobiliario, sonido y servicios, 4 días, Logística, tras 3\n' +
      'Diseño e impresión de materiales, 4 días, Comunicación, en paralelo\n' +
      'Recorrido y prueba en sede, 1 día, Logística\n' +
      '# Evento\n' +
      'Montaje, 1 día, Logística\n' +
      'Día del evento, hito, Coordinación\n' +
      '# Cierre\n' +
      'Desmontaje y devoluciones, 1 día, Logística\n' +
      'Informe y comprobación de gastos, 3 días, Administración' },
    { id: 'curso', nombre: 'Curso o capacitación', icono: 'libro', descripcion: 'Convocatoria, sesiones y constancias.', texto:
      '# Diseño\n' +
      'Detección de necesidades, 3 días, Coordinación académica\n' +
      'Temario y materiales, 5 días, Instructor\n' +
      '# Convocatoria\n' +
      'Publicar convocatoria, 1 día, Comunicación\n' +
      'Registro de participantes, 1 semana, Coordinación académica\n' +
      'Preparar aula, equipo y listas, 2 días, Logística\n' +
      '# Impartición\n' +
      'Sesión 1, 1 día, Instructor\n' +
      'Sesión 2, 1 día, Instructor\n' +
      'Sesión 3, 1 día, Instructor\n' +
      'Evaluación, 1 día, Instructor\n' +
      '# Cierre\n' +
      'Constancias, 3 días, Coordinación académica\n' +
      'Entrega de constancias, hito, Coordinación académica\n' +
      'Informe de resultados, 2 días, Coordinación académica' },
    { id: 'software', nombre: 'Proyecto de software', icono: 'codigo', descripcion: 'Análisis, desarrollo por entregas, pruebas y salida.', texto:
      '# Análisis\n' +
      'Levantamiento de requisitos, 5 días, Análisis\n' +
      'Diseño de arquitectura y datos, 4 días, Arquitectura\n' +
      'Prototipo de pantallas, 4 días, Diseño, en paralelo\n' +
      'Aprobación del alcance, hito, Cliente\n' +
      '# Desarrollo\n' +
      'Entrega 1: base y autenticación, 2 semanas, Desarrollo\n' +
      'Entrega 2: funciones principales, 2 semanas, Desarrollo\n' +
      'Entrega 3: reportes y ajustes, 2 semanas, Desarrollo\n' +
      '# Pruebas\n' +
      'Pruebas funcionales y de seguridad, 1 semana, Calidad\n' +
      'Correcciones, 4 días, Desarrollo\n' +
      'Pruebas de aceptación, 3 días, Cliente\n' +
      '# Salida\n' +
      'Despliegue a producción, 1 día, Infraestructura\n' +
      'Capacitación a usuarios, 2 días, Análisis\n' +
      'Cierre y entrega de documentación, hito, Coordinación' },
    { id: 'obra', nombre: 'Obra o mantenimiento', icono: 'casco', descripcion: 'Levantamiento, compras, ejecución y entrega.', texto:
      '# Preparación\n' +
      'Levantamiento y diagnóstico, 2 días, Supervisión\n' +
      'Presupuesto y cotizaciones, 4 días, Administración\n' +
      'Autorización, hito, Dirección\n' +
      'Compra de materiales, 5 días, Administración\n' +
      '# Ejecución\n' +
      'Trabajos preliminares y protección del área, 2 días, Cuadrilla\n' +
      'Trabajos principales, 2 semanas, Cuadrilla\n' +
      'Acabados y limpieza, 4 días, Cuadrilla\n' +
      '# Entrega\n' +
      'Revisión y lista de pendientes, 1 día, Supervisión\n' +
      'Corrección de pendientes, 2 días, Cuadrilla\n' +
      'Entrega y acta, hito, Supervisión' },
    { id: 'compra', nombre: 'Compra o contratación', icono: 'carpeta', descripcion: 'Requisición, cotización, fallo y recepción.', texto:
      'Requisición y justificación, 2 días, Área solicitante\n' +
      'Suficiencia presupuestal, 3 días, Finanzas\n' +
      'Investigación de mercado y cotizaciones, 5 días, Adquisiciones\n' +
      'Cuadro comparativo y dictamen, 3 días, Adquisiciones\n' +
      'Fallo o adjudicación, hito, Comité\n' +
      'Firma de contrato o pedido, 3 días, Jurídico\n' +
      'Entrega de bienes o inicio del servicio, 10 días, Proveedor\n' +
      'Recepción y verificación, 2 días, Área solicitante\n' +
      'Trámite de pago, 5 días, Finanzas' },
    { id: 'campana', nombre: 'Campaña de difusión', icono: 'megafono', descripcion: 'Mensaje, piezas, publicación y medición.', texto:
      '# Estrategia\n' +
      'Objetivo, público y mensaje, 2 días, Comunicación\n' +
      'Calendario de publicaciones, 2 días, Comunicación\n' +
      '# Producción\n' +
      'Diseño de piezas gráficas, 5 días, Diseño\n' +
      'Video y fotografía, 5 días, Audiovisual, en paralelo\n' +
      'Revisión y aprobación, 2 días, Dirección\n' +
      '# Difusión\n' +
      'Lanzamiento, hito, Comunicación\n' +
      'Publicaciones en redes y medios, 2 semanas, Comunicación\n' +
      '# Medición\n' +
      'Informe de alcance y resultados, 3 días, Comunicación' },
    { id: 'escolar', nombre: 'Proyecto escolar o tesis', icono: 'birrete', descripcion: 'Del tema a la presentación final.', texto:
      'Elegir tema y delimitarlo, 3 días\n' +
      'Buscar y leer fuentes, 2 semanas\n' +
      'Esquema y aprobación del asesor, 3 días\n' +
      'Primer borrador, 3 semanas\n' +
      'Revisión del asesor, 1 semana\n' +
      'Correcciones, 1 semana\n' +
      'Versión final y formato, 4 días\n' +
      'Preparar presentación, 3 días\n' +
      'Presentación o examen, hito' },
    { id: 'semana', nombre: 'Plan de la semana', icono: 'calendario', descripcion: 'Cinco días con una actividad por día para empezar a llenar.', texto:
      'Lunes: pendientes y prioridades, 1 día\n' +
      'Martes: avance de tareas, 1 día\n' +
      'Miércoles: reuniones y seguimiento, 1 día\n' +
      'Jueves: avance de tareas, 1 día\n' +
      'Viernes: cierre y reporte de la semana, 1 día' }
  ];

  T.crear = function (id, opc) {
    const p = T.lista.find(function (x) { return x.id === id; });
    if (!p) return null;
    opc = opc || {};
    const doc = CA.modelo.nuevo({ titulo: opc.titulo || p.nombre, inicio: opc.inicio });
    const cal = CA.cal.crear(doc.cal);
    doc.inicio = CA.util.deDia(cal.sig(CA.util.aDia(doc.inicio)));
    const res = CA.captura.analizar(p.texto, { inicio: doc.inicio, cal: cal });
    CA.captura.aplicar(doc, res, { encadenar: true });
    return doc;
  };
})();
