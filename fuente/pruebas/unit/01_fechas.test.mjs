import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar } from './cargar.mjs';
const CA = cargar(5), U = CA.util, M = CA.modelo;
const D = iso => U.aDia(iso);

test('día de la semana y conversiones', () => {
  assert.equal(U.dow(D('1970-01-01')), 4);
  assert.equal(U.dow(D('2026-12-24')), 4);          // jueves
  assert.equal(U.dow(D('2027-01-01')), 5);          // viernes
  assert.equal(U.deDia(D('2028-02-29')), '2028-02-29');
  assert.equal(U.esFecha('2027-02-30'), false);
  assert.equal(U.fmt('2027-01-12'), '12 ene 2027');
  assert.equal(U.fmt('2027-01-12', 'largo'), 'martes 12 de enero de 2027');
  assert.equal(U.rango('2027-01-12', '2027-01-16'), '12\u201316 ene 2027');
});

test('leer fechas escritas a mano', () => {
  const ref = '2027-01-04';
  assert.equal(U.leerFecha('12/01/2027', ref), '2027-01-12');
  assert.equal(U.leerFecha('12/01', ref), '2027-01-12');
  assert.equal(U.leerFecha('12-01-27', ref), '2027-01-12');
  assert.equal(U.leerFecha('2027-03-05', ref), '2027-03-05');
  assert.equal(U.leerFecha('12 de enero', ref), '2027-01-12');
  assert.equal(U.leerFecha('5 mar 2027', ref), '2027-03-05');
  assert.equal(U.leerFecha('lunes 15 de marzo de 2027', ref), '2027-03-15');
  assert.equal(U.leerFecha('31/02/2027', ref), null);
  assert.equal(U.leerFecha('Ana', ref), null);
  assert.equal(U.leerFecha('3 días', ref), null);
  // sin año y muy atrás respecto a la referencia: pasa al año siguiente
  assert.equal(U.leerFecha('15/01', '2026-12-24'), '2027-01-15');
});

test('festivos del artículo 74 LFT', () => {
  const f = a => CA.cal.festivosMX(a).map(x => x.fecha);
  assert.deepEqual(f(2026), ['2026-01-01', '2026-02-02', '2026-03-16', '2026-05-01', '2026-09-16', '2026-11-16', '2026-12-25']);
  assert.deepEqual(f(2027), ['2027-01-01', '2027-02-01', '2027-03-15', '2027-05-01', '2027-06-06', '2027-09-16', '2027-11-15', '2027-12-25']);
  assert.ok(f(2030).includes('2030-10-01'), 'transmisión del Ejecutivo 2030');
  assert.ok(f(2024).includes('2024-10-01') && f(2024).includes('2024-06-02'));
  assert.ok(!f(2027).includes('2027-10-01'));
  assert.ok(f(2018).includes('2018-12-01'));
});

test('días hábiles: sumar, contar, distancia', () => {
  const c = CA.cal.crear(null);
  assert.equal(c.esHabil(D('2026-12-25')), false);                       // Navidad (viernes)
  assert.equal(U.deDia(c.sig(D('2026-12-25'))), '2026-12-28');
  assert.equal(U.deDia(c.sumar(D('2026-12-24'), 1)), '2026-12-28');      // jueves + 1 hábil
  assert.equal(U.deDia(c.sumar(D('2026-12-31'), 1)), '2027-01-04');      // salta Año Nuevo y fin de semana
  assert.equal(U.deDia(c.fin(D('2027-01-29'), 3)), '2027-02-03');        // 29 ene, 2 y 3 feb (1 feb festivo)
  assert.equal(c.contar(D('2027-01-25'), D('2027-02-05')), 9);
  assert.equal(c.distancia(D('2027-01-04'), D('2027-01-06')), 2);
  assert.equal(c.distancia(D('2027-01-06'), D('2027-01-04')), -2);
  assert.equal(U.deDia(c.sumar(D('2027-01-06'), -2)), '2027-01-04');
  const n = CA.cal.crear({ modo: 'naturales' });
  assert.equal(U.deDia(n.fin(D('2026-12-24'), 3)), '2026-12-26');
  const propio = CA.cal.crear({ extra: [{ fecha: '2027-04-01', nombre: 'Jueves Santo' }, '2027-04-02'] });
  assert.equal(U.deDia(propio.sumar(D('2027-03-31'), 1)), '2027-04-05');
  assert.equal(propio.festivo(D('2027-04-01')), 'Jueves Santo');
  const sab = CA.cal.crear({ habiles: [0, 1, 1, 1, 1, 1, 1] });
  assert.equal(U.deDia(sab.sumar(D('2027-01-08'), 1)), '2027-01-09');
  const nada = CA.cal.crear({ habiles: [0, 0, 0, 0, 0, 0, 0] });       // configuración imposible: no se cuelga
  assert.equal(nada.esHabil(D('2027-01-09')), true);
});

function docBase() {
  const d = M.nuevo({ titulo: 'Prueba', inicio: '2027-01-04' });   // lunes
  const a = M.nuevaAct(d, { nombre: 'A', dur: 3, resp: 'Ana' });
  const b = M.nuevaAct(d, { nombre: 'B', dur: 2, modo: 'tras', pred: [a.id], resp: 'Luis' });
  const c = M.nuevaAct(d, { nombre: 'C', dur: 0, modo: 'tras', pred: [b.id] });
  return { d, a, b, c };
}

