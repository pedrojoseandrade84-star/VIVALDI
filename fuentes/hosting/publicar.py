# Arma la carpeta «publicar/» lista para Cloudflare Pages (plan gratuito): web, landings, experiencias 3D, portal y CRM.
# - Las imágenes y fuentes que van dentro de las páginas (base64) salen como archivos con huella en el nombre:
#   las páginas pesan mucho menos, el navegador las guarda un año y ningún archivo pasa de 25 MiB (límite de Cloudflare).
# - El showroom 3D se arma con sus texturas, cielos y muebles como archivos aparte.
# - Agrega _headers (seguridad y caché) y _redirects (rutas cortas y compatibilidad con los enlaces locales).
# - Nunca copia documentos internos: solo la lista de abajo.
# Uso: python3 fuentes/hosting/publicar.py [carpeta]   (por defecto ./publicar)   ·   Diseño y desarrollo: Pedrojose Andrade Paredes
import base64, hashlib, json, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
E = os.path.join(ROOT, 'entregables')
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'publicar')
LIMITE = 25 * 1024 * 1024
SUPABASE = os.environ.get('VV_SUPABASE_HOST', 'TU-PROYECTO.supabase.co')

ids = [p['id'] for p in json.load(open(os.path.join(ROOT, 'fuentes', 'landings', 'proyectos.json'), encoding='utf-8'))['proyectos']]
COPIAR = {'index.html': 'web/Vivaldi-web-final.html', 'portal.html': 'web/portal.html', 'crm/index.html': 'software/planicie-herramienta-final.html',
          'simulador/Simulador-3D-Lotes-Vivaldi.html': 'simulador/Simulador-3D-Lotes-Vivaldi.html'}
for f in sorted(os.listdir(os.path.join(E, 'landings'))):
    if f.endswith('.html'): COPIAR['proyectos/' + f] = 'landings/' + f
for f in sorted(os.listdir(os.path.join(E, 'experiencia'))):
    if f.startswith('explorar-') and f.endswith('.html'): COPIAR['proyectos/' + f] = 'experiencia/' + f
PROHIBIDO = re.compile(r'investigacion|diagnostico|contrato|cotizacion|auditoria|\.md$|\.sql$|\.py$', re.I)

if os.path.isdir(OUT): shutil.rmtree(OUT)
os.makedirs(os.path.join(OUT, 'recursos'))
antes = despues = 0
EXT = {'image/webp': '.webp', 'image/jpeg': '.jpg', 'image/png': '.png', 'image/avif': '.avif', 'image/svg+xml': '.svg', 'font/woff2': '.woff2', 'application/font-woff2': '.woff2'}
DATA = re.compile(r'data:(image/(?:webp|jpeg|png|avif)|font/woff2|application/font-woff2);base64,([A-Za-z0-9+/=]{6000,})')
extraidos = {}


def sacar(m):
    b = base64.b64decode(m.group(2)); h = hashlib.sha256(b).hexdigest()[:12]; n = h + EXT[m.group(1)]
    if n not in extraidos: open(os.path.join(OUT, 'recursos', n), 'wb').write(b); extraidos[n] = len(b)
    return '/recursos/' + n


for dst, src in COPIAR.items():
    assert not PROHIBIDO.search(src), src
    s = open(os.path.join(E, src), encoding='utf-8').read(); antes += len(s.encode())
    s = DATA.sub(sacar, s)
    p = os.path.join(OUT, dst); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf-8').write(s)

# showroom 3D con sus recursos aparte (proyectos/showroom.html + proyectos/recursos/)
antes += os.path.getsize(os.path.join(E, 'experiencia', 'showroom.html'))
subprocess.run([sys.executable, os.path.join(ROOT, 'fuentes', 'showroom', 'build.py'), '--hosting', os.path.join(OUT, 'proyectos')], check=True, stdout=subprocess.DEVNULL)
s = open(os.path.join(OUT, 'proyectos', 'showroom.html'), encoding='utf-8').read(); s = DATA.sub(sacar, s)
open(os.path.join(OUT, 'proyectos', 'showroom.html'), 'w', encoding='utf-8').write(s)

# seguridad y caché
cab = open(os.path.join(E, 'servidor', '_headers'), encoding='utf-8').read().replace('TU-PROYECTO.supabase.co', SUPABASE)
cab = cab.replace('/portal*\n', '/portal.html\n') + '/proyectos/recursos/*\n  Cache-Control: public, max-age=31536000, immutable\n'
open(os.path.join(OUT, '_headers'), 'w', encoding='utf-8').write(cab)
open(os.path.join(OUT, '_redirects'), 'w', encoding='utf-8').write('''# rutas cortas
/crm                 /crm/                                       301
/simulador           /simulador/Simulador-3D-Lotes-Vivaldi.html  302
# los mismos enlaces que usan las páginas cuando se abren sin internet
/web/portal.html     /portal.html                                301
/landings/*          /proyectos/:splat                           301
/experiencia/*       /proyectos/:splat                           301
''')
open(os.path.join(OUT, 'robots.txt'), 'w').write('User-agent: *\nDisallow: /crm/\nDisallow: /portal.html\n')

# informe
archivos = [os.path.join(d, f) for d, _, fs in os.walk(OUT) for f in fs]
despues = sum(os.path.getsize(f) for f in archivos if f.endswith('.html'))
mayor = max(archivos, key=os.path.getsize)
total = sum(os.path.getsize(f) for f in archivos)
assert os.path.getsize(mayor) < LIMITE, 'archivo demasiado grande para Cloudflare: ' + mayor
assert len(archivos) < 20000
paginas = {os.path.relpath(f, OUT): round(os.path.getsize(f) / 1048576, 2) for f in archivos if f.endswith('.html')}
print(json.dumps({'paginas_antes_MB': round(antes / 1048576, 1), 'paginas_despues_MB': round(despues / 1048576, 1), 'total_MB': round(total / 1048576, 1),
                  'archivos': len(archivos), 'mayor': [os.path.relpath(mayor, OUT), round(os.path.getsize(mayor) / 1048576, 2)], 'paginas_MB': paginas}, ensure_ascii=False, indent=1))
