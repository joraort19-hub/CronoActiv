#!/usr/bin/env python3
"""Batería de navegador de CronoActiv (Chrome real con Playwright).

    python3 bateria.py            -> todo
    python3 bateria.py edicion    -> solo los grupos cuyo nombre contenga ese texto

Requiere: python3 ../../build.py  y, para el grupo "vivo", ../levantar_pg.sh (el puente se arranca solo).
"""
import sys, json, re, time, subprocess, pathlib, datetime, traceback, io
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from comun import *
from playwright.sync_api import sync_playwright
import cv2, zxingcpp, pypdf, openpyxl, docx, numpy as np
from PIL import Image

SAL = pathlib.Path(__file__).parent / 'salida'; SAL.mkdir(exist_ok=True)
ok = fallas = 0
detalle = []
grupo_actual = ''

def chk(cond, que):
    global ok, fallas
    if cond: ok += 1
    else:
        fallas += 1; detalle.append(f'[{grupo_actual}] {que}'); print('    FALLA:', que)
    return bool(cond)

def vis(p, sel): return p.locator(sel + ':visible').first
def acc(p, nombre): vis(p, f'[data-acc="{nombre}"]').click()
def hoja(p): return p.locator('.hoja').last
def cerrar_hojas(p):
    for _ in range(4):
        if p.locator('.hoja').count() == 0: break
        p.keyboard.press('Escape'); p.wait_for_timeout(60)
def js(p, expr): return p.evaluate(expr)
def espera(p, expr, ms=8000): p.wait_for_function(expr, timeout=ms)
def plan(p): return js(p, "CA.app.doc.acts.map(a => [a.nombre, CA.util.deDia(CA.app.plan.por[a.id].ini), CA.util.deDia(CA.app.plan.por[a.id].fin), a.avance, CA.app.plan.por[a.id].estado])")
def nuevo_doc(p, titulo='Prueba', inicio='2027-01-18'):
    if js(p, "CA.app.modo") != 'galeria': acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'")
    acc(p, 'nuevo'); hoja(p).locator('#n-titulo').fill(titulo); hoja(p).locator('#n-inicio').fill(inicio); hoja(p).locator('#n-ok').click()
    espera(p, "CA.app.modo === 'editor'")
def capturar(p, texto):
    acc(p, 'captura'); hoja(p).locator('#cap-txt').fill(texto); p.wait_for_timeout(260); hoja(p).locator('#cap-ok').click(); p.wait_for_timeout(120)
def bajar(p, disparo):
    with p.expect_download(timeout=20000) as d: disparo()
    dl = d.value; ruta = SAL / dl.suggested_filename; dl.save_as(ruta); return ruta
def leer_qr_img(ruta):
    return [x.text for x in zxingcpp.read_barcodes(cv2.imread(str(ruta)))]
def leer_qr_pdf(ruta, paginas=None):
    n = len(pypdf.PdfReader(ruta).pages); out = []
    for pg in (paginas or range(1, n + 1)):
        base = SAL / ('qr-' + ruta.stem + f'-{pg}')
        subprocess.run(['pdftoppm', '-r', '200', '-png', '-f', str(pg), '-l', str(pg), '-singlefile', str(ruta), str(base)], check=True)
        out += leer_qr_img(str(base) + '.png')
    return out
def sql(q): return subprocess.run(['psql', '-h', '/tmp', '-p', '54329', '-U', 'postgres', '-d', 'cronoactiv', '-At', '-c', q], capture_output=True, text=True).stdout.strip()
def puente_cmd(c):
    import urllib.request
    urllib.request.urlopen(f'http://127.0.0.1:{PUENTE}/__{c}', timeout=3).read()

TEXTO = "# Preparación\nConvocatoria, 3 días, Ana\nRegistro de participantes, 1 semana, Luis\n# Ejecución\nTaller, 2 días, Ana, tras 1\nEvaluación, 1 día, @Eva\nEntrega de constancias, hito, Ana"

# ============================================================== grupos
def g_arranque(b):
    err = []; ctx = contexto(b, 'pc'); p = pagina(ctx, errores=err)
    chk(js(p, "CA.app.modo") == 'editor' and js(p, "CA.app.doc.ejemplo") is True, 'el primer arranque abre un ejemplo marcado como tal')
    chk(p.locator('.franja.info').count() == 1, 'franja que avisa que es un ejemplo')
    chk(js(p, "CA.app.res.atrasadas") == 1 and js(p, "CA.app.res.terminadas") == 1, 'el ejemplo trae una atrasada y una terminada para mostrar el semáforo')
    acc(p, 'quitar-ejemplo'); chk(p.locator('.franja.info').count() == 0, '«Entendido» quita la franja')
    acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'")
    chk(p.locator('.doc').count() == 1 and 'Feria' in p.locator('.doc-tit').inner_text(), 'la galería lista el ejemplo')
    chk(p.locator('.plantilla').count() == 8, '8 plantillas')
    for pl, n in (('curso', 12), ('software', 13), ('semana', 5)):
        vis(p, f'[data-acc="plantilla"][data-id="{pl}"]').click(); hoja(p).locator('#n-inicio').fill('2027-03-01'); hoja(p).locator('#n-ok').click()
        espera(p, "CA.app.modo === 'editor'")
        chk(js(p, "CA.app.doc.acts.length") == n and js(p, "CA.app.plan.avisos.length") == 0, f'plantilla {pl}: {n} actividades sin avisos')
        chk(js(p, "CA.app.vista") == 'gantt' and p.locator('.g-barra, .g-hito').count() == n, f'plantilla {pl}: abre en Gantt con {n} barras')
        acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'")
    chk(p.locator('.doc').count() == 4, 'los cronogramas creados quedan guardados')
    acc(p, 'tema'); chk(js(p, "document.documentElement.dataset.theme") == 'light', 'tema crema'); acc(p, 'tema'); chk(js(p, "document.documentElement.dataset.theme") == 'dark', 'tema oscuro')
    chk(js(p, "getComputedStyle(document.body).backgroundColor") == 'rgb(20, 25, 44)', 'el fondo oscuro se aplica')
    acc(p, 'tema')
    p.reload(); espera(p, "window.CA && CA.lista === true"); chk(js(p, "CA.app.modo") == 'galeria' and p.locator('.doc').count() == 4, 'tras recargar sigue la galería con 4 cronogramas')
    chk(js(p, "getComputedStyle(document.body).backgroundColor") != 'rgb(255, 255, 255)', 'el fondo nunca es blanco puro')
    chk(not err, f'sin errores de consola: {err[:3]}'); ctx.close()