test('planificador: cadena, hito, festivo y desfase', () => {
  const { d, a, b, c } = docBase();
  let p = M.calcular(d, '2027-01-04');
  assert.equal(U.deDia(p.por[a.id].ini), '2027-01-04'); assert.equal(U.deDia(p.por[a.id].fin), '2027-01-06');
  assert.equal(U.deDia(p.por[b.id].ini), '2027-01-07'); assert.equal(U.deDia(p.por[b.id].fin), '2027-01-08');
  assert.equal(U.deDia(p.por[c.id].ini), '2027-01-11'); assert.equal(p.por[c.id].hito, true);
  a.dur = 5;                                            // la cadena se recorre sola
  p = M.calcular(d, '2027-01-04');
  assert.equal(U.deDia(p.por[b.id].ini), '2027-01-11');
  b.desfase = 2;
  p = M.calcular(d, '2027-01-04');
  assert.equal(U.deDia(p.por[b.id].ini), '2027-01-13');
  b.desfase = -1;                                       // empieza el mismo día en que termina A
  p = M.calcular(d, '2027-01-04');
  assert.equal(U.deDia(p.por[b.id].ini), '2027-01-08');
  const s = M.nuevaAct(d, { nombre: 'En sábado', fecha: '2027-01-09', dur: 1 });
  p = M.calcular(d, '2027-01-04');
  assert.equal(U.deDia(p.por[s.id].ini), '2027-01-11', 'inicio en día inhábil se recorre al siguiente hábil');
});

test('planificador: ciclo no cuelga y avisa', () => {
  const { d, a, b } = docBase();
  a.modo = 'tras'; a.pred = [b.id];
  const p = M.calcular(d, '2027-01-04');
  assert.ok(p.avisos.some(x => x.tipo === 'ciclo'));
  assert.ok(isFinite(p.por[a.id].ini) && isFinite(p.por[b.id].ini));
  assert.equal(M.haceCiclo(d, a.id, b.id), true);
});

test('estados, resumen, choques y agenda', () => {
  const { d, a, b, c } = docBase();
  M.nuevaAct(d, { nombre: 'Paralela', fecha: '2027-01-05', dur: 2, resp: 'ana' });
  let p = M.calcular(d, '2027-01-07');
  assert.equal(p.por[a.id].estado, 'atrasada'); assert.equal(p.por[a.id].atraso, 1);
  assert.equal(p.por[b.id].estado, 'en-curso'); assert.equal(p.por[c.id].estado, 'pendiente');
  a.avance = 100;
  p = M.calcular(d, '2027-01-07');
  assert.equal(p.por[a.id].estado, 'terminada');
  const r = M.resumen(d, p);
  assert.equal(r.total, 4); assert.equal(r.terminadas, 1); assert.equal(r.semaforo, 'rojo'); // "Paralela" venció el 6
  a.avance = 0;
  p = M.calcular(d, '2027-01-05');
  const ch = M.choques(d, p);
  assert.equal(ch.length, 1); assert.equal(U.norm(ch[0].resp), 'ana');
  assert.equal(U.deDia(ch[0].desde), '2027-01-05'); assert.equal(U.deDia(ch[0].hasta), '2027-01-06');
  const g = M.agenda(d, p);
  assert.equal(g.hoy.length, 2); assert.equal(g.proximas.length, 2);
  assert.match(M.reporte(d, p), /Avance: 0 %/);
});

test('línea base, reprogramar y quitar', () => {
  const { d, a, b, c } = docBase();
  let p = M.calcular(d, '2027-01-04');
  M.fijarBase(d, p);
  a.dur = 5;
  p = M.calcular(d, '2027-01-04');
  assert.equal(p.por[b.id].desvio, 4);                 // del 8 al 12 de enero (días naturales)
  const f = M.nuevaAct(d, { nombre: 'Fija', fecha: '2027-01-13', dur: 1 });
  M.reprogramar(d, '2027-02-01');                      // 1 feb es festivo: arranca el 2
  p = M.calcular(d, '2027-02-02');
  assert.equal(d.inicio, '2027-02-02');
  assert.equal(U.deDia(p.por[a.id].ini), '2027-02-02');
  assert.equal(U.deDia(p.por[f.id].ini), '2027-02-11', 'conserva 7 días hábiles de separación');
  M.quitarAct(d, b.id, p);
  assert.deepEqual(M.act(d, c.id).pred, [a.id], 'al quitar B, C queda tras A');
  M.quitarAct(d, a.id, p);
  assert.equal(M.act(d, c.id).modo, 'fecha');
});

test('normalizar no confía en la entrada', () => {
  const sucio = { titulo: 'x'.repeat(500), inicio: 'ayer', cal: { habiles: [0, 0, 0, 0, 0, 0, 0] },
    acts: [{ id: 'aa', nombre: '<img src=x onerror=alert(1)>', dur: -5, avance: 900, modo: 'tras', pred: ['zz', 'aa'] },
           { id: 'aa', nombre: '', dur: 'abc', fecha: '2027-13-40' }, null, 7],
    membrete: { logo: 'javascript:alert(1)', firmas: [{ nombre: 'N' }, {}, {}, {}, {}, {}] }, nube: { id: 'corto' } };
  const d = M.normalizar(sucio);
  assert.equal(d.titulo.length, 120);
  assert.ok(U.esFecha(d.inicio));
  assert.equal(d.acts.length, 4);
  assert.equal(new Set(d.acts.map(a => a.id)).size, 4);
  assert.equal(d.acts[0].dur, 0); assert.equal(d.acts[0].avance, 100); assert.equal(d.acts[0].modo, 'fecha');
  assert.equal(d.acts[1].dur, 1); assert.equal(d.acts[1].fecha, d.inicio);
  assert.equal(d.membrete.logo, null); assert.equal(d.membrete.firmas.length, 4); assert.equal(d.nube, null);
  assert.doesNotThrow(() => M.calcular(d));
  assert.doesNotThrow(() => M.calcular(M.normalizar(null)));
  assert.doesNotThrow(() => M.calcular(M.normalizar('texto')));
});
