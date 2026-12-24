import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar } from './cargar.mjs';
const CA = cargar(5), U = CA.util, M = CA.modelo, P = CA.captura;
const opc = { inicio: '2027-01-04', cal: CA.cal.crear(null) };

test('líneas con comas: nombre, duración, responsable, fecha', () => {
  const r = P.analizar('Convocatoria, 3 días, Ana\n- Registro de participantes, 1 semana, @Luis\n2) Compra de sillas, mesas y lonas, 2 d, Logística, urgente\nTaller, del 12 al 14 de mayo\nEntrega de constancias, hito, 50%', opc);
  assert.equal(r.avisos.length, 0);
  assert.deepEqual(r.acts.map(a => [a.nombre, a.dur, a.resp]), [
    ['Convocatoria', 3, 'Ana'], ['Registro de participantes', 5, 'Luis'],
    ['Compra de sillas, mesas y lonas', 2, 'Logística'], ['Taller', 3, ''], ['Entrega de constancias', 0, '']]);
  assert.equal(r.acts[2].notas, 'urgente');
  assert.equal(r.acts[3].fijo, '2027-05-12');
  assert.equal(r.acts[4].avance, 50);
});

test('fases, tras N, paralelo y línea sin datos', () => {
  const r = P.analizar('# Preparación\nUno, 2 días\nDos, 1 día\nFase dos:\nTres, 1 día, tras 1\nCuatro, 1 día, en paralelo\nSolo un nombre largo, con coma\nCinco, 2 días, tras 9', opc);
  assert.deepEqual(r.fases.map(f => f.nombre), ['Preparación', 'Fase dos']);
  assert.equal(r.acts[2].predN, 1); assert.equal(r.acts[3].paralelo, true);
  assert.equal(r.acts[4].nombre, 'Solo un nombre largo, con coma');
  assert.equal(r.avisos.length, 1); assert.equal(r.acts[5].predN, 'anterior');
  const d = M.nuevo({ inicio: '2027-01-04' });
  const ids = P.aplicar(d, r, {});
  assert.equal(ids.length, 6); assert.equal(d.fases.length, 2);
  const p = M.calcular(d, '2027-01-04');
  const ini = i => U.deDia(p.por[ids[i]].ini);
  assert.equal(ini(0), '2027-01-04'); assert.equal(ini(1), '2027-01-06');
  assert.equal(ini(2), '2027-01-06', 'tras 1'); assert.equal(ini(3), '2027-01-06', 'en paralelo');
  assert.equal(d.acts[2].fase, d.fases[1].id);
});

test('pegado desde Excel con encabezados', () => {
  const t = 'Actividad\tResponsable\tInicio\tFin\tAvance\nLevantamiento\tAna\t04/01/2027\t08/01/2027\t100%\nDiseño, revisión\tLuis\t11/01/2027\t13/01/2027\t20\nSin fechas\tEva\t\t\t';
  const r = P.analizar(t, opc);
  assert.equal(r.avisos.length, 0);
  assert.deepEqual(r.acts.map(a => [a.nombre, a.resp, a.fijo, a.dur, a.avance]), [
    ['Levantamiento', 'Ana', '2027-01-04', 5, 100], ['Diseño, revisión', 'Luis', '2027-01-11', 3, 20], ['Sin fechas', 'Eva', null, 1, 0]]);
});

test('pegado desde Excel sin encabezados y con punto y coma', () => {
  let r = P.analizar('Levantamiento\t5\tAna\nDiseño\t3 días\tLuis\t15/01/2027', opc);
  assert.deepEqual(r.acts.map(a => [a.nombre, a.dur, a.resp, a.fijo]), [['Levantamiento', 5, 'Ana', null], ['Diseño', 3, 'Luis', '2027-01-15']]);
  r = P.analizar('Uno; 2 días; Ana\nDos; 12/01 - 14/01; Luis', opc);
  assert.deepEqual(r.acts.map(a => [a.nombre, a.dur, a.resp, a.fijo]), [['Uno', 2, 'Ana', null], ['Dos', 3, 'Luis', '2027-01-12']]);
});

test('entradas raras no rompen', () => {
  for (const t of ['', '\n\n', ',,,', '#', '@solo', '🙂 Fiesta 🎉, 2 días', 'a'.repeat(5000), '1\t2\t3', 'x, 99999 días', 'x, 0 días']) {
    assert.doesNotThrow(() => P.analizar(t, opc), t.slice(0, 20));
  }
  assert.equal(P.analizar('x, 0 días', opc).acts[0].dur, 0);
  assert.equal(P.analizar('x, 99999 días', opc).acts[0].dur, 1);
});

test('todas las plantillas se analizan sin avisos y dan un plan válido', () => {
  for (const pl of CA.plantillas.lista) {
    const r = P.analizar(pl.texto, opc);
    assert.equal(r.avisos.length, 0, pl.id + ': ' + JSON.stringify(r.avisos));
    const d = CA.plantillas.crear(pl.id, { inicio: '2027-01-04' });
    assert.ok(d.acts.length >= 5, pl.id);
    const p = M.calcular(d, '2027-01-04');
    assert.equal(p.avisos.length, 0, pl.id);
    assert.ok(p.fin > p.ini, pl.id);
    for (const a of d.acts) assert.ok(a.nombre.length > 3 && !/,\s*\d+ (d[ií]as?|semanas?)/.test(a.nombre), pl.id + ': ' + a.nombre);
  }
});