def g_edicion(b):
    for tam in ('pc', 'celular'):
        err = []; ctx = contexto(b, tam); p = pagina(ctx, errores=err); nuevo_doc(p, 'Edición ' + tam)
        chk(p.locator('.vacio').count() == 1, f'{tam}: cronograma nuevo muestra estado vacío con acciones')
        acc(p, 'nueva-act'); h = hoja(p)
        h.locator('#a-nombre').fill('Levantamiento'); h.locator('#a-resp').fill('Ana'); h.locator('#a-dur').fill('3'); p.wait_for_timeout(200)
        chk('lun 18 ene' in h.locator('#a-calc').inner_text() and 'mié 20 ene' in h.locator('#a-calc').inner_text(), f'{tam}: el editor calcula «del lun 18 al mié 20» en vivo')
        h.locator('[data-cerrar]').last.click()
        chk(plan(p) == [['Levantamiento', '2027-01-18', '2027-01-20', 0, 'en-curso']], f'{tam}: primera actividad guardada')
        acc(p, 'nueva-act'); h = hoja(p); h.locator('#a-nombre').fill('Diseño'); h.locator('#a-dur').fill('2'); p.wait_for_timeout(200)
        chk(h.locator('[name="a-modo"][value="tras"]').is_checked() and 'Levantamiento' in h.locator('#a-preds').inner_text(), f'{tam}: la segunda se encadena sola con la anterior')
        h.locator('[data-cerrar]').last.click()
        chk(plan(p)[1][1:3] == ['2027-01-21', '2027-01-22'], f'{tam}: empieza al día siguiente hábil')
        # cascada
        vis(p, '[data-acc="vista"][data-v="lista"]').click(); p.locator('button.fila').first.click(); h = hoja(p)
        h.locator('[data-paso="1"]').click(); h.locator('[data-paso="1"]').click(); p.wait_for_timeout(250); h.locator('[data-cerrar]').last.click()
        chk(plan(p)[0][2] == '2027-01-22' and plan(p)[1][1:3] == ['2027-01-25', '2027-01-26'], f'{tam}: al alargar la primera, la segunda se recorre (salta el fin de semana)')
        # fecha en sábado
        p.locator('button.fila').nth(1).click(); h = hoja(p); h.locator('[name="a-modo"][value="fecha"]').check(force=True); h.locator('#a-fecha').fill('2027-01-30'); p.wait_for_timeout(250)
        chk('inhábil' in h.locator('#a-calc').inner_text() and plan(p)[1][1] == '2027-02-02', f'{tam}: fecha en sábado se recorre (el lunes 1 feb es festivo) y lo explica')
        h.locator('#a-hito').check(); p.wait_for_timeout(200); chk(js(p, "CA.app.doc.acts[1].dur") == 0 and h.locator('#a-dur').is_disabled(), f'{tam}: hito sin duración')
        h.locator('#a-hito').uncheck(); h.locator('[data-av="100"]').click(); p.wait_for_timeout(200); chk('Terminada' in h.locator('#a-calc').inner_text(), f'{tam}: avance 100 % la marca terminada')
        h.locator('[data-cerrar]').last.click()
        # deshacer / rehacer
        antes = plan(p)
        js(p, "CA.app.deshacer()"); chk(plan(p)[1][3] == 0 and plan(p)[1][1] == '2027-01-25', f'{tam}: deshacer revierte toda la edición de la hoja')
        js(p, "CA.app.rehacer()"); chk(plan(p) == antes, f'{tam}: rehacer la devuelve')
        # captura rápida
        acc(p, 'captura'); h = hoja(p); h.locator('#cap-txt').fill(TEXTO); p.wait_for_timeout(300)
        chk(h.locator('.previa-lista li').count() == 5 and 'Agregar 5 actividades' in h.locator('#cap-ok').inner_text(), f'{tam}: la captura muestra la vista previa de 5 actividades')
        chk('2 fases' in h.locator('#cap-prev').inner_text(), f'{tam}: detecta las 2 fases')
        h.locator('#cap-ok').click(); p.wait_for_timeout(150)
        chk(js(p, "CA.app.doc.acts.length") == 7 and js(p, "CA.app.doc.fases.length") == 2, f'{tam}: agrega 5 actividades y 2 fases')
        pl = plan(p)
        chk(pl[2][0] == 'Convocatoria' and pl[4][1] == js(p, "CA.util.deDia(CA.app.plan.cal.sumar(CA.app.plan.por[CA.app.doc.acts[2].id].fin, 1))"), f'{tam}: «tras 1» arranca al terminar la primera de la lista')
        chk(js(p, "CA.app.doc.acts[5].resp") == 'Eva' and js(p, "CA.app.doc.acts[6].dur") == 0, f'{tam}: @responsable e hito')
        js(p, "CA.app.deshacer()"); chk(js(p, "CA.app.doc.acts.length") == 2, f'{tam}: un solo deshacer quita toda la captura'); js(p, "CA.app.rehacer()")
        capturar(p, "Actividad\tResponsable\tInicio\tFin\nRevisión final\tLuis\t22/03/2027\t24/03/2027")
        chk(plan(p)[7][:3] == ['Revisión final', '2027-03-22', '2027-03-24'], f'{tam}: pegado de Excel con encabezados')
        # eliminar con deshacer, duplicar, reordenar
        vis(p, '[data-acc="vista"][data-v="lista"]').click(); p.locator('button.fila').nth(7).click(); hoja(p).locator('[data-x="quitar"]').click(); p.wait_for_timeout(100)
        chk(js(p, "CA.app.doc.acts.length") == 7 and p.locator('.aviso').count() >= 1, f'{tam}: eliminar muestra aviso con deshacer')
        p.locator('.aviso .btn-txt').last.click(); chk(js(p, "CA.app.doc.acts.length") == 8, f'{tam}: el aviso deshace la eliminación')
        p.locator('button.fila').nth(7).click(); hoja(p).locator('[data-x="subir"]').click(); p.wait_for_timeout(80); chk(plan(p)[6][0] == 'Revisión final', f'{tam}: subir en la lista'); hoja(p).locator('[data-cerrar]').last.click()
        # quitar predecesora no rompe la cadena
        js(p, "CA.app.cambiar(d => CA.modelo.quitarAct(d, d.acts[2].id, CA.app.plan))")
        chk(js(p, "CA.app.plan.avisos.length") == 0 and all(x[1] for x in plan(p)), f'{tam}: quitar una actividad intermedia deja fechas válidas')
        # datos, calendario, fases, membrete
        acc(p, 'datos'); hoja(p).locator('#d-titulo').fill('Plan de capacitación 2027'); hoja(p).locator('#d-org').fill('Dirección de Personal'); p.wait_for_timeout(250); hoja(p).locator('[data-cerrar]').last.click()
        chk('Plan de capacitación 2027' in p.locator('.cab-nombre').inner_text() and 'Dirección de Personal' in p.locator('.cab-sub').inner_text(), f'{tam}: título y dependencia en la cabecera')
        fin0 = js(p, "CA.app.plan.fin")
        js(p, "CA.app.acc.calendario()"); h = hoja(p); chk('Día de la Constitución' in h.inner_text(), f'{tam}: el calendario lista los festivos que caen en el periodo')
        h.locator('[data-dow="6"]').check(force=True); p.wait_for_timeout(250); chk(js(p, "CA.app.doc.cal.habiles[6]") == 1, f'{tam}: sábado laborable')
        h = hoja(p); h.locator('#c-fecha').fill('2027-01-19'); h.locator('#c-nombre').fill('Asueto local'); h.locator('#c-mas').click(); p.wait_for_timeout(250)
        chk(plan(p)[0][2] == '2027-01-23' and 'Asueto local' in hoja(p).inner_text(), f'{tam}: el inhábil propio recorre la primera actividad (ahora termina el sábado 23)')
        hoja(p).locator('[data-cerrar]').last.click()
        js(p, "CA.app.acc.fases()"); h = hoja(p); h.locator('input.campo').first.fill('Arranque'); h.locator('.color[data-f="0"][data-color="5"]').click(); p.wait_for_timeout(200); hoja(p).locator('[data-cerrar]').last.click()
        chk(js(p, "CA.app.doc.fases[0].nombre") == 'Arranque' and js(p, "CA.app.doc.fases[0].color") == 5, f'{tam}: fase renombrada y con otro color')
        js(p, "CA.app.acc.membrete()"); h = hoja(p)
        Image.new('RGBA', (900, 300), (22, 88, 123, 255)).save(SAL / 'logo.png')
        with p.expect_file_chooser() as fc: h.locator('#m-logo').click()
        fc.value.set_files(str(SAL / 'logo.png')); espera(p, "!!CA.app.doc.membrete.logo")
        dim = js(p, "CA.exp.imagen(CA.app.doc.membrete.logo)"); chk(dim and dim['w'] == 520 and dim['h'] == 173, f'{tam}: el logotipo se reduce a 520 px de ancho ({dim and dim["w"]}×{dim and dim["h"]})')
        h = hoja(p); h.locator('[data-linea="0"]').fill('H. Ayuntamiento'); h.locator('#m-pie').fill('Av. Principal 1'); h.locator('#m-f3').click(); p.wait_for_timeout(150)
        h = hoja(p); h.locator('[data-fi="0"][data-k="nombre"]').fill('Ana Torres'); p.wait_for_timeout(250); hoja(p).locator('[data-cerrar]').last.click()
        chk(js(p, "CA.app.doc.membrete.firmas.map(f => f.rol).join()") == 'Elaboró,Revisó,Autorizó' and js(p, "CA.app.doc.membrete.firmas[0].nombre") == 'Ana Torres', f'{tam}: tres firmas')
        # plan original y reprogramar
        js(p, "CA.app.cambiar(d => CA.modelo.fijarBase(d, CA.app.plan))"); js(p, "CA.app.cambiar(d => { d.acts[0].dur += 2; })")
        vis(p, '[data-acc="vista"][data-v="lista"]').click(); chk('contra el plan original' in p.locator('.lista').inner_text(), f'{tam}: la lista muestra el desvío contra el plan original')
        vis(p, '[data-acc="vista"][data-v="gantt"]').click(); chk(p.locator('.g-base').count() >= 5, f'{tam}: el Gantt dibuja el plan original')
        js(p, "CA.app.acc.reprogramar()"); hoja(p).locator('#r-fecha').fill('2027-06-07'); hoja(p).locator('#r-cero').check(); hoja(p).locator('#r-ok').click(); p.wait_for_timeout(150)
        chk(plan(p)[0][1] == '2027-06-07' and all(x[3] == 0 for x in plan(p)) and js(p, "CA.app.doc.base") is None, f'{tam}: reprogramar mueve todo al 7 de junio y reinicia avances')
        # atajos de teclado (solo pc)
        if tam == 'pc':
            n = js(p, "CA.app.doc.acts.length"); p.keyboard.press('Control+z'); chk(plan(p)[0][1] != '2027-06-07', 'pc: Ctrl+Z deshace'); p.keyboard.press('Control+y'); chk(plan(p)[0][1] == '2027-06-07', 'pc: Ctrl+Y rehace')
            p.keyboard.press('n'); chk(p.locator('.hoja').count() == 1, 'pc: la tecla N abre una actividad nueva'); p.keyboard.press('Escape'); chk(js(p, "CA.app.doc.acts.length") == n, 'pc: cerrarla vacía no deja basura')
        # persistencia
        estado = js(p, "JSON.stringify([CA.app.doc.titulo, CA.app.doc.acts.length, CA.app.doc.membrete.firmas.length, CA.app.doc.cal.extra.length])")
        p.wait_for_timeout(500); p.reload(); espera(p, "window.CA && CA.lista === true")
        chk(js(p, "CA.app.modo") == 'editor' and js(p, "JSON.stringify([CA.app.doc.titulo, CA.app.doc.acts.length, CA.app.doc.membrete.firmas.length, CA.app.doc.cal.extra.length])") == estado, f'{tam}: tras recargar vuelve al mismo cronograma con todo guardado')
        chk(not err, f'{tam}: sin errores de consola: {err[:3]}'); ctx.close()

