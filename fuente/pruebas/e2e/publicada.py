#!/usr/bin/env python3
"""Comprobación de la app ya publicada en GitHub Pages.
La app se entrega sin servidor del QR vivo: aquí se comprueba que no lo ofrece y que no se conecta a nada
fuera de su propia dirección. Si algún día se publica con servidor, se prueba además el QR vivo (y se borra lo creado)."""
import sys, os, json, pathlib, urllib.request
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from comun import *
import bateria as B
from playwright.sync_api import sync_playwright
URL = 'https://joraort19-hub.github.io/CronoActiv/'
ESPERADA = json.loads((RAIZ.parent / 'version.json').read_text(encoding='utf8'))
B.grupo_actual = 'publicada'
fuera = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=['--no-sandbox'], proxy={'server': os.environ['HTTPS_PROXY'], 'bypass': '127.0.0.1,localhost'})
    def ctx(tam):
        c = contexto(b, tam, hoy=False)
        c.on('request', lambda r: fuera.append(r.url) if not r.url.startswith((URL, 'data:', 'blob:')) else None); return c
    err = []; c1 = ctx('pc'); p = pagina(c1, URL, errores=err)
    B.chk(B.js(p, "CA.VERSION") == ESPERADA['version'] and B.js(p, "CA_BUILD.huella") == ESPERADA['huella'], f"la dirección pública sirve la versión {ESPERADA['version']} (huella {ESPERADA['huella']}): {B.js(p, 'CA.VERSION')} {B.js(p, 'CA_BUILD.huella')}")
    B.chk(B.js(p, "CA_BUILD.pwa") is True and B.js(p, "CA.app.doc.ejemplo") is True, 'es la app instalable y abre el ejemplo de estreno')
    B.chk(B.js(p, "CA.ui.plat.baseURL()") == URL, 'los enlaces usan la dirección pública')
    vivo = B.js(p, "CA.nube.configurada()")
    B.espera(p, "navigator.serviceWorker.ready.then(r => !!r.active)", 20000); B.chk(True, 'el modo sin conexión (service worker) queda instalado')
    B.preparar(p); pl = B.plan(p)
    # QR sin internet: se genera, se lee con un decodificador y se abre en otro dispositivo
    B.acc(p, 'compartir'); B.espera(p, "!!document.querySelector('.qr-caja svg')"); h = B.hoja(p)
    pestanas = [x.get_attribute('value') for x in h.locator('[name="tab"]').all()]; texto = h.inner_text()
    f = B.bajar(p, lambda: h.locator('[data-q="png"]').click()); qr = B.leer_qr_img(f); B.cerrar_hojas(p)
    B.chk(len(qr) == 1 and qr[0].startswith(URL + '#q='), f'QR sin internet leído: apunta a la dirección pública ({len(qr[0]) if qr else 0} caracteres)')
    c2 = ctx('celular'); v = pagina(c2, qr[0]); B.chk(B.js(v, "CA.app.modo") == 'visor' and B.plan(v) == pl, 'otro dispositivo abre el QR y ve el mismo cronograma'); c2.close()
    # PDF con QR desde la app publicada
    fp = B.bajar(p, lambda: (B.js(p, "CA.app.acc.exportar()"), B.hoja(p).locator('[data-e="pdf"]').click(), B.hoja(p).locator('[data-p="bajar"]').click()))
    B.chk(qr[0] in B.leer_qr_pdf(fp), 'el PDF exportado lleva un QR que se lee y abre el cronograma'); B.cerrar_hojas(p)
    if not vivo:
        B.chk(B.js(p, "CA.config.nube.url") == '' and B.js(p, "CA.nube.activa()") is False, 'la app publicada no tiene servidor: el QR vivo está apagado')
        B.chk(pestanas == ['copia', 'otros'] and 'QR vivo' not in texto, f'compartir ofrece solo QR sin internet y Enlace o archivo: {pestanas}')
        req = urllib.request.Request(URL + 'index.html?t=' + ESPERADA['huella'], headers={'Cache-Control': 'no-cache'})
        html = urllib.request.urlopen(req, timeout=30).read().decode('utf8')
        B.chk(len(html) > 500000 and not any(x in html.lower() for x in ('supabase', 'sb_publishable', 'sb_secret')), f'la página publicada ({len(html)} bytes) no nombra a Supabase ni lleva claves')
        viejo = B.js(p, "CA.nube.enlaces(CA.nube.crearClaves(), CA.ui.plat.baseURL()).avance")
        c3 = ctx('celular'); a = c3.new_page(); a.goto(viejo); a.wait_for_function('window.CA && CA.lista === true', timeout=20000); B.espera(a, "CA.app.modo === 'galeria'", 20000)
        B.chk('QR vivo está apagado' in a.locator('.avisos').inner_text(), 'un enlace en vivo antiguo explica que el QR vivo está apagado'); c3.close()
    else:
        B.acc(p, 'compartir'); B.hoja(p).locator('[name="tab"][value="vivo"]').check(force=True); p.wait_for_timeout(200); B.hoja(p).locator('#v-activar').click()
        B.espera(p, "CA.app.doc.nube && CA.app.doc.nube.version === 1 && CA.sync.estado === 'ok'", 25000); B.chk(True, 'QR vivo activado desde la app publicada: versión 1 en el servidor')
        try:
            fq = B.bajar(p, lambda: B.hoja(p).locator('[data-q="png"]').click()); en = B.js(p, "(() => { const e = CA.nube.enlaces(CA.app.doc.nube, CA.ui.plat.baseURL()); return { c: e.consulta, a: e.avance, i: e.impreso(1) }; })()"); B.cerrar_hojas(p)
            B.chk(B.leer_qr_img(fq) == [en['c']] and en['c'].startswith(URL + '#v='), 'el QR vivo se lee y es el enlace corto de consulta')
            e2 = []; c3 = ctx('celular'); a = pagina(c3, en['a'], errores=e2)
            B.chk(B.js(a, "CA.app.modo") == 'visor' and B.plan(a) == pl and 'En vivo · versión 1' in a.locator('.franja.visor').inner_text(), 'un celular abre el enlace de avances y ve la versión 1 en vivo')
            vis = B.vis(a, '[data-acc="vista"][data-v="lista"]'); vis.click(); a.locator('button.fila').nth(1).click(); B.hoja(a).locator('[data-av="100"]').click(); B.hoja(a).locator('#v-nota').fill('Prueba de publicación'); B.hoja(a).locator('#v-enviar').click()
            B.hoja(a).locator('#q-nombre').fill('Prueba automática'); B.hoja(a).locator('#q-ok').click()
            B.espera(a, "CA.app.doc.acts[1].avance === 100 && CA.almacen.pref('cola', []).length === 0", 25000); B.chk(True, 'el avance marcado en el celular llega al servidor')
            B.js(p, "CA.sync.ciclo()"); B.espera(p, "CA.app.doc.acts[1].avance === 100 && CA.app.doc.nube.version === 2 && CA.sync.estado === 'ok'", 25000)
            B.chk(B.js(p, "CA.app.doc.bitacora[0].n") == 'Prueba de publicación' and B.js(p, "CA.app.doc.bitacora[0].q") == 'Prueba automática', 'el autor recibe el avance con nombre y nota, y publica la versión 2')
            c4 = ctx('celular'); i = pagina(c4, en['i']); B.chk('ya no está vigente' in i.locator('.visor-impreso').inner_text(), 'escanear un impreso de la versión 1 avisa que ya no está vigente'); c4.close()
            err += e2; c3.close()
        finally:
            B.acc(p, 'compartir-vivo'); p.wait_for_timeout(300); B.hoja(p).locator('#v-dejar').click(); p.wait_for_timeout(200); B.hoja(p).locator('[data-si]').click(); B.espera(p, "CA.app.doc.nube === null", 25000); B.cerrar_hojas(p)
            B.chk(True, 'limpieza: se dejó de compartir y se borró del servidor')
    reales = [x for x in err if 'Failed to load resource' not in x]; B.chk(not reales, f'sin errores de consola: {reales[:3]}')
    # sin conexión, ya instalada
    p.reload(); B.espera(p, "window.CA && CA.lista === true && !!navigator.serviceWorker.controller", 20000); c1.set_offline(True); p.reload(); B.espera(p, "window.CA && CA.lista === true", 20000)
    B.chk(B.js(p, "CA.app.modo") == 'editor' and len(B.plan(p)) == 5, 'sin conexión: la app publicada abre y conserva el cronograma'); c1.set_offline(False)
    anfitriones = sorted(set(u.split('/')[2] for u in fuera))
    if not vivo: B.chk(not fuera, f'ninguna petición salió hacia otro servidor: {anfitriones[:5]}')
    b.close()
print(f'publicada: {B.ok} correctas, {B.fallas} fallas'); sys.exit(1 if B.fallas else 0)
