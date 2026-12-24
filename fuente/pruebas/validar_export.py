#!/usr/bin/env python3
"""Abre con herramientas independientes los archivos que genera CronoActiv (carpeta salida/)."""
import json, subprocess, sys, os, re, datetime, pathlib
import openpyxl, docx, pypdf, cv2
S = pathlib.Path(__file__).parent / 'salida'
ok = fallas = 0
def chk(cond, que):
    global ok, fallas
    if cond: ok += 1
    else: fallas += 1; print('  FALLA:', que)

j = json.load(open(S / 'evento.json', encoding='utf8')); d = j['doc']; plan = j['plan']
# ---------- XLSX ----------
wb = openpyxl.load_workbook(S / 'evento.xlsx')
chk(wb.sheetnames == ['Cronograma', 'Gantt'], 'hojas del libro')
ws = wb['Cronograma']
chk(ws['A1'].value == d['titulo'], 'título en A1')
chk([c.value for c in ws[5]][:6] == ['N.º', 'Actividad', 'Responsable', 'Fase', 'Inicio', 'Fin'], 'encabezados')
chk(ws.freeze_panes == 'A6', 'paneles inmovilizados')
for i, a in enumerate(d['acts']):
    f = 6 + i
    chk(ws.cell(f, 2).value == a['nombre'], f'nombre fila {f}')
    ini, fin = ws.cell(f, 5).value, ws.cell(f, 6).value
    chk(isinstance(ini, datetime.datetime) and ini.strftime('%Y-%m-%d') == plan[a['id']][0], f'inicio como fecha real fila {f}: {ini}')
    chk(isinstance(fin, datetime.datetime) and fin.strftime('%Y-%m-%d') == plan[a['id']][1], f'fin fila {f}')
    chk(abs((ws.cell(f, 8).value or 0) - a['avance'] / 100) < 1e-9, f'avance fila {f}')
g = wb['Gantt']
chk(g.freeze_panes == 'D4', 'Gantt inmovilizado')
# cada actividad tiene exactamente sus días hábiles coloreados
for i, a in enumerate(d['acts']):
    fila = 4 + i
    rell = sum(1 for c in g[fila][3:] if c.fill.fgColor.rgb not in ('00000000', 'FFEFE8D8', None) and c.fill.patternType == 'solid')
    chk(rell == max(1, a['dur']), f'Gantt fila {fila}: {rell} celdas para {a["dur"]} días')
wb2 = openpyxl.load_workbook(S / 'grande.xlsx'); chk(wb2['Cronograma'].max_row == 125, 'grande.xlsx filas')

# ---------- DOCX ----------
for nombre in ('evento.docx', 'evento-oficio.docx', 'grande.docx'):
    dc = docx.Document(S / nombre)
    t = dc.tables[0]
    if nombre.startswith('evento'):
        chk(dc.paragraphs[0].text == d['titulo'], nombre + ' título')
        nf = len(d['acts']) + 1 + 4  # encabezado + 4 fases
        chk(len(t.rows) == nf, f'{nombre} filas {len(t.rows)} vs {nf}')
        chk('H. Ayuntamiento Municipal' in '\n'.join(c.text for tb in dc.sections[0].header.tables for r in tb.rows for c in r.cells), nombre + ' membrete en encabezado')
        chk(len(dc.tables) == 2 and 'Ana Torres' in dc.tables[1].rows[0].cells[0].text, nombre + ' firmas')
        sec = dc.sections[0]
        mm = (round(sec.page_width.mm, 1), round(sec.page_height.mm, 1))
        chk(mm == ((279.4, 215.9) if nombre == 'evento.docx' else (215.9, 340.0)), f'{nombre} tamaño de página {mm}')
r = subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', str(S / 'lo'), str(S / 'evento.docx'), str(S / 'evento-oficio.docx'), str(S / 'evento.xlsx'), str(S / 'grande.docx')], capture_output=True, text=True, timeout=240)
for n in ('evento.pdf', 'evento-oficio.pdf', 'grande.pdf'):
    chk((S / 'lo' / n).exists() and (S / 'lo' / n).stat().st_size > 5000, 'LibreOffice abre y convierte ' + n)

