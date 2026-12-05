# CRM de presentación en UN solo archivo: el CRM más la web, el portal, las páginas de cada proyecto, el explorador 3D,
# la casa modelo 3D y el simulador, comprimidos dentro. Así todo abre aunque el archivo se copie solo (correo, USB, descarga).
# - Cada página va comprimida (gzip) y sus imágenes se guardan una sola vez (las fotos 4K se bajan a 1920 px para la demo).
# - Al abrir una página desde el CRM se arma en el navegador y se muestra en un visor dentro del CRM o en otra pestaña.
# Uso: python3 fuentes/paquete/paquete.py [salida.html]   ·   Diseño y desarrollo: Pedrojose Andrade Paredes
import base64, gzip, hashlib, io, json, os, re, subprocess, sys, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
E = os.path.join(ROOT, 'entregables')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(E, 'software', 'CRM-Vivaldi-presentacion.html')
ANCHO, CALIDAD = 1280, 64   # suficiente para pantalla de laptop y celular; la web publicada conserva los originales

PAGINAS = ['web/Vivaldi-web-final.html', 'web/portal.html', 'simulador/Simulador-3D-Lotes-Vivaldi.html']
PAGINAS += ['landings/' + f for f in sorted(os.listdir(os.path.join(E, 'landings'))) if f.endswith('.html')]
PAGINAS += ['experiencia/' + f for f in sorted(os.listdir(os.path.join(E, 'experiencia'))) if f.startswith('explorar-') and f.endswith('.html')]

ASSETS, IDX = [], {}   # [mime, base64, comprimido]
DATA = re.compile(r'data:(image/(?:webp|jpeg|png)|font/woff2|application/font-woff2|image/svg\+xml);base64,([A-Za-z0-9+/=]{3000,})')


def reducir(mime, raw):
    """Fotos más anchas que 1280 px (o muy pesadas) se re-codifican para la demo (la web publicada conserva el original)."""
    if mime not in ('image/webp', 'image/jpeg'): return mime, raw
    try:
        im = Image.open(io.BytesIO(raw))
        if im.width <= ANCHO and len(raw) < 250000: return mime, raw
        im = im.convert('RGB'); im.thumbnail((ANCHO, ANCHO * 4)); b = io.BytesIO()
        im.save(b, 'WEBP', quality=CALIDAD, method=6)
        return ('image/webp', b.getvalue()) if len(b.getvalue()) < len(raw) else (mime, raw)
    except Exception:
        return mime, raw


def asset(mime, b64, reduce=True, gz=False):
    h = hashlib.sha1(b64.encode()).hexdigest()
    if h not in IDX:
        raw = base64.b64decode(b64)
        if reduce: mime, raw = reducir(mime, raw)
        z = gz and len(gzip.compress(raw, 9)) < len(raw) * .9   # modelos 3D y cielos: van comprimidos y se descomprimen al abrir
        IDX[h] = len(ASSETS); ASSETS.append([mime, base64.b64encode(gzip.compress(raw, 9) if z else raw).decode(), z])
    return IDX[h]


def preparar(s):
    s = DATA.sub(lambda m: f'§§A{asset(m.group(1), m.group(2))}§§', s)
    # la página cree que está abierta como archivo local (usa sus rutas relativas) y lee los parámetros que le pasa el CRM
    s = s.replace('location.protocol', '(window.__pkProt||location.protocol)').replace('location.search', '(window.__pkQ||location.search)')
    return s


paginas = {}
for p in PAGINAS: paginas[p] = preparar(open(os.path.join(E, p), encoding='utf-8').read())

# casa modelo 3D: los recursos (cielos, texturas, muebles) van como archivos del paquete; las texturas se bajan a 1024 px
tmp = tempfile.mkdtemp()
subprocess.run([sys.executable, os.path.join(ROOT, 'fuentes', 'showroom', 'build.py'), '--hosting', tmp], check=True, stdout=subprocess.DEVNULL)
sr = open(os.path.join(tmp, 'showroom.html'), encoding='utf-8').read()
def recurso(m):
    f = os.path.join(tmp, m.group(1)); raw = open(f, 'rb').read()
    if f.endswith('.jpg'):
        im = Image.open(io.BytesIO(raw))
        lado = 512 if re.search(r'normal|rugosidad|rough|ao', os.path.basename(f)) else 1024   # mapas de relieve: 512 px bastan
        if im.width > lado: im.thumbnail((lado, lado))
        b = io.BytesIO(); im.convert('RGB').save(b, 'JPEG', quality=74, optimize=True, progressive=True)
        if len(b.getvalue()) < len(raw): raw = b.getvalue()
    return f'"§§R{asset("application/octet-stream", base64.b64encode(raw).decode(), reduce=False, gz=not f.endswith(".jpg"))}§§"'
sr = re.sub(r'"(recursos/[^"]+)"', recurso, sr)
paginas['experiencia/showroom.html'] = preparar(sr)

crm = open(os.path.join(E, 'software', 'planicie-herramienta-final.html'), encoding='utf-8').read()
bloques = []
for p, s in paginas.items():
    bloques.append(f'<script type="text/plain" data-pk="{p}">{base64.b64encode(gzip.compress(s.encode(), 9)).decode()}</script>')
for i, (m, b, z) in enumerate(ASSETS):
    bloques.append(f'<script type="text/plain" data-as="{i}" data-m="{m}"{" data-z" if z else ""}>{b}</script>')

RUNTIME = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'visor.js'), encoding='utf-8').read()
crm = crm.replace('</body>', '\n'.join(bloques) + f'\n<script id="pk-visor">{RUNTIME}</script>\n</body>', 1)
open(OUT, 'w', encoding='utf-8').write(crm)
print(json.dumps({'archivo': os.path.relpath(OUT, ROOT), 'MB': round(os.path.getsize(OUT) / 1048576, 1), 'paginas': len(paginas), 'imagenes_y_recursos': len(ASSETS)}, ensure_ascii=False))
