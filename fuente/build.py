#!/usr/bin/env python3
"""Construye CronoActiv a partir de fuente/.

    python3 build.py            -> las tres salidas en ../dist/
    python3 build.py app        -> solo la app instalable

Salidas:
  dist/CronoActiv.html   Página única, con todo dentro. Se abre con doble clic.
  dist/app/              App instalable (index.html + sw.js + manifiesto + iconos). Es lo que se publica.
  dist/artefacto/        Los mismos archivos sin unir, para la versión de prueba dentro de Claude.
"""
import base64, hashlib, json, pathlib, re, shutil, sys

AQUI = pathlib.Path(__file__).resolve().parent
DIST = AQUI.parent / 'dist'
VENDOR = ['qrcode.js', 'jspdf.umd.min.js']


def leer(p):
    return (AQUI / p).read_text(encoding='utf8')


def fuentes_css():
    def cara(familia, archivo, pesos):
        b64 = base64.b64encode((AQUI / 'vendor' / archivo).read_bytes()).decode()
        return ("@font-face{font-family:'%s';font-style:normal;font-weight:%s;font-display:swap;"
                "src:url(data:font/woff2;base64,%s) format('woff2')}" % (familia, pesos, b64))
    return cara('Bricolage Grotesque', 'bricolage.woff2', '200 800') + '\n' + cara('Figtree', 'figtree.woff2', '300 900')


def main():
    solo = sys.argv[1] if len(sys.argv) > 1 else ''
    src = sorted(p.name for p in (AQUI / 'src').glob('[0-9][0-9]_*.js'))
    css = fuentes_css() + '\n' + leer('css/app.css')
    version = re.search(r"CA\.VERSION = '([^']+)'", leer('src/01_util.js')).group(1)
    h = hashlib.sha1()
    for n in src:
        h.update(leer('src/' + n).encode())
    h.update(css.encode())
    for v in VENDOR:
        h.update((AQUI / 'vendor' / v).read_bytes())
    huella = h.hexdigest()[:10]
    plantilla = leer('index.plantilla.html')
    seguro = lambda js: js.replace('</script', '<\\/script')

    def pagina(cabeza, scripts):
        return plantilla.replace('<!--CABEZA-->', cabeza).replace('<!--SCRIPTS-->', scripts)

    def build_js(pwa):
        return 'window.CA_BUILD=%s;' % json.dumps({'pwa': pwa, 'version': version, 'huella': huella})

    unido = ('<script>%s</script>\n' % '{BUILD}') + \
        ''.join('<script>/* %s */\n%s</script>\n' % (v, seguro(leer('vendor/' + v))) for v in VENDOR) + \
        '<script>\n' + '\n'.join(seguro(leer('src/' + n)) for n in src) + '\n</script>'
    estilo = '<style>\n' + css + '\n</style>'
    DIST.mkdir(exist_ok=True)

    # 1) app instalable
    app = DIST / 'app'
    if app.exists():
        shutil.rmtree(app)
    (app / 'iconos').mkdir(parents=True)
    cabeza_pwa = ('<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="iconos/icono-32.png" sizes="32x32">\n'
                  '<link rel="apple-touch-icon" href="iconos/icono-180.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n'
                  '<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="CronoActiv">\n' + estilo)
    (app / 'index.html').write_text(pagina(cabeza_pwa, unido.replace('{BUILD}', build_js(True))), encoding='utf8')
    (app / 'sw.js').write_text(leer('pwa/sw.js').replace('__HASH__', huella), encoding='utf8')
    shutil.copy(AQUI / 'pwa' / 'manifest.webmanifest', app / 'manifest.webmanifest')
    for p in (AQUI / 'pwa' / 'iconos').glob('*.png'):
        shutil.copy(p, app / 'iconos' / p.name)
    (app / 'version.json').write_text(json.dumps({'version': version, 'huella': huella}), encoding='utf8')
    (app / '.nojekyll').write_text('', encoding='utf8')
    print('dist/app/            ', (app / 'index.html').stat().st_size // 1024, 'KB  versión', version, huella)
    if solo == 'app':
        return

    # 2) página única
    icono = base64.b64encode((AQUI / 'pwa' / 'iconos' / 'icono-32.png').read_bytes()).decode()
    cabeza_unica = '<link rel="icon" href="data:image/png;base64,%s">\n%s' % (icono, estilo)
    (DIST / 'CronoActiv.html').write_text(pagina(cabeza_unica, unido.replace('{BUILD}', build_js(False))), encoding='utf8')
    print('dist/CronoActiv.html ', (DIST / 'CronoActiv.html').stat().st_size // 1024, 'KB')

    # 3) archivos sueltos para el artefacto de Claude
    art = DIST / 'artefacto'
    if art.exists():
        shutil.rmtree(art)
    for d in ('css', 'js', 'vendor'):
        (art / d).mkdir(parents=True)
    (art / 'css' / 'app.css').write_text(css, encoding='utf8')
    for v in VENDOR:
        shutil.copy(AQUI / 'vendor' / v, art / 'vendor' / v)
    for n in src:
        shutil.copy(AQUI / 'src' / n, art / 'js' / n)
    scripts = '<script>%s</script>\n' % build_js(False) + \
        ''.join('<script src="vendor/%s"></script>\n' % v for v in VENDOR) + \
        ''.join('<script src="js/%s"></script>\n' % n for n in src)
    (art / 'index.html').write_text(pagina('<link rel="icon" href="data:image/png;base64,%s">\n<link rel="stylesheet" href="css/app.css">' % icono, scripts.rstrip()), encoding='utf8')
    print('dist/artefacto/      ', len(list(art.rglob('*.*'))), 'archivos')


if __name__ == '__main__':
    main()