# ---------- ICS ----------
ics = open(S / 'evento.ics', encoding='utf8', newline='').read()
chk(ics.count('\r\n') == ics.count('\n'), 'saltos CRLF')
plano = ics.replace('\r\n ', '')
ev = re.findall(r'BEGIN:VEVENT(.*?)END:VEVENT', plano, re.S)
chk(len(ev) == len(d['acts']), 'un evento por actividad')
for a, e in zip(d['acts'], ev):
    ini = re.search(r'DTSTART;VALUE=DATE:(\d+)', e).group(1); fin = re.search(r'DTEND;VALUE=DATE:(\d+)', e).group(1)
    chk(ini == plan[a['id']][0].replace('-', ''), 'ics inicio ' + a['nombre'][:20])
    esperado = (datetime.date.fromisoformat(plan[a['id']][1]) + datetime.timedelta(days=1)).strftime('%Y%m%d')
    chk(fin == esperado, 'ics fin exclusivo ' + a['nombre'][:20])
try:
    import icalendar
    cal = icalendar.Calendar.from_ical(ics); chk(len([c for c in cal.walk('VEVENT')]) == len(d['acts']), 'icalendar lo interpreta')
except ImportError:
    pass

# ---------- PDF ----------
MM = 72 / 25.4
for nombre, tam in (('evento-carta-h.pdf', (279.4, 215.9)), ('evento-carta-v.pdf', (215.9, 279.4)), ('evento-oficio-h.pdf', (340.0, 215.9)), ('evento-cartel.pdf', (215.9, 279.4)), ('grande.pdf', (279.4, 215.9))):
    rd = pypdf.PdfReader(S / nombre)
    b = rd.pages[0].mediabox
    chk(abs(float(b.width) / MM - tam[0]) < 0.2 and abs(float(b.height) / MM - tam[1]) < 0.2, f'{nombre} tamaño {float(b.width)/MM:.1f}x{float(b.height)/MM:.1f} mm')
    texto = subprocess.run(['pdftotext', '-layout', str(S / nombre), '-'], capture_output=True, text=True).stdout
    chk(f'de {len(rd.pages)}' in texto, nombre + ' pie con total de páginas')
    if nombre.startswith('evento-') and 'cartel' not in nombre:
        chk('H. Ayuntamiento Municipal' in texto and 'Huella' in texto and 'Versión 3' in texto, nombre + ' membrete, huella y versión')
        plano_pdf = re.sub(r'\s+', ' ', texto)
        for a in d['acts']:
            inicio = re.sub(r'\s+', ' ', a['nombre'])[:22].encode('latin-1', 'ignore').decode('latin-1')
            chk(inicio in plano_pdf, f'{nombre}: aparece "{inicio}"')
        chk('Ana Torres' in texto and 'Autorizó' in texto, nombre + ' firmas')
        chk('Diagrama de Gantt' in texto, nombre + ' Gantt')
# QR: cada PDF se convierte a imagen a 200 ppp (como un escaneo) y se lee con un decodificador real
import zxingcpp
def leer_qr(pdf, pagina):
    base = S / ('qr-' + pdf.replace('.pdf', ''))
    subprocess.run(['pdftoppm', '-r', '200', '-png', '-f', str(pagina), '-l', str(pagina), str(S / pdf), str(base)], check=True)
    img = cv2.imread(str(sorted(S.glob(base.name + '*.png'))[-1]))
    return [x.text for x in zxingcpp.read_barcodes(img)]
chk(j['qr'] in leer_qr('evento-cartel.pdf', 1), 'QR del cartel leído y coincide con el enlace esperado')
for nombre in ('evento-carta-h.pdf', 'evento-carta-v.pdf', 'evento-oficio-h.pdf'):
    n = len(pypdf.PdfReader(S / nombre).pages)
    chk(any(j['qr'] in leer_qr(nombre, pg) for pg in (1, n)), f'QR de {nombre} leído y coincide')
chk(j['qr_vivo'] in leer_qr('evento-vivo.pdf', 1), 'QR corto (enlace vivo) junto al título, leído y coincide')
print(f'validar_export: {ok} correctas, {fallas} fallas')
sys.exit(1 if fallas else 0)
