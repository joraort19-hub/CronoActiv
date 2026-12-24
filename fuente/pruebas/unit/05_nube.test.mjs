// Requiere el Postgres local y el puente: ./levantar_pg.sh && node puente_nube.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cargar, ejemplo } from './cargar.mjs';
const URL_PUENTE = process.env.CA_PUENTE || 'http://127.0.0.1:54330';
const CA = cargar(9, { nube: { url: URL_PUENTE, clave: 'clave-de-prueba' } }), U = CA.util, M = CA.modelo, N = CA.nube;
const sql = q => execFileSync('psql', ['-h', '/tmp', '-p', '54329', '-U', 'postgres', '-d', 'cronoactiv', '-At', '-c', q], { encoding: 'utf8' }).trim();
const sqlAnon = q => { try { return execFileSync('psql', ['-h', '/tmp', '-p', '54329', '-U', 'puente', '-d', 'cronoactiv', '-At', '-v', 'ON_ERROR_STOP=1', '-c', 'set role anon', '-c', q], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch (e) { return 'ERROR: ' + String(e.stderr || e.message); } };

test('publicar, leer y que el servidor solo vea texto cifrado', async () => {
  assert.equal(N.activa(), true);
  const d = ejemplo(CA, 12);
  d.titulo = 'Secreto que el servidor no debe ver';
  let r = await N.publicar(d);
  assert.deepEqual(r, { ok: true, version: 1 });
  const fila = sql(`select blob from ca_cronogramas where id='${d.nube.id}'`);
  assert.ok(fila.length > 100);
  assert.ok(!fila.includes('Secreto') && !Buffer.from(fila, 'base64url').toString('latin1').includes('Secreto'));
  assert.ok(!sql(`select edit_hash||coalesce(avance_hash,'') from ca_cronogramas where id='${d.nube.id}'`).includes(d.nube.te));
  let l = await N.leer(d.nube.id, d.nube.k, {});
  assert.equal(l.existe, true); assert.equal(l.version, 1); assert.equal(l.aceptaAvances, true);
  assert.equal(l.doc.titulo, d.titulo); assert.equal(l.doc.acts.length, 12); assert.equal(l.doc.nube, null);
  assert.deepEqual(l.doc.acts.map(a => a.id), d.acts.map(a => a.id), 'los ids se conservan para poder marcar avances');
  d.acts[0].nombre = 'Cambio';
  r = await N.publicar(d);
  assert.equal(r.version, 2);
  l = await N.leer(d.nube.id, d.nube.k, { version: 2 });
  assert.equal(l.doc, null, 'sin cambios no se descarga el contenido');
  l = await N.leer(d.nube.id, d.nube.k, { version: 1 });
  assert.equal(l.doc.acts[0].nombre, 'Cambio');
});

test('tokens y claves incorrectos', async () => {
  const d = ejemplo(CA, 5);
  await N.publicar(d);
  const intruso = U.copia(d); intruso.nube.te = U.b64(U.azar(18)); intruso.titulo = 'Suplantado';
  await assert.rejects(N.publicar(intruso), /no tiene permiso/);
  assert.equal((await N.leer(d.nube.id, d.nube.k, {})).doc.titulo, d.titulo);
  await assert.rejects(N.leer(d.nube.id, U.b64(U.azar(32)), {}), /clave del enlace/);
  await assert.rejects(N.enviarAvance(d.nube.id, d.nube.k, U.b64(U.azar(18)), { a: d.acts[0].id, p: 50 }), /permiso/);
  await assert.rejects(N.enviarAvance(U.b64(U.azar(16)), d.nube.k, d.nube.ta, { a: 'x', p: 50 }), /ya no existe/);
  const otro = N.crearClaves();
  assert.equal((await N.leer(otro.id, otro.k, {})).existe, false);
  // el contenido está atado a su id: no se puede trasplantar a otro cronograma
  const blob = sql(`select blob from ca_cronogramas where id='${d.nube.id}'`);
  await assert.rejects(N._abrir(d.nube.k, otro.id, blob));
  assert.equal((await N._abrir(d.nube.k, d.nube.id, blob)).titulo, d.titulo);
  const intruso2 = U.copia(d); intruso2.nube.te = U.b64(U.azar(18));
  await assert.rejects(N.borrar(intruso2), /permiso/);
});

test('conflicto entre dos dispositivos del autor', async () => {
  const d = ejemplo(CA, 4);
  await N.publicar(d);
  const otro = U.copia(d);
  d.titulo = 'Desde el primero'; await N.publicar(d);
  otro.titulo = 'Desde el segundo';
  const r = await N.publicar(otro);
  assert.deepEqual(r, { ok: false, conflicto: true, version: 2 });
  assert.equal((await N.publicar(otro, { forzar: true })).version, 3);
});

test('avances: enviar, ver, fusionar y podar', async () => {
  const d = ejemplo(CA, 6);
  d.acts.forEach(a => { a.avance = 0; });
  await N.publicar(d);
  const { id, k, ta } = d.nube;
  const s1 = await N.enviarAvance(id, k, ta, { a: d.acts[0].id, p: 50, n: 'Va a la mitad', q: 'Ana', t: 1000 });
  const s2 = await N.enviarAvance(id, k, ta, { a: d.acts[1].id, p: 100, n: '', q: 'Luis 🙂', t: 2000 });
  assert.ok(s2 > s1);
  assert.ok(!sql(`select string_agg(blob,'') from ca_avances where crono_id='${id}'`).includes('mitad'));
  let l = await N.leer(id, k, { version: 1 });
  assert.equal(l.doc, null); assert.equal(l.avances.length, 2);
  assert.deepEqual(l.avances[0].e, { a: d.acts[0].id, p: 50, n: 'Va a la mitad', q: 'Ana', t: 1000 });
  assert.equal((await N.leer(id, k, { version: 1, seq: s1 })).avances.length, 1);
  assert.equal(N.fusionar(d, l.avances), 2);
  assert.equal(d.acts[0].avance, 50); assert.equal(d.acts[1].avance, 100); assert.equal(d.nube.seq, s2); assert.equal(d.bitacora.length, 2);
  assert.equal(N.fusionar(d, l.avances), 0, 'no se aplican dos veces');
  await N.publicar(d);
  assert.equal(sql(`select count(*) from ca_avances where crono_id='${id}'`), '0', 'el servidor poda lo ya fusionado');
  l = await N.leer(id, k, {});
  assert.equal(l.aplicado, s2); assert.equal(l.doc.acts[0].avance, 50); assert.equal(l.doc.bitacora.length, 2);
  await N.publicar(d, { sinAvances: true });
  await assert.rejects(N.enviarAvance(id, k, ta, { a: d.acts[0].id, p: 75 }), /permiso/);
  assert.equal((await N.leer(id, k, {})).aceptaAvances, false);
});

test('límites, acceso directo negado y borrado', async () => {
  const d = ejemplo(CA, 3);
  await N.publicar(d);
  const { id, k, ta, te } = d.nube;
  let r = await N._rpc('ca_avance', { p_id: id, p_token: ta, p_blob: 'x'.repeat(6001) });
  assert.equal(r.error, 'tamano');
  r = await N._rpc('ca_publicar', { p_id: id, p_blob: 'x'.repeat(700001), p_edit: te });
  assert.equal(r.error, 'tamano');
  r = await N._rpc('ca_publicar', { p_id: 'corto', p_blob: 'x', p_edit: te });
  assert.equal(r.error, 'id');
  r = await N._rpc('ca_publicar', { p_id: id, p_blob: 'x', p_edit: 'abc' });
  assert.equal(r.error, 'token');
  // inyección en argumentos: llegan como parámetros, no como SQL
  r = await N._rpc('ca_leer', { p_id: "x'; drop table ca_cronogramas; --" });
  assert.equal(r.existe, false);
  assert.match(sqlAnon('select count(*) from public.ca_cronogramas'), /permission denied/);
  assert.match(sqlAnon('select count(*) from public.ca_avances'), /permission denied/);
  assert.match(sqlAnon("insert into public.ca_avances (crono_id, blob) values ('x','y')"), /permission denied/);
  assert.match(sqlAnon("select public.ca_hash('x')"), /permission denied/);
  assert.match(sqlAnon('select public.ca_limpiar(30)'), /permission denied/);
  await assert.rejects(N._rpc('ca_limpiar', { p_dias: 30 }), e => e.estado === 403);
  assert.equal(await N.borrar(d), true);
  assert.equal(d.nube, null);
  assert.equal((await N.leer(id, k, {})).existe, false);
  assert.equal(sql(`select count(*) from ca_avances where crono_id='${id}'`), '0');
});

test('sin red: el error se distingue para reintentar', async () => {
  const antes = CA.config.nube.url;
  CA.config.nube.url = 'http://127.0.0.1:9';
  await assert.rejects(N.leer(U.b64(U.azar(16)), U.b64(U.azar(32)), {}), e => e.red === true);
  CA.config.nube.url = antes;
});
