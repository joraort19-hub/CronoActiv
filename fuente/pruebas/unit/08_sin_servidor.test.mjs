// La app se entrega sin servidor del QR vivo: no debe nombrar ni llamar a ningún servidor externo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cargar, ejemplo, SRC, RAIZ } from './cargar.mjs';
const CA = cargar(19), U = CA.util, N = CA.nube;

test('la configuración de fábrica no trae servidor y el QR vivo queda apagado', () => {
  assert.deepEqual(CA.config.nube, { url: '', clave: '' });
  assert.equal(N.configurada(), false);
  assert.equal(N.activa(), false);
  assert.match(N.motivo(), /apagado/);
});

test('sin servidor, ninguna llamada sale a la red', async () => {
  const real = globalThis.fetch; let llamadas = 0;
  globalThis.fetch = async () => { llamadas++; throw new Error('no debe llamarse'); };
  try {
    const d = ejemplo(CA, 3), k = U.b64(U.azar(32));
    await assert.rejects(N.publicar(d), /apagado/);
    await assert.rejects(N.leer('abc', k, {}), /apagado/);
    await assert.rejects(N.enviarAvance('abc', k, U.b64(U.azar(18)), { a: d.acts[0].id, p: 50 }), /apagado/);
    d.nube = { id: 'abc', k: k, te: U.b64(U.azar(18)), ta: U.b64(U.azar(18)), version: 1 };
    await assert.rejects(N.borrar(d), /apagado/);
  } finally { globalThis.fetch = real; }
  assert.equal(llamadas, 0);
});

test('el código de la app no nombra a ningún proveedor ni clave de servidor', () => {
  const archivos = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).map(f => path.join(SRC, f))
    .concat([path.join(RAIZ, 'index.plantilla.html'), path.join(RAIZ, 'pwa/sw.js'), path.join(RAIZ, 'pwa/manifest.webmanifest')]);
  for (const f of archivos) {
    const t = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(t, /supabase\.co|sb_publishable_|sb_secret_/i, path.basename(f));
  }
});
