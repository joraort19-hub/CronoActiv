import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cargar, ejemplo, RAIZ } from './cargar.mjs';
const require = createRequire(process.env.CA_NODE_MODULES || '/home/claude/vend/'); // carpeta con node_modules (pg, jspdf)
globalThis.jspdf = require('jspdf');
const CA = cargar(19), U = CA.util, M = CA.modelo, E = CA.exp;
const SAL = path.join(RAIZ, 'pruebas/salida');
fs.mkdirSync(SAL, { recursive: true });
const BASE = 'https://joraort19-hub.github.io/CronoActiv/';
// PNG de 2x1 pixeles para probar logotipo
const LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAD0lEQVR4AWP4z8DwHwQBEPgD/U6VwW8AAAAASUVORK5CYII=';

export function docCompleto(n) {
  const d = n ? ejemplo(CA, n) : CA.plantillas.crear('evento', { inicio: '2027-01-11', titulo: 'Feria de servicios municipales en la colonia Progreso: jornada de atención, trámites y actividades comunitarias' });
  d.org = 'Dirección de Atención Ciudadana'; d.descripcion = 'Cronograma general de la jornada. Incluye la planeación, la preparación de sedes, el día del evento y el cierre administrativo con la comprobación de gastos.';
  d.membrete = { logo: LOGO, lineas: ['H. Ayuntamiento Municipal', 'Secretaría de Planeación y Desarrollo', 'Unidad de Soluciones Tecnológicas'], pie: 'Av. Principal s/n, Centro · Tel. 000 000 0000',
    firmas: [{ rol: 'Elaboró', nombre: 'Ana Torres Méndez', cargo: 'Jefa de Logística' }, { rol: 'Revisó', nombre: 'Luis Hernández Ruiz', cargo: 'Coordinador de Atención Ciudadana y Vinculación Comunitaria' }, { rol: 'Autorizó', nombre: 'María Fernanda de la Cruz Santibáñez', cargo: 'Directora' }] };
  d.acts[0].avance = 100; d.acts[1].avance = 100; d.acts[2].avance = 60; d.acts[3].avance = 20;
  d.acts[2].notas = 'Pendiente la confirmación de dos dependencias invitadas → se resuelve el lunes 🙂';
  d.acts[4].nombre = 'Contratar mobiliario, sonido, lonas, sillas, sanitarios portátiles y servicio de limpieza para las tres sedes simultáneas del evento';
  d.acts[4].resp = 'Logística, Administración y Servicios Generales';
  return M.normalizar(d);
}

test('XLSX, DOCX, ICS, CSV y PDF se generan', async () => {
  const d = docCompleto(), plan = M.calcular(d, '2027-01-20');
  M.fijarBase(d, M.calcular(d, '2027-01-11')); d.acts[5].dur += 2;
  const plan2 = M.calcular(d, '2027-01-20');
  fs.writeFileSync(path.join(SAL, 'evento.xlsx'), E.xlsx(d, plan2));
  fs.writeFileSync(path.join(SAL, 'evento.docx'), E.docx(d, plan2, { papel: 'carta', horizontal: true }));
  fs.writeFileSync(path.join(SAL, 'evento-oficio.docx'), E.docx(d, plan2, { papel: 'oficio', horizontal: false }));
  const ics = E.ics(d, plan2, { recordatorio: true, ahora: Date.UTC(2027, 0, 20, 12) });
  fs.writeFileSync(path.join(SAL, 'evento.ics'), ics);
  assert.ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75), 'líneas plegadas a 75 octetos');
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, d.acts.length);
  fs.writeFileSync(path.join(SAL, 'evento.csv'), E.csv(d, plan2));
  const q = await CA.codec.partesQR(d, BASE);
  const m = CA.qr.matriz(q.prefijo, q.carga, 'L');
  assert.ok(m);
  const nb = CA.nube.crearClaves(), vivo = CA.nube.enlaces(nb, BASE).impreso(3);
  const pv = E.pdf(d, plan2, { qr: { matriz: CA.qr.matriz(vivo, null, 'M'), leyenda: 'Escanea para ver la versión vigente' }, version: 3 });
  assert.equal(pv.caQR, 'titulo');
  fs.writeFileSync(path.join(SAL, 'evento-vivo.pdf'), Buffer.from(pv.output('arraybuffer')));
  for (const [nombre, o] of [['carta-h', { papel: 'carta', horizontal: true }], ['carta-v', { papel: 'carta', horizontal: false }], ['oficio-h', { papel: 'oficio', horizontal: true, crema: false }]]) {
    const pdf = E.pdf(d, plan2, Object.assign({ qr: { matriz: m, leyenda: 'Escanea para abrir este cronograma en tu teléfono' }, version: 3 }, o));
    fs.writeFileSync(path.join(SAL, 'evento-' + nombre + '.pdf'), Buffer.from(pdf.output('arraybuffer')));
  }
  const cartel = E.cartel(d, plan2, { matriz: m, leyenda: 'Escanea para ver la versión vigente', sub: 'El código abre el cronograma en el navegador del teléfono. No hace falta instalar nada ni registrarse.' });
  fs.writeFileSync(path.join(SAL, 'evento-cartel.pdf'), Buffer.from(cartel.output('arraybuffer')));
  fs.writeFileSync(path.join(SAL, 'evento.json'), JSON.stringify({ doc: d, plan: Object.fromEntries(d.acts.map(a => [a.id, [U.deDia(plan2.por[a.id].ini), U.deDia(plan2.por[a.id].fin)]])), qr: q.prefijo + q.carga, qr_vivo: vivo }));
  console.log('QR autocontenido: versión ' + m.version + ', ' + (q.prefijo.length + q.carga.length) + ' caracteres, lado ' + Math.round(E.ladoQR(m) / 72 * 25.4) + ' mm');
});

test('casos límite: vacío, 120 actividades, sin membrete, texto raro', async () => {
  const vacio = M.nuevo({ titulo: 'Vacío', inicio: '2027-01-04' }), pv = M.calcular(vacio, '2027-01-04');
  assert.doesNotThrow(() => { E.xlsx(vacio, pv); E.docx(vacio, pv, {}); E.ics(vacio, pv, {}); E.pdf(vacio, pv, {}).output('arraybuffer'); });
  const g = ejemplo(CA, 120);
  g.titulo = 'Título con símbolos ✓ → “comillas” y emoji 🎉 que el PDF debe tolerar';
  g.acts[0].nombre = '🙂🙂🙂'; g.acts[1].resp = '👩‍💻 Equipo α/β';
  const pg = M.calcular(g, '2027-03-01');
  const pdf = E.pdf(g, pg, { papel: 'carta', horizontal: true });
  fs.writeFileSync(path.join(SAL, 'grande.pdf'), Buffer.from(pdf.output('arraybuffer')));
  fs.writeFileSync(path.join(SAL, 'grande.xlsx'), E.xlsx(g, pg));
  fs.writeFileSync(path.join(SAL, 'grande.docx'), E.docx(g, pg, {}));
  assert.ok(pdf.getNumberOfPages() >= 6);
});