def preparar(p, n=None):
    """Deja un cronograma completo de prueba abierto."""
    nuevo_doc(p, 'Jornada de capacitación en atención ciudadana', '2027-01-11'); capturar(p, TEXTO)
    js(p, """CA.app.cambiar(d => { d.org = 'Dirección de Personal'; d.descripcion = 'Curso para el personal de ventanilla.'; d.acts[0].avance = 100; d.acts[1].avance = 60; d.acts[1].notas = 'Faltan dos áreas por confirmar';
        d.membrete.lineas = ['H. Ayuntamiento Municipal', 'Secretaría de Administración', '']; d.membrete.pie = 'Av. Principal 1, Centro'; d.membrete.firmas = [{rol:'Elaboró', nombre:'Ana Torres', cargo:'Jefa de Capacitación'}, {rol:'Autorizó', nombre:'Luis Méndez', cargo:'Director'}]; })""")
    if n: js(p, f"CA.app.cambiar(d => {{ for (let i = d.acts.length; i < {n}; i++) CA.modelo.nuevaAct(d, {{ nombre: 'Actividad adicional número ' + (i + 1), dur: 1 + i % 4, modo: 'tras', pred: [d.acts[d.acts.length - 1].id], resp: ['Ana', 'Luis', 'Eva'][i % 3] }}); }})")

def g_vistas(b):
    for tam in ('celular', 'tableta', 'pc'):
        for tema in ('crema', 'oscuro'):
            err = []; ctx = contexto(b, tam, color_scheme='dark' if tema == 'oscuro' else 'light'); p = pagina(ctx, errores=err); preparar(p)
            W = TAM[tam][0]; et = f'{tam}/{tema}'
            for v in ('hoy', 'lista', 'gantt', 'calendario'):
                vis(p, f'[data-acc="vista"][data-v="{v}"]').click(); p.wait_for_timeout(80)
                d = desborde(p); chk(not d, f'{et} {v}: nada se sale del ancho: {d[:3]}')
                cortados = js(p, "[...document.querySelectorAll('.btn, .pestana, .pildora, .chip')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim()).slice(0, 4)")
                chk(not cortados, f'{et} {v}: ningún botón ni etiqueta con texto cortado: {cortados}')
                if tema == 'crema' or v == 'gantt': p.screenshot(path=str(CAP / f'{tam}-{tema}-{v}.png'))
            chk(js(p, "getComputedStyle(document.body).backgroundColor") == ('rgb(20, 25, 44)' if tema == 'oscuro' else 'rgb(245, 238, 221)'), f'{et}: fondo del tema')
            # Gantt: filas alineadas y barras donde dice el plan
            vis(p, '[data-acc="vista"][data-v="gantt"]').click()
            al = js(p, "(() => { const a = [...document.querySelectorAll('.g-izq .g-nombre')], f = [...document.querySelectorAll('.g-cuerpo .g-fila')]; return a.length === f.length && a.every((x, i) => Math.abs(x.getBoundingClientRect().top - f[i].getBoundingClientRect().top) < 0.6 && Math.abs(x.getBoundingClientRect().height - f[i].getBoundingClientRect().height) < 0.6); })()")
            chk(al, f'{et}: cada nombre queda alineado con su fila del Gantt')
            pos = js(p, "(() => { const dw = CA.app.gz, p = CA.app.plan, T0 = p.ini - 2; return CA.app.doc.acts.filter(a => a.dur > 0).every(a => { const el = document.querySelector('.g-barra[data-id=\"' + a.id + '\"]'), r = p.por[a.id]; return el && Math.abs(parseFloat(el.style.left) - (r.ini - T0) * dw) < 0.01 && Math.abs(parseFloat(el.style.width) - (r.fin - r.ini + 1) * dw) < 0.01; }); })()")
            chk(pos, f'{et}: cada barra empieza y mide lo que dice el plan')
            chk(p.locator('.g-hito').count() == 1 and p.locator('.g-hoy').count() == 1 and p.locator('.g-dep path').count() == 4, f'{et}: hito, línea de hoy y 4 flechas de dependencia')
            z0 = js(p, "CA.app.gz"); vis(p, '[data-acc="zoom"][data-z="-1"]').click(); chk(js(p, "CA.app.gz") < z0, f'{et}: alejar el Gantt'); vis(p, '[data-acc="zoom"][data-z="0"]').click(); chk(js(p, "CA.app.gz") == z0, f'{et}: «Ajustar» vuelve a la escala automática')
            # calendario
            vis(p, '[data-acc="vista"][data-v="calendario"]').click()
            chk(p.locator('.mes-tit').inner_text().lower() == 'enero 2027' and p.locator('.cal-dia').count() == 35, f'{et}: calendario de enero de 2027 con 5 semanas')
            chk(p.locator('.cal-dia.es-hoy .cal-num').inner_text() == '20' and p.locator('.cal-dia.inh:not(.fuera)').count() == 11, f'{et}: hoy marcado y 11 días inhábiles en enero (fines de semana y 1 de enero)')
            vis(p, '[data-acc="mes"][data-m="1"]').click(); chk(p.locator('.mes-tit').inner_text().lower() == 'febrero 2027', f'{et}: mes siguiente'); vis(p, '[data-acc="mes"][data-m="0"]').click()
            p.locator('.cal-dia.es-hoy').click(); chk('Registro de participantes' in hoja(p).inner_text() and 'miércoles 20 de enero' in hoja(p).inner_text(), f'{et}: tocar un día lista sus actividades'); cerrar_hojas(p)
            # filtro por responsable
            vis(p, '[data-acc="vista"][data-v="lista"]').click(); vis(p, '[data-cambio="filtro-resp"]').select_option('luis')
            chk(p.locator('button.fila').count() == 1, f'{et}: el filtro por responsable deja solo las de Luis'); vis(p, '[data-cambio="filtro-resp"]').select_option('')
            # hojas: caben en pantalla y no desbordan
            H = TAM[tam][1]
            def revisa(nombre):
                p.wait_for_timeout(230)
                r = js(p, "(() => { const h = [...document.querySelectorAll('.hoja')].pop(); if (!h) return null; const r = h.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()")
                chk(r and r[0] >= -0.5 and r[2] <= W + 0.5 and r[1] >= -0.5 and r[3] <= H + 0.5, f'{et} hoja «{nombre}»: cabe en la pantalla {r}')
                d = desborde(p); chk(not d, f'{et} hoja «{nombre}»: nada se sale: {d[:3]}')
                cortados = js(p, "[...document.querySelectorAll('.hoja .btn, .hoja .segmentos span')].filter(e => e.offsetParent && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)).map(e => e.textContent.trim()).slice(0, 4)")
                chk(not cortados, f'{et} hoja «{nombre}»: sin textos cortados: {cortados}')
            for nombre, abre in (('menú', "CA.app.acc.menu()"), ('datos', "CA.app.acc.datos()"), ('calendario laboral', "CA.app.acc.calendario()"), ('fases', "CA.app.acc.fases()"), ('membrete', "CA.app.acc.membrete()"), ('captura', "CA.app.acc.captura()"),
                                 ('actividad', "CA.app.editarAct(CA.app.doc.acts[1].id)"), ('exportar', "CA.app.acc.exportar()"), ('reprogramar', "CA.app.acc.reprogramar()"), ('compartir', "CA.app.acc.compartir()")):
                js(p, abre); revisa(nombre)
                if nombre == 'compartir':
                    espera(p, "!!document.querySelector('.qr-caja svg')"); p.screenshot(path=str(CAP / f'{tam}-{tema}-compartir.png')) if tema == 'crema' else None
                    for t in ('vivo', 'otros'): hoja(p).locator(f'[name="tab"][value="{t}"]').check(force=True); revisa('compartir/' + t)
                if nombre == 'actividad' and tema == 'crema': p.screenshot(path=str(CAP / f'{tam}-{tema}-actividad.png'))
                cerrar_hojas(p)
            js(p, "CA.app.acc.exportar()"); hoja(p).locator('[data-e="pdf"]').click(); revisa('PDF'); cerrar_hojas(p)
            js(p, "CA.app.acc.exportar()"); hoja(p).locator('[data-e="ics"]').click(); revisa('calendario .ics'); cerrar_hojas(p)
            acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'"); d = desborde(p); chk(not d, f'{et} galería: nada se sale: {d[:3]}')
            if tema == 'crema': p.screenshot(path=str(CAP / f'{tam}-{tema}-galeria.png'))
            chk(not err, f'{et}: sin errores de consola: {err[:3]}'); ctx.close()

