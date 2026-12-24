"""Ayudas comunes de la batería de navegador."""
import http.server, socketserver, threading, pathlib, functools, subprocess, time, urllib.request
RAIZ = pathlib.Path(__file__).resolve().parents[2]
DIST = RAIZ.parent / 'dist'
CAP = pathlib.Path(__file__).parent / 'capturas'
CHROME = '/usr/bin/google-chrome'
PUERTO, PUENTE = 8765, 54330
BASE = f'http://127.0.0.1:{PUERTO}/'
HOY = '2027-01-20'
TAM = {'celular': (390, 844), 'tableta': (820, 1180), 'pc': (1440, 900)}

class _Silencio(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()

def servir(carpeta=None):
    socketserver.TCPServer.allow_reuse_address = True
    h = functools.partial(_Silencio, directory=str(carpeta or DIST / 'app'))
    s = socketserver.ThreadingTCPServer(('127.0.0.1', PUERTO), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s

def puente():
    """Arranca el puente al Postgres local si no está ya arriba."""
    try:
        urllib.request.urlopen(f'http://127.0.0.1:{PUENTE}/__reanudar', timeout=1); return None
    except Exception:
        p = subprocess.Popen(['node', str(RAIZ / 'pruebas' / 'puente_nube.mjs')], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        time.sleep(1.2); return p

INIT = "window.CA_HOY='%s'; window.CA_CONFIG={nube:{url:'http://127.0.0.1:%d',clave:'prueba'}};" % (HOY, PUENTE)

def contexto(navegador, tam='pc', hoy=True, **kw):
    w, h = TAM[tam] if isinstance(tam, str) else tam
    c = navegador.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, locale='es-MX', timezone_id='America/Mexico_City',
                              has_touch=(tam == 'celular'), is_mobile=(tam == 'celular'), accept_downloads=True, **kw)
    if hoy: c.add_init_script(INIT)
    return c

def pagina(ctx, url=BASE, errores=None):
    p = ctx.new_page()
    if errores is not None:
        p.on('console', lambda m: errores.append('consola: ' + m.text) if m.type == 'error' else None)
        p.on('pageerror', lambda e: errores.append('excepción: ' + str(e)))
    p.goto(url)
    p.wait_for_function('window.CA && CA.lista === true', timeout=15000)
    return p

def desborde(p):
    """Devuelve elementos que se salen del ancho de la página (no debe haber)."""
    return p.evaluate("""() => { const W = document.documentElement.clientWidth, out = [];
      if (document.documentElement.scrollWidth > W + 1) out.push('la página se desplaza de lado: ' + document.documentElement.scrollWidth + ' > ' + W);
      for (const el of document.querySelectorAll('#app *, .hoja *')) { if (el.closest('.g-der') || el.closest('svg')) continue; const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > W + 1.5 || r.left < -1.5)) { out.push(el.tagName + '.' + el.className + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ']'); if (out.length > 6) break; } }
      return out; }""")
