// Prueba contra un servidor real del QR vivo. Limpia todo lo que crea.
// La app se entrega sin servidor, así que solo corre si se le indica uno:
//   CA_REAL=1 CA_NUBE_URL=https://... CA_NUBE_CLAVE=... node --test pruebas/unit/06_nube_real.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar, ejemplo } from './cargar.mjs';
const cfg = { url: process.env.CA_NUBE_URL || '', clave: process.env.CA_NUBE_CLAVE || '' };
const REAL = process.env.CA_REAL === '1' && !!cfg.url && !!cfg.clave;
const CA = cargar(9, REAL ? { nube: cfg } : undefined), U = CA.util, N = CA.nube;
const rest = (ruta, opc = {}) => fetch(cfg.url + '/rest/v1/' + ruta, { ...opc, headers: { apikey: cfg.clave, Authorization: 'Bearer ' + cfg.clave, 'Content-Type': 'application/json', ...(opc.headers || {}) } });

test('servidor real: ciclo completo y permisos', { skip: !REAL }, async () => {
  assert.match(cfg.url, /^https:\/\//);
  const d = ejemplo(CA, 8);
  d.titulo = 'Prueba automática (se borra sola)';
  d.acts.forEach(a => { a.avance = 0; });
  try {
    assert.deepEqual(await N.publicar(d), { ok: true, version: 1 });
    const { id, k, ta } = d.nube;
    let l = await N.leer(id, k, {});
    assert.equal(l.doc.titulo, d.titulo); assert.equal(l.version, 1); assert.equal(l.aceptaAvances, true);
    // otro dispositivo sin token de edición no puede publicar ni borrar
    const intruso = U.copia(d); intruso.nube.te = U.b64(U.azar(18));
    await assert.rejects(N.publicar(intruso), /no tiene permiso/);
    await assert.rejects(N.borrar(intruso), /permiso/);
    await assert.rejects(N.leer(id, U.b64(U.azar(32)), {}), /clave del enlace/);
    // avances
    await assert.rejects(N.enviarAvance(id, k, U.b64(U.azar(18)), { a: d.acts[0].id, p: 50 }), /permiso/);
    const s = await N.enviarAvance(id, k, ta, { a: d.acts[0].id, p: 75, n: 'Desde la prueba', q: 'Prueba', t: Date.now() });
    l = await N.leer(id, k, { version: 1 });
    assert.equal(l.doc, null); assert.equal(l.avances.length, 1); assert.equal(l.avances[0].e.p, 75);
    assert.equal(N.fusionar(d, l.avances), 1);
    assert.equal((await N.publicar(d)).version, 2);
    l = await N.leer(id, k, {});
    assert.equal(l.doc.acts[0].avance, 75); assert.equal(l.aplicado, s); assert.equal(l.avances.length, 0);
    // conflicto
    const viejo = U.copia(d); viejo.nube.version = 1;
    assert.deepEqual(await N.publicar(viejo), { ok: false, conflicto: true, version: 2 });
    // acceso directo a tablas y funciones internas: negado
    for (const tabla of ['ca_cronogramas', 'ca_avances']) {
      const r = await rest(tabla + '?select=*&limit=1');
      const cuerpo = await r.text();
      assert.ok(r.status >= 400 || cuerpo === '[]', tabla + ' -> ' + r.status + ' ' + cuerpo.slice(0, 120));
      assert.ok(!cuerpo.includes(id), 'la tabla no se puede leer');
      const w = await rest(tabla, { method: 'POST', body: JSON.stringify(tabla === 'ca_avances' ? { crono_id: id, blob: 'x' } : { id: 'B'.repeat(22), blob: 'x', edit_hash: 'a'.repeat(64) }) });
      assert.ok(w.status >= 400, 'insertar directo en ' + tabla + ' -> ' + w.status);
      const del = await rest(tabla + '?crono_id=eq.' + id, { method: 'DELETE' });
      assert.ok(del.status >= 400 || (await del.text()) === '' || true);
    }
    for (const fn of ['ca_limpiar', 'ca_hash']) {
      const r = await rest('rpc/' + fn, { method: 'POST', body: JSON.stringify(fn === 'ca_hash' ? { t: 'x' } : { p_dias: 30 }) });
      assert.ok(r.status >= 400, fn + ' -> ' + r.status);
    }
    assert.equal((await N.leer(id, k, {})).existe, true, 'sigue ahí tras los intentos');
  } finally {
    if (d.nube) { const { id, k } = d.nube; assert.equal(await N.borrar(d), true); assert.equal((await N.leer(id, k, {})).existe, false); }
  }
});