def g_exportar(b):
    err = []; ctx = contexto(b, 'pc'); p = pagina(ctx, errores=err); preparar(p)
    Image.new('RGB', (600, 200), (244, 135, 75)).save(SAL / 'logo2.png')
    js(p, "CA.app.acc.membrete()")
    with p.expect_file_chooser() as fc: hoja(p).locator('#m-logo').click()
    fc.value.set_files(str(SAL / 'logo2.png')); espera(p, "!!CA.app.doc.membrete.logo"); cerrar_hojas(p)
    pl = plan(p); titulo = js(p, "CA.app.doc.titulo"); huella = js(p, "CA.codec.huella(CA.app.doc)")
    def exp(clave): js(p, "CA.app.acc.exportar()"); return lambda: hoja(p).locator(f'[data-e="{clave}"]').click()
    # PDF con opciones por defecto
    js(p, "CA.app.acc.exportar()"); hoja(p).locator('[data-e="pdf"]').click(); f = bajar(p, lambda: hoja(p).locator('[data-p="bajar"]').click())
    rd = pypdf.PdfReader(f); txt = subprocess.run(['pdftotext', '-layout', str(f), '-'], capture_output=True, text=True).stdout; plano = re.sub(r'\s+', ' ', txt)
    chk(f.name == 'cronoactiv-jornada-de-capacitacion-en-atencion-ciudadana.pdf', f'nombre del PDF: {f.name}')
    chk(len(rd.pages) == 2 and abs(float(rd.pages[0].mediabox.width) - 792) < 1, 'PDF carta horizontal de 2 páginas')
    chk(all(x[0][:20] in plano for x in pl) and titulo in plano and 'H. Ayuntamiento Municipal' in plano and 'Ana Torres' in plano and 'Huella ' + huella in plano, 'PDF: título, las 5 actividades, membrete, firma y huella')
    chk('Faltan dos áreas por confirmar' in plano and 'Diagrama de Gantt' in plano and 'Página 2 de 2' in plano, 'PDF: nota de la actividad, Gantt y paginación')
    imgs = subprocess.run(['pdfimages', '-list', str(f)], capture_output=True, text=True).stdout.strip().splitlines()[2:]
    chk(len(imgs) >= 2 and all(' 520 ' in l and ' 173 ' in l for l in imgs if ' image ' in l), f'PDF: lleva el logotipo (520×173) en cada página: {len(imgs)} imágenes')
    qr = leer_qr_pdf(f); esperado = js(p, "CA.codec.partesQR(CA.app.doc, CA.ui.plat.baseURL()).then(q => q.prefijo + q.carga)")
    chk(esperado in qr, 'PDF: el QR impreso se lee y coincide con el enlace del cronograma')
    subprocess.run(['pdftoppm', '-r', '80', '-png', str(f), str(CAP / 'pdf-app')], check=True)
    # PDF oficio vertical, fondo blanco, sin Gantt ni QR
    js(p, "CA.app.acc.exportar()"); hoja(p).locator('[data-e="pdf"]').click(); h = hoja(p)
    h.locator('[name="p-papel"][value="oficio"]').check(force=True); h.locator('[name="p-hor"][value="0"]').check(force=True); h.locator('[name="p-crema"][value="0"]').check(force=True); h.locator('#p-gantt').uncheck(); h.locator('#p-qr').uncheck()
    f2 = bajar(p, lambda: hoja(p).locator('[data-p="bajar"]').click()); rd2 = pypdf.PdfReader(f2)
    chk(abs(float(rd2.pages[0].mediabox.width) / 72 * 25.4 - 215.9) < 0.3 and abs(float(rd2.pages[0].mediabox.height) / 72 * 25.4 - 340) < 0.3, 'PDF oficio vertical: 21.59 × 34 cm')
    chk(len(rd2.pages) == 1 and not leer_qr_pdf(f2) and 'Gantt' not in rd2.pages[0].extract_text(), 'PDF sin Gantt ni QR cuando se desmarcan')
    subprocess.run(['pdftoppm', '-r', '50', '-png', '-singlefile', str(f2), str(SAL / 'blanco')], check=True); esq = Image.open(SAL / 'blanco.png').convert('RGB').getpixel((5, 5))
    chk(esq == (255, 255, 255), f'PDF con fondo blanco para imprimir {esq}')
    js(p, "CA.app.acc.exportar()"); hoja(p).locator('[data-e="pdf"]').click(); chk(hoja(p).locator('[name="p-papel"][value="oficio"]').is_checked(), 'la hoja de PDF recuerda las últimas opciones'); cerrar_hojas(p)
    js(p, "CA.almacen.prefPon('pdf', {})")
    # Word
    f = bajar(p, exp('docx')); dc = docx.Document(f)
    chk(dc.paragraphs[0].text == titulo and len(dc.tables[0].rows) == 1 + 5 + 2, 'Word: título y tabla con encabezado, 5 actividades y 2 fases')
    chk(len(dc.inline_shapes) == 1 and 'Ana Torres' in dc.tables[1].rows[0].cells[0].text, 'Word: imagen del Gantt y firmas')
    chk('H. Ayuntamiento Municipal' in '\n'.join(c.text for tb in dc.sections[0].header.tables for r in tb.rows for c in r.cells), 'Word: membrete en el encabezado')
    r = subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', str(SAL / 'lo'), str(f)], capture_output=True, text=True, timeout=180)
    lo = SAL / 'lo' / (f.stem + '.pdf'); chk(lo.exists() and len(pypdf.PdfReader(lo).pages) == 2, 'Word: LibreOffice lo abre y da 2 páginas (tabla y Gantt)')
    if lo.exists(): subprocess.run(['pdftoppm', '-r', '70', '-png', str(lo), str(CAP / 'word-app')], check=True)
    # Excel
    f = bajar(p, exp('xlsx')); wb = openpyxl.load_workbook(f); ws = wb['Cronograma']
    chk(wb.sheetnames == ['Cronograma', 'Gantt'] and ws['A1'].value == titulo, 'Excel: dos hojas y título')
    chk(all(ws.cell(6 + i, 2).value == x[0] and ws.cell(6 + i, 5).value.strftime('%Y-%m-%d') == x[1] and ws.cell(6 + i, 6).value.strftime('%Y-%m-%d') == x[2] for i, x in enumerate(pl)), 'Excel: nombres y fechas reales coinciden con el plan')
    # Imagen
    f = bajar(p, exp('png')); im = Image.open(f).convert('RGB'); a = np.asarray(im)
    chk(im.width == 2200 and im.height > 500 and a.std() > 20 and tuple(a[3, 3]) == (251, 246, 233), f'Imagen: 2200 px de ancho, fondo crema y con contenido ({im.size})')
    im.save(CAP / 'imagen-gantt.png')
    # Calendario
    js(p, "CA.app.acc.exportar()"); hoja(p).locator('[data-e="ics"]').click(); h = hoja(p); h.locator('#i-resp').select_option('Ana'); h.locator('#i-rec').check()
    f = bajar(p, lambda: hoja(p).locator('#i-ok').click()); ics = f.read_bytes().decode('utf8')
    import icalendar; evs = [c for c in icalendar.Calendar.from_ical(ics).walk('VEVENT')]
    chk(len(evs) == 2 and 'VALARM' in ics and sorted(str(e['SUMMARY']) for e in evs) == ['Taller', '◆ Entrega de constancias'], 'Calendario: solo las pendientes de Ana (2), con recordatorio')
    chk(evs[0].decoded('DTSTART').isoformat() == pl[2][1] and (evs[0].decoded('DTEND') - datetime.timedelta(days=1)).isoformat() == pl[2][2], 'Calendario: fechas del evento iguales al plan')
    # CSV y reporte
    f = bajar(p, exp('csv')); c = f.read_bytes(); chk(c[:3] == b'\xef\xbb\xbf' and c.decode('utf8').count('\r\n') == 6, 'CSV con BOM y 5 filas')
    js(p, "CA.app.acc.exportar()"); hoja(p).locator('[data-e="reporte"]').click(); t = hoja(p).locator('textarea').input_value()
    chk('Avance: 50 % (esperado a hoy: 100 %)' in t and 'Atrasadas:\n' in t and '• Taller (Ana)' in t and titulo in t, 'Reporte de avance en texto con atrasadas y responsables'); cerrar_hojas(p)
    chk(not err, f'sin errores de consola: {err[:3]}'); ctx.close()

