// Mide cuántas actividades de nombres distintos (peor caso realista) caben en el QR autocontenido.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar } from './cargar.mjs';
const CA = cargar(19), M = CA.modelo, C = CA.codec, Q = CA.qr;
const BASE = 'https://joraort19-hub.github.io/CronoActiv/';
const V = ['Revisar', 'Elaborar', 'Entregar', 'Autorizar', 'Publicar', 'Instalar', 'Capacitar', 'Supervisar', 'Cotizar', 'Contratar', 'Validar', 'Programar', 'Difundir', 'Evaluar', 'Reparar', 'Registrar'];
const O = ['el presupuesto anual', 'la convocatoria pública', 'los equipos de cómputo', 'el informe trimestral', 'las luminarias del parque', 'el padrón de beneficiarios', 'la red de la oficina', 'el manual de usuario', 'los permisos de obra', 'la campaña de difusión', 'el sistema de turnos', 'las constancias del curso', 'el contrato de servicios', 'la bitácora de mantenimiento'];
const R = ['Ana Torres', 'Luis Méndez', 'Área de Sistemas', 'Obras Públicas', 'Comunicación', 'Finanzas', 'Jurídico'];
function doc(n) {
  let s = 12345; const az = k => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s % k; };
  const d = M.nuevo({ titulo: 'Programa operativo del segundo trimestre', inicio: '2027-04-05', org: 'Dirección de Planeación' });
  let prev = null;
  for (let i = 0; i < n; i++) prev = M.nuevaAct(d, { nombre: V[az(V.length)] + ' ' + O[az(O.length)] + (i % 3 ? '' : ' (etapa ' + (1 + az(4)) + ')'), dur: 1 + az(9), resp: R[az(R.length)], avance: [0, 0, 25, 50, 100][az(5)],
    modo: prev && az(4) ? 'tras' : 'fecha', pred: prev ? [prev.id] : [], fecha: CA.util.deDia(CA.util.aDia('2027-04-05') + az(60)), notas: az(6) ? '' : 'Pendiente de confirmar con el área' });
  return d;
}
test('capacidad realista del QR autocontenido', async () => {
  const out = [];
  for (const n of [5, 10, 15, 20, 30, 40, 50, 60, 80, 100, 150]) {
    const q = await C.partesQR(doc(n), BASE), m = Q.matriz(q.prefijo, q.carga, 'L');
    out.push([n, q.prefijo.length + q.carga.length, m ? m.version : null, Q.lectura(m), m ? Math.round(CA.exp.ladoQR(m) / 72 * 25.4) : null]);
  }
  console.log('CAPACIDAD ' + JSON.stringify(out));
  assert.equal(out.find(x => x[0] === 20)[3], 'facil');
  assert.notEqual(out.find(x => x[0] === 60)[3], 'excesivo');
});
