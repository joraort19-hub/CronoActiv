import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { cargar, ejemplo } from './cargar.mjs';
const CA = cargar(9), U = CA.util, M = CA.modelo, C = CA.codec;
const BASE = 'https://joraort19-hub.github.io/CronoActiv/';

test('sha256 propio coincide con el de Node', () => {
  assert.equal(U.sha256hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(U.sha256hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  for (const n of [55, 56, 63, 64, 65, 1000, 70000]) {
    const b = crypto.randomBytes(n);
    assert.equal(U.sha256hex(new Uint8Array(b)), crypto.createHash('sha256').update(b).digest('hex'), 'n=' + n);
  }
  assert.equal(U.sha256hex('añoñ🙂'), crypto.createHash('sha256').update('añoñ🙂').digest('hex'));
});

test('base 43 y base64url: ida y vuelta', () => {
  for (let n = 0; n < 70; n++) {
    const b = new Uint8Array(crypto.randomBytes(n));
    const s = U.b43(b);
    assert.ok([...s].every(ch => U.A43.includes(ch)));
    assert.deepEqual(U.deB43(s), b);
    assert.deepEqual(U.deB64(U.b64(b)), b);
  }
  assert.deepEqual(U.deB43(U.b43(new Uint8Array([255, 255, 255]))), new Uint8Array([255, 255, 255]));
  assert.throws(() => U.deB43('A'));
  assert.throws(() => U.deB43('ab'));
  assert.throws(() => U.deB43(':::'));
});

function iguales(a, b) {
  assert.equal(b.titulo, a.titulo); assert.equal(b.org, a.org); assert.equal(b.inicio, a.inicio);
  assert.deepEqual(b.cal, a.cal);
  assert.deepEqual(b.fases.map(f => [f.nombre, f.color]), a.fases.map(f => [f.nombre, f.color]));
  assert.deepEqual(b.acts.map(x => [x.nombre, x.resp, x.dur, x.avance, x.notas, x.modo, x.desfase]), a.acts.map(x => [x.nombre, x.resp, x.dur, x.avance, x.notas, x.modo, x.desfase]));
  const pa = M.calcular(a, '2027-01-20'), pb = M.calcular(b, '2027-01-20');
  assert.deepEqual(b.acts.map(x => [pb.por[x.id].ini, pb.por[x.id].fin]), a.acts.map(x => [pa.por[x.id].ini, pa.por[x.id].fin]));
  assert.deepEqual(b.acts.map(x => b.fases.findIndex(f => f.id === x.fase)), a.acts.map(x => a.fases.findIndex(f => f.id === x.fase)));
}

test('empacar y desempacar conserva el cronograma', async () => {
  const d = ejemplo(CA, 30);
  d.cal.extra = [{ fecha: '2027-04-01', nombre: 'Jueves Santo' }, { fecha: '2027-04-02', nombre: 'Día inhábil' }];
  d.cal.habiles = [0, 1, 1, 1, 1, 1, 1];
  d.acts[3].notas = 'Con "comillas", acentos y 🙂'; d.acts[4].fecha = '2026-12-28'; d.acts[4].modo = 'fecha'; d.acts[4].pred = [];
  d.acts[7].dur = 0; d.acts[9].desfase = -1;
  d.membrete = { logo: null, lineas: ['H. Ayuntamiento', '', 'Dirección'], pie: 'Pie de página', firmas: [{ rol: 'Elaboró', nombre: 'Ana Torres', cargo: 'Jefa de área' }] };
  M.fijarBase(d, M.calcular(d, '2027-01-04'));
  const dn = M.normalizar(d);
  const b = await C.empacar(dn, {});
  const r = await C.desempacar(b);
  iguales(dn, r);
  assert.deepEqual(r.membrete, dn.membrete);
  assert.equal(Object.keys(r.base.acts).length, 30);
  assert.equal(C.huella(r), C.huella(dn), 'misma huella tras el viaje');
  r.acts[0].dur += 1;
  assert.notEqual(C.huella(r), C.huella(dn));
  for (const pl of CA.plantillas.lista) {
    const p = CA.plantillas.crear(pl.id, { inicio: '2027-03-01' });
    iguales(p, await C.desempacar(await C.empacar(p, { base: false })));
  }
});

test('enlaces y fragmentos', async () => {
  const d = ejemplo(CA, 12);
  const url = await C.enlace(d, BASE);
  let f = C.leerFragmento(url.slice(url.indexOf('#')));
  assert.equal(f.tipo, 'copia');
  iguales(d, await C.desempacar(f.bytes));
  const q = await C.partesQR(d, BASE);
  assert.ok([...q.carga].every(ch => U.A43.includes(ch)));
  f = C.leerFragmento('#q=' + q.carga);
  assert.equal(f.tipo, 'copia');
  iguales(d, await C.desempacar(f.bytes));
  assert.equal(C.leerFragmento('#q=' + q.carga.slice(0, -4)).tipo, 'error', 'enlace cortado');
  assert.equal(C.leerFragmento(url.slice(url.indexOf('#'), -2)).tipo, 'error');
  assert.equal(C.leerFragmento('#otra-cosa'), null);
  assert.equal(C.leerFragmento(''), null);
  const nb = CA.nube.crearClaves(), e = CA.nube.enlaces(nb, BASE);
  f = C.leerFragmento(e.consulta.slice(BASE.length));
  assert.deepEqual([f.tipo, f.id, f.k, f.ta, f.impreso], ['vivo', nb.id, nb.k, null, null]);
  f = C.leerFragmento(e.avance.slice(BASE.length));
  assert.deepEqual([f.tipo, f.id, f.k, f.ta], ['vivo', nb.id, nb.k, nb.ta]);
  f = C.leerFragmento(e.impreso(7).slice(BASE.length));
  assert.equal(f.impreso, 7);
  assert.equal(C.leerFragmento('#v=corto.clave').tipo, 'error');
  assert.equal(C.leerFragmento('#a=' + nb.id + '.' + nb.k).tipo, 'error');
  await assert.rejects(C.desempacar(new Uint8Array([1, 2, 3, 4, 5])));
  await assert.rejects(C.desempacar(new Uint8Array([0, 123, 125])));
});

test('capacidad medida del QR autocontenido', async () => {
  const filas = [];
  for (const n of [10, 20, 30, 40, 60, 80, 120]) {
    const d = ejemplo(CA, n);
    const q = await C.partesQR(d, BASE);
    const m = CA.qr.matriz(q.prefijo, q.carga, 'L');
    const b64 = (await C.enlace(d, BASE)).length;
    const mByte = CA.qr.matriz((await C.enlace(d, BASE)), null, 'L');
    filas.push({ acts: n, bytes: q.bytes, caracteresQR: q.prefijo.length + q.carga.length, version: m ? m.version : 'no cabe', lectura: CA.qr.lectura(m), versionBase64: mByte ? mByte.version : 'no cabe', enlace: b64 });
  }
  console.log('\nCAPACIDAD QR\n' + filas.map(f => JSON.stringify(f)).join('\n'));
  assert.ok(filas[2].version <= 30, '30 actividades caben en un QR legible');
  assert.ok(filas[0].version <= 18, '10 actividades dan un QR fácil');
  for (const f of filas) if (typeof f.version === 'number' && typeof f.versionBase64 === 'number') assert.ok(f.version <= f.versionBase64, 'base 43 nunca da un QR mayor que base64');
});