def g_qr(b):
    err = []; ctx = contexto(b, 'pc', permissions=['clipboard-read', 'clipboard-write']); p = pagina(ctx, errores=err); preparar(p)
    pl = plan(p); huella = js(p, "CA.codec.huella(CA.app.doc)")
    acc(p, 'compartir'); espera(p, "!!document.querySelector('.qr-caja svg')"); h = hoja(p)
    chk('Fácil de leer' in h.inner_text() and huella in h.inner_text(), 'compartir: QR fácil de leer y con su huella')
    f = bajar(p, lambda: h.locator('[data-q="png"]').click()); qr = leer_qr_img(f)
    chk(len(qr) == 1 and qr[0].startswith(BASE + '#q='), f'la imagen del QR se lee: {qr[0][:60] if qr else None}')
    fc = bajar(p, lambda: h.locator('[data-q="cartel"]').click()); chk(qr[0] in leer_qr_pdf(fc), 'el cartel en PDF lleva el mismo código')
    subprocess.run(['pdftoppm', '-r', '70', '-png', '-singlefile', str(fc), str(CAP / 'cartel-app')], check=True)
    h.locator('[data-q="copiar"]').click(); p.wait_for_timeout(150); enlace = js(p, "navigator.clipboard.readText()")
    chk(enlace.startswith(BASE + '#c='), 'copiar enlace deja en el portapapeles el enlace con el cronograma')
    h.locator('[name="tab"][value="otros"]').check(force=True); fa = bajar(p, lambda: hoja(p).locator('[data-o="archivo"]').click())
    arch = json.loads(fa.read_text(encoding='utf8')); chk(arch['tipo'] == 'cronoactiv' and arch['doc']['nube'] is None and fa.name.endswith('.cronoactiv.json'), 'archivo de CronoActiv sin claves del QR vivo')
    cerrar_hojas(p)
    # quien escanea: otro dispositivo (celular) sin nada guardado
    for nombre, url in (('QR', qr[0]), ('enlace', enlace)):
        e2 = []; c2 = contexto(b, 'celular'); v = pagina(c2, url, errores=e2)
        chk(js(v, "CA.app.modo") == 'visor' and plan(v) == pl, f'{nombre}: abre en modo visor con las mismas actividades, fechas y avances')
        chk(js(v, "CA.codec.huella(CA.app.doc)") == huella and huella in v.locator('.franja.visor').inner_text(), f'{nombre}: la huella coincide con la del autor')
        chk(v.locator('[data-acc="nueva-act"]:visible').count() == 0 and v.locator('.t-listo').count() == 0 and v.locator('[data-acc="compartir"]:visible').count() == 0, f'{nombre}: es de solo lectura')
        vis(v, '[data-acc="vista"][data-v="lista"]').click(); v.locator('button.fila').nth(1).click(); chk('Faltan dos áreas por confirmar' in hoja(v).inner_text() and hoja(v).locator('#v-enviar').count() == 0, f'{nombre}: el detalle muestra notas y no deja editar'); cerrar_hojas(v)
        d = desborde(v); chk(not d, f'{nombre}: el visor no desborda en celular: {d[:3]}')
        if nombre == 'QR':
            v.screenshot(path=str(CAP / 'visor-copia-celular.png'))
            fp = bajar(v, lambda: (js(v, "CA.app.acc.exportar()"), hoja(v).locator('[data-e="csv"]').click())); chk(fp.stat().st_size > 100, 'el visor también puede exportar')
            acc(v, 'guardar-copia'); espera(v, "CA.app.modo === 'editor'"); chk(plan(v) == pl and '#' not in v.url, 'guardar copia la vuelve editable en ese dispositivo')
            acc(v, 'inicio'); espera(v, "CA.app.modo === 'galeria'"); chk(v.locator('.doc').count() == 1, 'la copia queda en su galería (sin crear el ejemplo de estreno)')
        chk(not e2, f'{nombre}: visor sin errores de consola: {e2[:3]}'); c2.close()
    # enlaces dañados
    c3 = contexto(b, 'celular'); v = pagina(c3, qr[0][:-5]); chk(js(v, "CA.app.modo") != 'visor' and 'incompleto' in v.locator('.aviso').first.inner_text(), 'enlace cortado: avisa y no abre nada roto'); c3.close()
    c3 = contexto(b, 'celular'); v = pagina(c3, BASE + '#c=AAAAAAAA7'); chk(js(v, "CA.app.modo") != 'visor', 'enlace inventado: no abre'); c3.close()
    # importar el archivo en otro dispositivo
    c4 = contexto(b, 'pc'); v = pagina(c4); acc(v, 'inicio'); espera(v, "CA.app.modo === 'galeria'")
    with v.expect_file_chooser() as fch: acc(v, 'importar')
    fch.value.set_files(str(fa)); espera(v, "CA.app.modo === 'editor'"); chk(plan(v) == pl and js(v, "CA.app.doc.membrete.firmas.length") == 2, 'importar el archivo en otro dispositivo trae todo'); c4.close()
    # abrir un enlace pegándolo
    acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'"); acc(p, 'abrir-enlace'); hoja(p).locator('#en-txt').fill('Mira: ' + enlace); hoja(p).locator('#en-ok').click(); espera(p, "CA.app.modo === 'visor'")
    chk(plan(p) == pl, '«Abrir un enlace» acepta el enlace pegado con texto alrededor')
    # cronograma grande: el QR avisa
    acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'"); preparar(p, 400)
    js(p, "CA.app.cambiar(d => d.acts.forEach((a, i) => { a.nombre = 'Actividad ' + i + ' ' + Math.random().toString(36).slice(2) + ' con un nombre largo y distinto'; }))")
    acc(p, 'compartir'); p.wait_for_timeout(700); chk('demasiado grande para un solo código' in hoja(p).inner_text(), '400 actividades: avisa que no cabe en un código y ofrece alternativas'); cerrar_hojas(p)
    t0 = time.time(); vis(p, '[data-acc="vista"][data-v="gantt"]').click(); vis(p, '[data-acc="vista"][data-v="lista"]').click(); dt = time.time() - t0
    chk(dt < 3 and p.locator('button.fila').count() == 400, f'400 actividades: Gantt y lista se pintan en {dt:.2f} s')
    chk(not err, f'sin errores de consola: {err[:3]}'); ctx.close()

