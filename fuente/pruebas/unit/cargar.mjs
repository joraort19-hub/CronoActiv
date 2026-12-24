// Carga los módulos de lógica (sin DOM) en el contexto global de Node.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ = path.resolve(aqui, '../..');
export const SRC = path.join(RAIZ, 'src');
export function cargar(hasta = 19, config) {
  if (globalThis.CA && globalThis.CA.util) return globalThis.CA;
  if (config) globalThis.CA_CONFIG = config;
  vm.runInThisContext(fs.readFileSync(path.join(RAIZ, 'vendor/qrcode.js'), 'utf8'), { filename: 'qrcode.js' });
  const archivos = fs.readdirSync(SRC).filter(f => /^\d\d_.*\.js$/.test(f) && +f.slice(0, 2) <= hasta).sort();
  for (const f of archivos) vm.runInThisContext(fs.readFileSync(path.join(SRC, f), 'utf8'), { filename: f });
  return globalThis.CA;
}
/* Cronograma de ejemplo con n actividades de nombres realistas. */
export function ejemplo(CA, n) {
  const M = CA.modelo;
  const d = M.nuevo({ titulo: 'Programa de mantenimiento de espacios públicos 2027', inicio: '2027-01-04', org: 'Dirección de Servicios Públicos' });
  const nombres = ['Levantamiento de necesidades', 'Elaboración de presupuesto', 'Autorización de recursos', 'Compra de materiales', 'Rehabilitación de luminarias',
    'Pintura de guarniciones', 'Poda y retiro de maleza', 'Reparación de bancas', 'Limpieza general del área', 'Supervisión y reporte fotográfico'];
  const resp = ['Ana Torres', 'Luis Méndez', 'Cuadrilla 1', 'Cuadrilla 2', 'Supervisión'];
  const f1 = M.nuevaFase(d, 'Preparación'), f2 = M.nuevaFase(d, 'Ejecución');
  let prev = null;
  for (let i = 0; i < n; i++) {
    const zona = Math.floor(i / nombres.length) + 1;
    prev = M.nuevaAct(d, { nombre: nombres[i % nombres.length] + (n > nombres.length ? ' (zona ' + zona + ')' : ''), dur: 1 + (i * 7) % 5, resp: resp[i % resp.length],
      fase: i % nombres.length < 4 ? f1.id : f2.id, modo: prev && i % 6 ? 'tras' : 'fecha', pred: prev ? [prev.id] : [], fecha: CA.util.deDia(CA.util.aDia('2027-01-04') + i * 2), avance: i < n / 3 ? 100 : (i < n / 2 ? 40 : 0) });
  }
  return d;
}
