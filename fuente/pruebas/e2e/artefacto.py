# La versión de archivos sueltos (la que se publica como artefacto) simulando el entorno de Claude: window.claude.use
import sys; sys.path.insert(0, '/home/claude/cronoactiv/fuente/pruebas/e2e')
from comun import *
import bateria as B
from playwright.sync_api import sync_playwright
s = servir(DIST / 'artefacto')
with sync_playwright() as pw:
    import os
    b = pw.chromium.launch(executable_path=CHROME, args=['--no-sandbox'], proxy={'server': os.environ['HTTPS_PROXY'], 'bypass': '127.0.0.1,localhost'})
    c = contexto(b, 'pc', hoy=False)
    c.add_init_script("window.CA_HOY='2027-01-20'; window.__guardados=[]; window.claude={use: async (n) => n === 'downloads' ? { save: async (o) => { window.__guardados.push([o.filename, o.data.size || o.data.length]); return {status:'saved'}; } } : null, hot: { snapshot(f){ window.__snap=f; }, ready(f){ f({}); } } };")
    err = []; p = pagina(c, errores=err); B.grupo_actual = 'artefacto'
    B.chk(B.js(p, "CA.app.modo") == 'editor' and B.js(p, "CA.ui.plat.enArtefacto") is True, 'archivos sueltos: carga dentro del entorno simulado de Claude')
    B.chk(B.js(p, "CA.ui.plat.baseURL()") == 'https://joraort19-hub.github.io/CronoActiv/' and B.js(p, "CA.nube.activa()") is False, 'dentro de Claude: los QR apuntan a la dirección pública y el QR vivo se declara no disponible')
    B.js(p, "CA.app.acc.exportar()"); B.hoja(p).locator('[data-e="xlsx"]').click(); p.wait_for_timeout(400)
    B.js(p, "CA.app.acc.exportar()"); B.hoja(p).locator('[data-e="pdf"]').click(); B.hoja(p).locator('[data-p="bajar"]').click(); p.wait_for_timeout(700)
    g = B.js(p, "window.__guardados"); B.chk(len(g) == 2 and g[0][0].endswith('.xlsx') and g[1][0].endswith('.pdf') and g[1][1] > 5000, f'dentro de Claude: las descargas pasan por la capacidad de descargas: {g}')
    B.acc(p, 'compartir'); B.espera(p, "!!document.querySelector('.qr-caja svg')")
    if B.js(p, "CA.nube.configurada()"):
        B.hoja(p).locator('[name="tab"][value="vivo"]').check(force=True); p.wait_for_timeout(120)
        B.chk('no puede conectarse al servidor' in B.hoja(p).inner_text(), 'dentro de Claude: la pestaña de QR vivo explica por qué no está disponible')
    else:
        B.chk(B.hoja(p).locator('[name="tab"]').count() == 2 and 'QR vivo' not in B.hoja(p).inner_text(), 'dentro de Claude: sin servidor, compartir no ofrece el QR vivo')
    B.cerrar_hojas(p)
    B.chk(B.js(p, "JSON.stringify(window.__snap())") == '{"doc":"' + B.js(p, "CA.app.doc.id") + '","vista":"gantt"}', 'dentro de Claude: guarda qué cronograma y vista estaban abiertos para sobrevivir a una republicación')
    B.chk(not err, f'sin errores: {err[:3]}'); b.close()
print(f'artefacto: {B.ok} correctas, {B.fallas} fallas'); s.shutdown(); sys.exit(1 if B.fallas else 0)