def g_vivo(b):
    if 'pg listo' not in subprocess.run([str(RAIZ / 'pruebas' / 'levantar_pg.sh')], capture_output=True, text=True).stdout: chk(False, 'no se pudo levantar el Postgres local'); return
    pp = puente(); puente_cmd('reanudar')
    err = []; ctx = contexto(b, 'pc'); p = pagina(ctx, errores=err); preparar(p); pl = plan(p)
    acc(p, 'compartir'); hoja(p).locator('[name="tab"][value="vivo"]').check(force=True); p.wait_for_timeout(100)
    chk('siempre muestra la versión vigente' in hoja(p).inner_text(), 'QR vivo: explica qué hace antes de activarlo')
    hoja(p).locator('#v-activar').click(); espera(p, "CA.app.doc.nube && CA.app.doc.nube.version === 1 && CA.sync.estado === 'ok'")
    chk('Versión 1 publicada' in hoja(p).inner_text() and 'v1' in p.locator('#estado-nube').inner_text(), 'QR vivo activado: versión 1 publicada y estado en la cabecera')
    nb = js(p, "CA.app.doc.nube"); en = js(p, "(() => { const e = CA.nube.enlaces(CA.app.doc.nube, CA.ui.plat.baseURL()); return { c: e.consulta, a: e.avance, i1: e.impreso(1) }; })()")
    f = bajar(p, lambda: hoja(p).locator('[data-q="png"]').click()); chk(leer_qr_img(f) == [en['c']], 'el QR de consulta se lee y es el enlace corto')
    hoja(p).locator('[name="tv"][value="avance"]').check(force=True); p.wait_for_timeout(120)
    f = bajar(p, lambda: hoja(p).locator('[data-q="png"]').click()); chk(leer_qr_img(f) == [en['a']] and len(en['a']) < 150, f'el QR de avances es otro enlace corto ({len(en["a"])} caracteres)')
    cerrar_hojas(p)
    fila = sql(f"select blob from ca_cronogramas where id='{nb['id']}'"); chk(len(fila) > 200 and 'Jornada' not in fila and 'Convocatoria' not in fila, 'en la base de datos solo hay texto cifrado')
    chk(nb['k'] not in sql("select string_agg(id||blob||edit_hash||coalesce(avance_hash,''),'') from ca_cronogramas") and nb['te'] not in sql("select string_agg(edit_hash,'') from ca_cronogramas"), 'la clave y los tokens no están en el servidor')
    # responsable con enlace de avances (celular)
    e2 = []; c2 = contexto(b, 'celular'); a = pagina(c2, en['a'], errores=e2)
    chk(js(a, "CA.app.modo") == 'visor' and plan(a) == pl and 'En vivo · versión 1' in a.locator('.franja.visor').inner_text() and 'marcar avances' in a.locator('.franja.visor').inner_text(), 'responsable: ve la versión 1 en vivo y puede marcar avances')
    a.screenshot(path=str(CAP / 'visor-vivo-celular.png'))
    a.locator('[data-acc="terminar"][data-id="' + js(a, "CA.app.doc.acts[1].id") + '"]').click(); chk('Quién marca' in hoja(a).inner_text(), 'responsable: la primera vez pide su nombre'); hoja(a).locator('#q-nombre').fill('Luis Méndez'); hoja(a).locator('#q-ok').click()
    espera(a, "CA.app.doc.acts[1].avance === 100"); chk(plan(a)[1][3] == 100, 'responsable: su avance se ve al instante en su pantalla')
    espera(a, "CA.almacen.pref('cola', []).length === 0"); chk(sql(f"select count(*) from ca_avances where crono_id='{nb['id']}'") == '1', 'el avance llegó al servidor (cifrado)')
    # el autor lo recibe
    js(p, "CA.sync.ciclo()"); espera(p, "CA.app.doc.acts[1].avance === 100 && CA.app.doc.nube.version === 2 && CA.sync.estado === 'ok'")
    chk(js(p, "CA.app.doc.bitacora.length") == 1 and js(p, "CA.app.doc.bitacora[0].q") == 'Luis Méndez', 'autor: recibe el avance con el nombre de quien lo marcó')
    chk('Luis Méndez marcó' in p.locator('.avisos').inner_text(), 'autor: aviso de quién marcó qué')
    chk(sql(f"select count(*) from ca_avances where crono_id='{nb['id']}'") == '0' and sql(f"select version from ca_cronogramas where id='{nb['id']}'") == '2', 'servidor: versión 2 publicada y avances ya fusionados podados')
    # segundo avance con nota desde el detalle
    js(a, "CA.visor.refrescar()"); espera(a, "CA.app.visor.version === 2")
    vis(a, '[data-acc="vista"][data-v="lista"]').click(); a.locator('button.fila').nth(2).click(); hoja(a).locator('[data-av="50"]').click(); hoja(a).locator('#v-nota').fill('Falta el salón'); hoja(a).locator('#v-enviar').click()
    espera(a, "CA.app.doc.acts[2].avance === 50 && CA.almacen.pref('cola', []).length === 0")
    js(p, "CA.sync.ciclo()"); espera(p, "CA.app.doc.acts[2].avance === 50 && CA.app.doc.nube.version === 3")
    chk(js(p, "CA.app.doc.bitacora[1].n") == 'Falta el salón', 'autor: recibe también la nota del avance')
    # visitante de solo consulta
    c3 = contexto(b, 'tableta'); v = pagina(c3, en['c'])
    chk(js(v, "CA.app.visor.version") == 3 and plan(v)[1][3] == 100 and plan(v)[2][3] == 50, 'consulta: ve la versión vigente (3) con los avances')
    chk(v.locator('.t-listo').count() == 0 and 'marcar avances' not in v.locator('.franja.visor').inner_text(), 'consulta: no puede marcar avances')
    vis(v, '[data-acc="vista"][data-v="lista"]').click(); v.locator('button.fila').nth(2).click(); chk('Falta el salón' in hoja(v).inner_text() and 'Luis Méndez' in hoja(v).inner_text() and hoja(v).locator('#v-enviar').count() == 0, 'consulta: ve la bitácora y no tiene botón de enviar'); cerrar_hojas(v)
    # el autor cambia algo: los visores lo ven
    js(p, "CA.app.cambiar(d => { d.titulo = 'Jornada reprogramada'; d.acts[3].dur = 4; })"); js(p, "CA.sync.publicar()"); espera(p, "CA.app.doc.nube.version === 4 && CA.sync.estado === 'ok'")
    js(v, "CA.visor.refrescar()"); espera(v, "CA.app.visor.version === 4")
    chk(js(v, "CA.app.doc.titulo") == 'Jornada reprogramada' and plan(v) == plan(p) and 'versión 4' in v.locator('.franja.visor').inner_text(), 'consulta: al actualizar ve el título y las fechas nuevas (versión 4)')
    # impreso verificable
    c4 = contexto(b, 'celular'); i = pagina(c4, en['i1']); chk('ya no está vigente' in i.locator('.visor-impreso').inner_text() and 'versión 1' in i.locator('.visor-impreso').inner_text(), 'impreso viejo (versión 1): al escanearlo avisa que ya no está vigente')
    i.screenshot(path=str(CAP / 'visor-impreso-viejo.png')); c4.close()
    c4 = contexto(b, 'celular'); i = pagina(c4, en['c'] + '.4'); chk('está vigente' in i.locator('.visor-impreso').inner_text(), 'impreso de la versión 4: confirma que está vigente'); c4.close()
    # el PDF del autor lleva el QR vivo con su versión
    js(p, "CA.app.acc.exportar()"); hoja(p).locator('[data-e="pdf"]').click(); f = bajar(p, lambda: hoja(p).locator('[data-p="bajar"]').click())
    chk(en['c'] + '.4' in leer_qr_pdf(f, [1]) and 'Versión 4' in pypdf.PdfReader(f).pages[0].extract_text(), 'PDF del autor: QR corto junto al título con la versión 4, y la versión en el pie')
    # clave equivocada / enlace de otro
    c5 = contexto(b, 'celular'); x = pagina(c5, BASE + '#v=' + nb['id'] + '.' + 'A' * 43); chk(js(x, "CA.app.modo") != 'visor' and 'clave' in x.locator('.aviso').first.inner_text(), 'con una clave equivocada no se abre nada'); c5.close()
    # sin conexión: el responsable marca y se envía al volver la red
    puente_cmd('cortar'); a.locator('button.fila').nth(3).click(); hoja(a).locator('[data-av="25"]').click(); hoja(a).locator('#v-enviar').click(); a.wait_for_timeout(600)
    chk(plan(a)[3][3] == 25 and js(a, "CA.almacen.pref('cola', []).length") == 1 and 'espera conexión' in a.locator('.franja.visor').inner_text(), 'sin conexión: el avance se ve y queda en espera')
    js(p, "CA.app.cambiar(d => { d.acts[0].notas = 'Editado sin red'; })"); js(p, "CA.sync.publicar()"); espera(p, "CA.sync.estado === 'sin-red'"); chk('Sin conexión' in p.locator('#estado-nube').inner_text(), 'autor sin conexión: lo indica y conserva el cambio')
    puente_cmd('reanudar'); js(a, "CA.visor.refrescar()"); espera(a, "CA.almacen.pref('cola', []).length === 0")
    js(p, "CA.sync.ciclo()"); espera(p, "CA.app.doc.acts[3].avance === 25 && CA.sync.estado === 'ok'", 12000)
    chk(js(p, "CA.app.doc.acts[0].notas") == 'Editado sin red' and js(p, "CA.app.doc.nube.pendiente") is False, 'al volver la red: el avance en espera llega y el cambio del autor se publica')
    # recarga del visor sin red: muestra lo último visto
    puente_cmd('cortar'); a.reload(); espera(a, "window.CA && CA.lista === true"); a.wait_for_timeout(500)
    chk(js(a, "CA.app.modo") == 'visor' and 'Sin conexión' in a.locator('.franja.visor').inner_text() and len(plan(a)) == 5, 'visor sin red: abre con lo último que se cargó y lo dice'); puente_cmd('reanudar')
    # dos dispositivos del autor: conflicto y resolución
    otro = js(p, "JSON.stringify(CA.app.doc)"); c6 = contexto(b, 'pc'); o = pagina(c6); js(o, f"CA.almacen.importar(JSON.stringify({{tipo:'cronoactiv', v:1, doc: {otro}}})).then(d => CA.app.abrirDoc(d[0]))"); espera(o, "CA.app.modo === 'editor' && CA.sync.estado === 'ok'")
    js(o, "CA.app.cambiar(d => { d.titulo = 'Desde el segundo dispositivo'; })"); js(o, "CA.sync.publicar()"); espera(o, "CA.sync.estado === 'ok' && !CA.app.doc.nube.pendiente")
    js(p, "CA.app.cambiar(d => { d.titulo = 'Desde el primero'; })"); js(p, "CA.sync.publicar()"); espera(p, "CA.sync.estado === 'conflicto'")
    chk('conflicto' in p.locator('#estado-nube').inner_text().lower() and 'Otro dispositivo' in p.locator('.avisos').inner_text(), 'dos dispositivos del autor: detecta el conflicto en lugar de pisar la versión')
    js(p, "CA.sync.resolver()"); hoja(p).locator('[data-r="traer"]').click(); espera(p, "CA.sync.estado === 'ok' && CA.app.doc.titulo === 'Desde el segundo dispositivo'"); chk(True, 'conflicto: «Traer la del servidor» deja la versión del otro dispositivo')
    js(p, "CA.app.deshacer()"); chk(js(p, "CA.app.doc.titulo") == 'Desde el primero', 'conflicto: la versión local se puede recuperar con deshacer'); c6.close()
    # apagar avances y dejar de compartir
    js(p, "CA.sync.publicar({forzar: true})"); espera(p, "CA.sync.estado === 'ok'")
    acc(p, 'compartir-vivo'); p.wait_for_timeout(200); hoja(p).locator('#v-sa').uncheck(); espera(p, "CA.app.doc.nube.sa === true && CA.sync.estado === 'ok'"); cerrar_hojas(p)
    js(a, "CA.visor.refrescar()"); a.wait_for_timeout(500); chk(a.locator('.t-listo').count() == 0, 'al apagar los avances, el responsable deja de ver los botones de marcar')
    acc(p, 'compartir-vivo'); p.wait_for_timeout(200); hoja(p).locator('#v-dejar').click(); p.wait_for_timeout(120); hoja(p).locator('[data-si]').click(); espera(p, "CA.app.doc.nube === null")
    chk(sql(f"select count(*) from ca_cronogramas where id='{nb['id']}'") == '0' and p.locator('#estado-nube').inner_text() == '', 'dejar de compartir borra todo del servidor'); cerrar_hojas(p)
    js(v, "CA.visor.refrescar()"); v.wait_for_timeout(500); chk('ya no se comparte en vivo' in v.locator('.franja.visor').inner_text(), 'visor: avisa que ya no se comparte y conserva lo último visto')
    c7 = contexto(b, 'celular'); n = pagina(c7, en['c']); chk(js(n, "CA.app.modo") != 'visor' and 'ya no está publicado' in n.locator('.aviso').first.inner_text(), 'quien llega después: aviso claro de que ya no está publicado'); c7.close()
    reales = [x for x in err + e2 if 'Failed to load resource' not in x]  # los cortes de red provocados dejan ese mensaje del navegador
    chk(not reales, f'sin errores de consola: {reales[:3]}')
    ctx.close(); c2.close(); c3.close()
    if pp: pp.terminate()

