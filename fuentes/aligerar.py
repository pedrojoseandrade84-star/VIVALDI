# Aligera la herramienta para que abra rápido en celular (idempotente): Diseño y desarrollo: Pedrojose Andrade Paredes
#  1. ExcelJS queda guardado como texto y se activa recién cuando alguien exporta un Excel.
#  2. Manrope: una sola fuente variable (400 a 800) en vez de cinco copias idénticas.
#  3. Las pantallas no se dibujan todas al abrir: se espera a que se arme la vista del área (la quita espacios.html).
#  4. Fotos internas de más de 900 px se re-codifican (WebP calidad 68).
# Uso: python3 fuentes/aligerar.py
import base64, io, os, re
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STUB = ('<script>/* ExcelJS se activa al exportar un Excel: así la herramienta abre más rápido */\n'
        '(function(){var hecho=false;Object.defineProperty(window,"ExcelJS",{configurable:true,get:function(){if(hecho)return undefined;hecho=true;delete window.ExcelJS;'
        'var t=document.getElementById("vvExcelJS");if(t){var s=document.createElement("script");s.textContent=t.textContent;document.head.appendChild(s);}return window.ExcelJS;},'
        'set:function(v){delete window.ExcelJS;window.ExcelJS=v;}});})();\n</script>')

def foto(m):
    mime, b64 = m.group(1), m.group(2)
    if mime == 'image/svg+xml' or len(b64) < 60000: return m.group(0)
    try:
        im = Image.open(io.BytesIO(base64.b64decode(b64)))
        if im.width <= 900 and mime == 'image/webp': return m.group(0)
        im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB'); im.thumbnail((900, 2000)); o = io.BytesIO(); im.save(o, 'WEBP', quality=68, method=6)
        n = base64.b64encode(o.getvalue()).decode()
        return f'data:image/webp;base64,{n}' if len(n) < len(b64) else m.group(0)
    except Exception: return m.group(0)

for f in ['planicie-herramienta-final.html', 'planicie-herramienta-whatsapp.html']:
    p = os.path.join(ROOT, 'entregables', 'software', f); s = open(p, encoding='utf-8').read(); n0 = len(s)
    if 'id="vvExcelJS"' not in s:
        i = s.index('<script>/* ExcelJS'); j = s.index('</script>', i)
        s = s[:i] + '<script type="text/plain" id="vvExcelJS">' + s[i + len('<script>'):j] + '</script>\n' + STUB + s[j + len('</script>'):]
    if 'id="vvPre"' not in s:
        i = s.index('<body'); j = s.index('>', i) + 1
        s = s[:j] + '<style id="vvPre">main > *{display:none!important}</style><script>addEventListener("load",function(){setTimeout(function(){var p=document.getElementById("vvPre");if(p)p.remove()},400)})</script>' + s[j:]
    caras = list(re.finditer(r"@font-face\s*\{\s*font-family: 'Manrope';[^}]*\}", s))
    if len(caras) > 1:
        uno = re.sub(r'font-weight: \d+;', 'font-weight: 400 800;', caras[0].group(0))
        for c in reversed(caras[1:]): s = s[:c.start()] + s[c.end():]
        s = s.replace(caras[0].group(0), uno, 1)
    # Mis clientes: el buscador y los filtros por etapa van arriba; en celular la lista sale antes que el formulario
    top = '''      <div class="crm-top">
        <div class="seg" id="crmFilter" role="group" aria-label="Filtrar por etapa"></div>
        <input class="crm-search" id="crmSearch" type="search" placeholder="Buscar por nombre o celular" aria-label="Buscar cliente">
      </div>
'''
    if top in s and 'id="crmTop"' not in s:
        s = s.replace(top, '', 1)
        s = s.replace('  <div class="crm-stats" id="crmStats"></div>\n', '  <div class="crm-top" id="crmTop">\n    <input class="crm-search" id="crmSearch" type="search" placeholder="Buscar cliente por nombre, celular o proyecto" aria-label="Buscar cliente">\n    <div class="seg" id="crmFilter" role="group" aria-label="Filtrar por etapa"></div>\n  </div>\n'
          '  <style>#crmTop{position:sticky;top:0;z-index:20;display:flex;flex-direction:column;gap:10px;padding:12px;margin:0 0 14px;background:var(--surface);border:1px solid var(--line);border-radius:14px}#crmTop .crm-search{width:100%;box-sizing:border-box;font-size:16px;min-height:46px}'
          '@media (max-width:1199.98px){#crmTop{top:56px}}@media (max-width:900px){#clientes .g2.crm > form{order:2}}</style>\n  <div class="crm-stats" id="crmStats"></div>\n', 1)
    s = s.replace('if (q) list = list.filter(c => (c.name + " " + c.phone).toLowerCase().includes(q));', 'if (q) list = list.filter(c => (c.name + " " + c.phone + " " + (c.proj || "") + " " + (c.adv || "")).toLowerCase().includes(q));')
    s = s.replace('w.textContent = `⚠ El lote', 'w.textContent = `Atención: el lote')   # sin emojis en los avisos
    s = re.sub(r'data:(image/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)', foto, s)
    open(p, 'w', encoding='utf-8').write(s); print(f, round(n0 / 1048576, 2), '->', round(len(s) / 1048576, 2), 'MB')
