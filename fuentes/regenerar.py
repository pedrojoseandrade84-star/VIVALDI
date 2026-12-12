# Regenera todo lo que se deriva de las fuentes, en el orden correcto. Diseño y desarrollo: Pedrojose Andrade Paredes
# Uso: python3 fuentes/regenerar.py
#  1. Páginas por proyecto y página para extranjeros (landings/build.py, toma datos de landings/proyectos.json)
#  2. Portal Mi Vivaldi (portal/build_portal.py)
#  3. Correcciones de contenido y capa de diseño de la web (mejoras_web.py)
#  4. Módulos de la herramienta que se actualizan en su mismo lugar: sincronización (sync.html), tablero de dirección (direccion.html) y proyectos (gestion.html)
import json, os, subprocess, sys
D = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(D)
run = lambda *a: subprocess.run([sys.executable, *a], check=True)
run(D + '/landings/build.py'); run(D + '/portal/build_portal.py'); run(D + '/mejoras_web.py'); run(D + '/parche_proyectos.py'); run(D + '/asistente/build.py')

data = json.load(open(D + '/landings/proyectos.json', encoding='utf-8')); data.pop('_nota', None)
MODS = {'growth-sync': open(D + '/sync.html', encoding='utf-8').read().strip(),
        'direccion': open(D + '/direccion.html', encoding='utf-8').read().strip(),
        'conectar': open(D + '/conectar.html', encoding='utf-8').read().strip(),
        'marketing': open(D + '/marketing.html', encoding='utf-8').read().strip(),
        'crm-hist': open(D + '/crm.html', encoding='utf-8').read().strip(),
        'firma': open(D + '/firma.html', encoding='utf-8').read().strip(),
        'pipeline': open(D + '/pipeline.html', encoding='utf-8').read().strip(),
        'growth-demo': open(D + '/demo.html', encoding='utf-8').read().strip(),
        'crmplus': open(D + '/crmplus.html', encoding='utf-8').read().strip(),
        'ventas': open(D + '/ventas.html', encoding='utf-8').read().strip(),
        'buscador': open(D + '/buscador.html', encoding='utf-8').read().strip(),
        'plano': open(D + '/plano.html', encoding='utf-8').read().strip(),
        'comun': open(D + '/comun.html', encoding='utf-8').read().strip(),
        'cobro': open(D + '/cobro.html', encoding='utf-8').read().strip(),
        'tareas': open(D + '/tareas.html', encoding='utf-8').read().strip(),
        'palabras': open(D + '/palabras.html', encoding='utf-8').read().strip(),
        'integraciones': open(D + '/integraciones.html', encoding='utf-8').read().strip(),
        'asistentecrm': open(D + '/asistentecrm.html', encoding='utf-8').read().strip(),
        'espacios': open(D + '/espacios.html', encoding='utf-8').read().strip(),
        'interfaz': open(D + '/interfaz.html', encoding='utf-8').read().strip(),
        'gestion': open(D + '/gestion.html', encoding='utf-8').read().strip().replace('/*PROYECTOS*/null', json.dumps(data, ensure_ascii=False).replace('</', '<\\/'))}
for f in ['planicie-herramienta-final.html', 'planicie-herramienta-whatsapp.html']:
    p = ROOT + '/entregables/software/' + f; s = open(p, encoding='utf-8').read()
    if '<!--plano-start-->' not in s: s = s.replace('<!--buscador-end-->', '<!--buscador-end-->\n<!--plano-start--><!--plano-end-->', 1)
    # módulos nuevos, en orden, después del plano (cada uno se agrega una sola vez)
    prev = 'plano'
    for m in ['comun', 'cobro', 'tareas', 'palabras', 'integraciones', 'asistentecrm']:
        if f'<!--{m}-start-->' not in s: s = s.replace(f'<!--{prev}-end-->', f'<!--{prev}-end-->\n<!--{m}-start--><!--{m}-end-->', 1)
        prev = m
    for k, G in MODS.items():
        a, b = f'<!--{k}-start-->', f'<!--{k}-end-->'
        assert s.count(a) == 1 and G.startswith(a) and G.endswith(b), (f, k)
        i = s.index(a); j = s.index(b) + len(b); s = s[:i] + G + s[j:]
    open(p, 'w', encoding='utf-8').write(s); print('ok', f)