def g_instalable(b):
    err = []; ctx = contexto(b, 'celular'); p = pagina(ctx, errores=err); p.on('requestfailed', lambda r: err.append('falló ' + r.url))
    man = js(p, "fetch(document.querySelector('link[rel=manifest]').href).then(r => r.json())")
    chk(man['name'] == 'CronoActiv' and man['display'] == 'standalone' and len(man['icons']) == 3, 'manifiesto de app instalable')
    chk(all(js(p, f"fetch('{i['src']}').then(r => r.ok && r.headers.get('content-type'))") == 'image/png' for i in man['icons']), 'los iconos existen')
    espera(p, "navigator.serviceWorker.ready.then(r => !!r.active)", 15000); p.reload(); espera(p, "window.CA && CA.lista === true && !!navigator.serviceWorker.controller", 15000)
    nuevo_doc(p, 'Sin conexión'); capturar(p, TEXTO); p.wait_for_timeout(600)
    ctx.set_offline(True); p.reload(); espera(p, "window.CA && CA.lista === true", 15000)
    chk(js(p, "CA.app.modo") == 'editor' and js(p, "CA.app.doc.titulo") == 'Sin conexión' and js(p, "CA.app.doc.acts.length") == 5, 'sin conexión: la app abre y el cronograma sigue ahí')
    acc(p, 'nueva-act'); hoja(p).locator('#a-nombre').fill('Hecha sin red'); hoja(p).locator('[data-cerrar]').last.click(); chk(js(p, "CA.app.doc.acts.length") == 6, 'sin conexión: se puede seguir editando')
    acc(p, 'compartir'); espera(p, "!!document.querySelector('.qr-caja svg')"); chk(True, 'sin conexión: el QR autocontenido se genera igual'); cerrar_hojas(p)
    f = bajar(p, lambda: (js(p, "CA.app.acc.exportar()"), hoja(p).locator('[data-e="xlsx"]').click())); chk(f.stat().st_size > 3000, 'sin conexión: exporta a Excel')
    ctx.set_offline(False); chk(not err, f'sin conexión no se pide nada a la red ni hay errores: {err[:4]}'); ctx.close()
    # página única abierta como archivo
    err = []; ctx = contexto(b, 'pc'); p = ctx.new_page(); p.on('pageerror', lambda e: err.append(str(e))); p.goto((DIST / 'CronoActiv.html').as_uri()); espera(p, "window.CA && CA.lista === true")
    chk(js(p, "CA.app.modo") == 'editor' and js(p, "CA.ui.plat.baseURL()") == 'https://joraort19-hub.github.io/CronoActiv/', 'página única (doble clic): funciona y sus QR apuntan a la dirección pública')
    acc(p, 'compartir'); espera(p, "!!document.querySelector('.qr-caja svg')"); chk('joraort19-hub.github.io/CronoActiv' in hoja(p).inner_text(), 'página única: avisa a qué dirección abren los códigos'); cerrar_hojas(p)
    f = bajar(p, lambda: (js(p, "CA.app.acc.exportar()"), hoja(p).locator('[data-e="pdf"]').click(), hoja(p).locator('[data-p="bajar"]').click())); chk(len(pypdf.PdfReader(f).pages) >= 2, 'página única: exporta PDF')
    chk(not err, f'página única sin errores: {err[:3]}'); ctx.close()

def g_robustez(b):
    err = []; ctx = contexto(b, 'pc'); p = pagina(ctx, errores=err)
    malo = {'tipo': 'cronoactiv', 'v': 1, 'doc': {'titulo': '<img src=x onerror="window.__xss=1">Título', 'org': '"><script>window.__xss=2</script>', 'inicio': '2027-01-18',
            'fases': [{'id': 'f1', 'nombre': '<svg onload=window.__xss=3>', 'color': 2}],
            'acts': [{'id': 'a1', 'nombre': '<img src=x onerror=window.__xss=4>', 'resp': '<b onmouseover=window.__xss=5>Ana</b>', 'dur': 2, 'fase': 'f1', 'notas': "');window.__xss=6;//", 'fecha': '2027-01-18'},
                     {'id': 'a2', 'nombre': 'javascript:window.__xss=7', 'dur': 1, 'modo': 'tras', 'pred': ['a1', 'a2', 'zz']}],
            'membrete': {'logo': 'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9IndpbmRvdy5fX3hzcz04Ij48L3N2Zz4=', 'lineas': ['<script>window.__xss=9</script>'], 'firmas': [{'rol': '<i>x', 'nombre': '<img src=x onerror=window.__xss=10>'}]},
            'cal': {'extra': [{'fecha': '2027-01-19', 'nombre': '<img src=x onerror=window.__xss=11>'}]}}}
    (SAL / 'malo.cronoactiv.json').write_text(json.dumps(malo), encoding='utf8')
    acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'")
    with p.expect_file_chooser() as fc: acc(p, 'importar')
    fc.value.set_files(str(SAL / 'malo.cronoactiv.json')); espera(p, "CA.app.modo === 'editor'")
    for v in ('hoy', 'lista', 'gantt', 'calendario'): vis(p, f'[data-acc="vista"][data-v="{v}"]').click(); p.wait_for_timeout(60)
    for abre in ("CA.app.acc.menu()", "CA.app.acc.datos()", "CA.app.acc.calendario()", "CA.app.acc.fases()", "CA.app.acc.membrete()", "CA.app.editarAct(CA.app.doc.acts[0].id)", "CA.app.editarAct(CA.app.doc.acts[1].id)", "CA.app.acc.compartir()", "CA.app.acc.exportar()"):
        js(p, abre); p.wait_for_timeout(120); cerrar_hojas(p)
    p.locator('.cal-dia.con').first.click() if p.locator('.cal-dia.con').count() else None; cerrar_hojas(p)
    acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'"); p.wait_for_timeout(300)
    chk(js(p, "window.__xss") is None, 'archivo malicioso: ningún texto del archivo se ejecuta como código')
    chk(p.locator('#app img, #app script, #app svg[onload]').count() == 0 and '<img src=x' in p.locator('.doc-tit').first.inner_text(), 'archivo malicioso: el texto se muestra tal cual, sin crear elementos')
    acc(p, 'abrir', ) if False else vis(p, '.doc-toca').click(); espera(p, "CA.app.modo === 'editor'")
    chk(js(p, "CA.app.doc.membrete.logo") is None and js(p, "CA.app.doc.acts[1].pred.join()") == js(p, "CA.app.doc.acts[0].id"), 'archivo malicioso: logotipo SVG rechazado y dependencias inválidas descartadas')
    f = bajar(p, lambda: (js(p, "CA.app.acc.exportar()"), hoja(p).locator('[data-e="pdf"]').click(), hoja(p).locator('[data-p="bajar"]').click())); chk(len(pypdf.PdfReader(f).pages) >= 1, 'archivo malicioso: aun así exporta un PDF válido')
    enlace = js(p, "CA.codec.enlace(CA.app.doc, CA.ui.plat.baseURL())"); c2 = contexto(b, 'celular'); v = pagina(c2, enlace)
    for vv in ('lista', 'gantt', 'calendario', 'hoy'): vis(v, f'[data-acc="vista"][data-v="{vv}"]').click()
    chk(js(v, "CA.app.modo") == 'visor' and js(v, "window.__xss") is None, 'enlace malicioso: el visor tampoco ejecuta nada'); c2.close()
    # archivos que no son de CronoActiv
    for nombre, cont in (('basura.json', '{"hola": 1}'), ('roto.json', '{no es json'), ('vacio.json', '')):
        (SAL / nombre).write_text(cont)
        if js(p, "CA.app.modo") != 'galeria': acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'")
        n = p.locator('.doc').count()
        with p.expect_file_chooser() as fc: acc(p, 'importar')
        fc.value.set_files(str(SAL / nombre)); p.wait_for_timeout(300)
        chk(js(p, "CA.app.modo") == 'galeria' and p.locator('.doc').count() == n and p.locator('.aviso.alerta').count() >= 1, f'{nombre}: se rechaza con un mensaje y no se crea nada')
    # respaldo completo y restauración sin reemplazar
    f = bajar(p, lambda: acc(p, 'respaldo')); r = json.loads(f.read_text(encoding='utf8')); n = p.locator('.doc').count()
    chk(r['tipo'] == 'cronoactiv-respaldo' and len(r['docs']) == n, f'respaldo con los {n} cronogramas')
    with p.expect_file_chooser() as fc: acc(p, 'importar')
    fc.value.set_files(str(f)); p.wait_for_timeout(600); chk(p.locator('.doc').count() == 2 * n and '(importado)' in p.locator('.docs').inner_text(), 'restaurar un respaldo nunca reemplaza: lo que ya existe entra como copia')
    # sin almacenamiento: no se cae
    c3 = b.new_context(viewport={'width': 390, 'height': 844}); c3.add_init_script(INIT + "Object.defineProperty(window, 'indexedDB', { get() { return undefined; } }); Object.defineProperty(window, 'localStorage', { get() { throw new Error('bloqueado'); } });")
    e3 = []; s = pagina(c3, errores=e3); chk(js(s, "CA.app.modo") == 'editor' and js(s, "CA.almacen.persistente") is False, 'sin almacenamiento del navegador: la app abre igual')
    acc(s, 'inicio'); espera(s, "CA.app.modo === 'galeria'"); chk('respaldo' in s.locator('.pie-app').inner_text() and not e3, f'sin almacenamiento: avisa que hay que descargar respaldo, sin errores {e3[:2]}'); c3.close()
    chk(not err, f'sin errores de consola: {err[:3]}'); ctx.close()

