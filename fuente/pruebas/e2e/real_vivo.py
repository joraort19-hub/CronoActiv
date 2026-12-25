#!/usr/bin/env python3
"""Prueba del QR vivo en Chrome contra un servidor real. Borra lo que crea.
La app se entrega sin servidor; para correrla: CA_NUBE_URL=https://... CA_NUBE_CLAVE=... python3 real_vivo.py"""
import sys, os, pathlib, json
NUBE = {'url': os.environ.get('CA_NUBE_URL', ''), 'clave': os.environ.get('CA_NUBE_CLAVE', '')}
if not (NUBE['url'] and NUBE['clave']): print('real_vivo: omitida (no se indicó servidor con CA_NUBE_URL y CA_NUBE_CLAVE)'); sys.exit(0)
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from comun import *
import bateria as B
from playwright.sync_api import sync_playwright
s = servir()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=['--no-sandbox'], proxy={'server': os.environ['HTTPS_PROXY'], 'bypass': '127.0.0.1,localhost'})
    def ctx(tam):
        c = contexto(b, tam, hoy=False); c.add_init_script("window.CA_HOY='%s'; window.CA_CONFIG={nube:%s};" % (HOY, json.dumps(NUBE))); return c
    B.grupo_actual = 'real'
    err = []; c1 = ctx('pc'); p = pagina(c1, errores=err); B.preparar(p)
    B.chk(B.js(p, "CA.config.nube.url") == NUBE['url'] and B.js(p, "CA.nube.activa()"), 'la app apunta al servidor indicado y el QR vivo está encendido')
    B.acc(p, 'compartir'); B.hoja(p).locator('[name="tab"][value="vivo"]').check(force=True); p.wait_for_timeout(150); B.hoja(p).locator('#v-activar').click()
    B.espera(p, "CA.app.doc.nube && CA.app.doc.nube.version === 1 && CA.sync.estado === 'ok'", 20000); B.chk(True, 'activar QR vivo publica la versión 1 en el servidor')
    en = B.js(p, "(() => { const e = CA.nube.enlaces(CA.app.doc.nube, CA.ui.plat.baseURL()); return { c: e.consulta, a: e.avance, i: e.impreso(1) }; })()"); B.cerrar_hojas(p)
    try:
        e2 = []; c2 = ctx('celular'); a = pagina(c2, en['a'], errores=e2)
        B.chk(B.js(a, "CA.app.modo") == 'visor' and B.plan(a) == B.plan(p) and 'En vivo · versión 1' in a.locator('.franja.visor').inner_text(), 'otro dispositivo abre el enlace y ve la versión 1')
        a.locator('[data-acc="terminar"][data-id="' + B.js(a, "CA.app.doc.acts[1].id") + '"]').click(); B.hoja(a).locator('#q-nombre').fill('Prueba automática'); B.hoja(a).locator('#q-ok').click()
        B.espera(a, "CA.app.doc.acts[1].avance === 100 && CA.almacen.pref('cola', []).length === 0", 20000); B.chk(True, 'el avance marcado en el celular llega al servidor')
        B.js(p, "CA.sync.ciclo()"); B.espera(p, "CA.app.doc.acts[1].avance === 100 && CA.app.doc.nube.version === 2 && CA.sync.estado === 'ok'", 20000)
        B.chk(B.js(p, "CA.app.doc.bitacora[0].q") == 'Prueba automática', 'el autor recibe el avance y publica la versión 2')
        c3 = ctx('celular'); i = pagina(c3, en['i']); B.chk('ya no está vigente' in i.locator('.visor-impreso').inner_text(), 'un impreso de la versión 1 se reporta como no vigente'); c3.close()
        B.chk(not [x for x in err + e2 if 'Failed to load' not in x], f'sin errores de consola: {(err + e2)[:3]}')
    finally:
        B.acc(p, 'compartir-vivo'); p.wait_for_timeout(300); B.hoja(p).locator('#v-dejar').click(); p.wait_for_timeout(150); B.hoja(p).locator('[data-si]').click(); B.espera(p, "CA.app.doc.nube === null", 20000)
        B.chk(True, 'dejar de compartir retira el cronograma del servidor (limpieza)')
    b.close()
print(f'real_vivo: {B.ok} correctas, {B.fallas} fallas'); s.shutdown(); sys.exit(1 if B.fallas else 0)