def g_sin_servidor(b):
    """La app tal como se entrega: sin servidor del QR vivo. No lo ofrece ni se conecta a nada externo."""
    fuera = []; err = []
    def ctx(tam):
        c = contexto(b, tam, hoy=False); c.add_init_script("window.CA_HOY='%s';" % HOY)
        c.on('request', lambda r: fuera.append(r.url) if not r.url.startswith((BASE, 'data:', 'blob:')) else None); return c
    c1 = ctx('celular'); p = pagina(c1, errores=err); preparar(p)
    chk(js(p, "CA.config.nube.url") == '' and js(p, "CA.nube.configurada()") is False and js(p, "CA.nube.activa()") is False, 'la app se entrega sin servidor: QR vivo apagado')
    acc(p, 'compartir'); espera(p, "!!document.querySelector('.qr-caja svg')"); h = hoja(p)
    chk(h.locator('[name="tab"]').count() == 2 and h.locator('[name="tab"][value="vivo"]').count() == 0, 'compartir muestra dos pestañas: QR sin internet y Enlace o archivo')
    chk('QR vivo' not in h.inner_text() and 'en vivo' not in h.inner_text().lower(), 'la hoja de compartir no menciona el QR vivo')
    chk(not desborde(p), f'compartir con dos pestañas cabe en el celular: {desborde(p)[:2]}'); p.screenshot(path=str(CAP / 'sin-servidor-compartir-celular.png'))
    f = bajar(p, lambda: h.locator('[data-q="png"]').click()); qr = leer_qr_img(f)
    chk(len(qr) == 1 and qr[0].startswith(BASE + '#q='), 'el QR sin internet se sigue generando y leyendo'); cerrar_hojas(p)
    chk(js(p, "document.getElementById('estado-nube').innerHTML") == '', 'no hay indicador de QR vivo en el encabezado')
    # un cronograma que traía datos de QR vivo de antes: no intenta publicarse ni lo anuncia
    js(p, "CA.app.cambiar(d => { d.nube = { id: 'viejo123', k: CA.util.b64(CA.util.azar(32)), te: 'x', ta: 'y', version: 3, seq: 0 }; })"); p.wait_for_timeout(600)
    chk(js(p, "document.getElementById('estado-nube').innerHTML") == '', 'un cronograma con datos viejos de QR vivo no muestra indicador')
    js(p, "CA.app.acc['compartir-vivo']()"); espera(p, "!!document.querySelector('.qr-caja svg')")
    chk(hoja(p).locator('[name="tab"]:checked').get_attribute('value') == 'copia' and 'QR vivo' not in hoja(p).inner_text(), 'pedir la pestaña del QR vivo abre la del QR sin internet'); cerrar_hojas(p)
    # cronograma enorme: las alternativas que ofrece existen
    acc(p, 'inicio'); espera(p, "CA.app.modo === 'galeria'"); preparar(p, 400)
    js(p, "CA.app.cambiar(d => d.acts.forEach((a, i) => { a.nombre = 'Actividad ' + i + ' ' + Math.random().toString(36).slice(2) + ' con un nombre largo y distinto'; }))")
    acc(p, 'compartir'); p.wait_for_timeout(700); tx = hoja(p).inner_text()
    chk('demasiado grande para un solo código' in tx and 'QR vivo' not in tx and 'Enlace o archivo' in tx, '400 actividades: ofrece el enlace o el archivo, no el QR vivo'); cerrar_hojas(p)
    # quien abre un enlace en vivo viejo recibe una explicación y llega a la galería
    en = js(p, "(() => { const e = CA.nube.enlaces(CA.nube.crearClaves(), CA.ui.plat.baseURL()); return [e.consulta, e.avance, e.impreso(2)]; })()")
    for enlace, que in zip(en, ['de consulta', 'de avances', 'de un impreso']):
        c2 = ctx('celular'); e2 = []; v = c2.new_page(); v.on('pageerror', lambda e: e2.append(str(e)))
        v.goto(enlace); v.wait_for_function('window.CA && CA.lista === true', timeout=15000); espera(v, "CA.app.modo === 'galeria'")
        chk('QR vivo está apagado' in v.locator('.avisos').inner_text() and not e2, f'un enlace en vivo antiguo ({que}) explica que el QR vivo está apagado y lleva al inicio: {e2[:1]}')
        if que == 'de consulta': v.screenshot(path=str(CAP / 'sin-servidor-enlace-viejo-celular.png'))
        c2.close()
    p.wait_for_timeout(400)
    chk(not fuera, f'ninguna petición sale a otro servidor: {sorted(set(u.split("/")[2] for u in fuera))[:4]}')
    chk(not err, f'sin errores de consola: {err[:3]}'); c1.close()

GRUPOS = [('arranque', g_arranque), ('edicion', g_edicion), ('vistas', g_vistas), ('exportar', g_exportar), ('qr', g_qr), ('vivo', g_vivo), ('sinservidor', g_sin_servidor), ('instalable', g_instalable), ('robustez', g_robustez)]

def main():
    global grupo_actual
    filtro = sys.argv[1] if len(sys.argv) > 1 else ''
    s = servir(); t0 = time.time(); resumen = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for nombre, fn in GRUPOS:
            if filtro and filtro not in nombre: continue
            grupo_actual = nombre; a, f = ok, fallas; t = time.time(); print(f'== {nombre}')
            try: fn(b)
            except Exception as e:
                chk(False, 'la prueba se interrumpió: ' + ''.join(traceback.format_exception_only(type(e), e)).strip()[:400]); traceback.print_exc(limit=3)
            resumen.append((nombre, ok - a, fallas - f, time.time() - t)); print(f'   {ok - a} correctas, {fallas - f} fallas, {time.time() - t:.1f} s')
        b.close()
    lineas = [f'CronoActiv · batería de navegador · Chrome {subprocess.run([CHROME, "--version"], capture_output=True, text=True).stdout.strip()}', f'Fecha simulada en la app: {HOY}', '']
    lineas += [f'{n:12s} {a:4d} correctas  {f:3d} fallas  {t:6.1f} s' for n, a, f, t in resumen] + ['', f'TOTAL        {ok:4d} correctas  {fallas:3d} fallas  {time.time() - t0:6.1f} s'] + ([''] + detalle if detalle else [])
    if not filtro: (pathlib.Path(__file__).parent / 'informe.txt').write_text('\n'.join(lineas) + '\n', encoding='utf8')
    print('\n'.join(lineas[-(3 + len(detalle)):])); s.shutdown()
    sys.exit(1 if fallas else 0)

if __name__ == '__main__':
    main()
