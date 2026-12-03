# Arma la página «Hosting gratuito, costos de Claude y seguridad» (hosting_seguridad.html).
# Los números salen de costos_claude.py (correrlo antes). Diseño y desarrollo: Pedrojose Andrade Paredes
import json, os, re
D = os.path.dirname(os.path.abspath(__file__))
r = json.load(open(os.path.join(D, 'costos_claude.json'), encoding='utf-8'))
css = re.search(r'<style>(.*?)</style>', open(os.path.join(D, 'plan_ia.html'), encoding='utf-8').read(), re.S).group(1)
usd = lambda x: f'US$ {x:,.0f}' if x >= 10 else f'US$ {x:,.2f}'
sol = lambda x: f'S/ {x * r["tc"]:,.0f}' if x * r['tc'] >= 10 else f'S/ {x * r["tc"]:,.2f}'
M = list(r['escenarios'])
filas = ''
for esc in ['Bajo', 'Medio', 'Alto']:
    e0 = r['escenarios'][M[0]][esc]
    filas += f'<tr><td>{esc}<br><i>{e0["conversaciones"]:,} chats al mes</i></td>' + ''.join(
        f'<td><b>{usd(r["escenarios"][m][esc]["mes"])}</b><br><i>{sol(r["escenarios"][m][esc]["mes"])}</i></td>' for m in M) + f'<td><i>{usd(e0["sin_cache"])}</i></td></tr>'
T = r['tarifas']; S = r['supuestos']; techo = r['techo']
tar = ''.join(f'<tr><td>{m.split(" (")[0]}</td><td>US$ {t["ent"]:.2f}</td><td>US$ {t["sal"]:.2f}</td><td>US$ {t["lee"]:.2f}</td><td>US$ {t["ent"] * 1.25:.3f}</td></tr>' for m, t in T.items())

html = f'''<!doctype html><html lang="es-PE"><head><meta charset="utf-8"><title>Hosting gratuito, costos y seguridad · Vivaldi</title>
<style>{css}
.ok{{color:#1E7B4F;font-weight:800}}.pend{{color:#8A5A00;font-weight:800}}
pre{{background:#0F2433;color:#E6EEF4;border-radius:2mm;padding:2.5mm 3mm;font-size:7.4pt;line-height:1.35;white-space:pre-wrap;margin:1.5mm 0 2.5mm;break-inside:avoid}}
.k{{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm;margin:2mm 0 3mm}}.k div{{background:#F3F7FA;border-radius:2mm;padding:2.5mm 3mm}}.k b{{display:block;font-size:14pt;color:#0A3856;font-family:Georgia,serif;font-weight:400}}.k span{{font-size:7.8pt;color:#4E6478}}
</style></head><body>
<div class="top"><div><h1>Hosting gratuito, costos y seguridad</h1><p class="sub">Cómo correr el sistema de Vivaldi sin pagar servidores, cuánto cuesta el asesor virtual con Claude y cómo se protege</p></div><div class="n">Pedrojose Andrade Paredes<br>Diciembre 2026</div></div>

<div class="k"><div><b>US$ 0</b><span>al mes en servidores: Cloudflare, Supabase Free, n8n y GitHub</span></div><div><b>{usd(r["escenarios"][M[0]]["Medio"]["mes"])}</b><span>al mes el asesor virtual con 1,000 chats (Claude Opus 5.5)</span></div><div><b>112 → 7.7 MB</b><span>peso de las páginas al publicarlas (imágenes y 3D como archivos aparte)</span></div><div><b>0</b><span>hallazgos en la auditoría de la base de datos</span></div></div>

<h2>1. Dónde vive cada parte (todo en planes gratuitos)</h2>
<table><thead><tr><th>Parte del sistema</th><th>Servicio gratuito</th><th>Qué incluye el plan gratis</th></tr></thead><tbody>
<tr><td>Web, landings, portal, 3D y CRM</td><td>Cloudflare Pages</td><td>Ancho de banda sin límite, HTTPS, CDN con nodo en Lima, 500 publicaciones al mes, archivos de hasta 25 MiB (el mayor nuestro: 3.1 MB).</td></tr>
<tr><td>Entrada al CRM y a n8n</td><td>Cloudflare Access (Zero Trust)</td><td>Hasta 50 usuarios: piden el correo del equipo y un código de un solo uso antes de mostrar el CRM.</td></tr>
<tr><td>Base de datos, usuarios y funciones</td><td>Supabase Free</td><td>500 MB de base (alcanza para decenas de miles de clientes con su historial), 1 GB de archivos, 50,000 usuarios activos, 500,000 llamadas a funciones al mes.</td></tr>
<tr><td>Automatizaciones</td><td>n8n Community (autoalojado)</td><td>Gratis y sin límite de flujos. Corre en una PC de la oficina, una Raspberry Pi o una máquina Always Free de Oracle, conectada por Cloudflare Tunnel (sin abrir puertos).</td></tr>
<tr><td>Respaldos y archivos pesados</td><td>Cloudflare R2</td><td>10 GB gratis, sin costo de descarga.</td></tr>
<tr><td>Publicación y respaldo automáticos</td><td>GitHub Actions</td><td>2,000 minutos al mes en repositorio privado; el sistema usa cerca de 150.</td></tr>
</tbody></table>
<div class="box gold"><b>Lo que no es gratis, y hay que decirlo:</b> la API de Claude se paga por uso (sección 2); los avisos de WhatsApp que inicia la empresa (plantillas) los cobra Meta por mensaje, mientras que responder a un cliente que escribió es gratis dentro de las 24 horas; el dominio ya lo tiene Vivaldi. <b>Límites del plan Free de Supabase:</b> pausa el proyecto tras 7 días sin uso (lo evita el «despertador» diario) y no hace respaldos (los hace GitHub Actions cada noche). Conviene pasar a Supabase Pro (US$ 25 al mes) cuando la base supere 400 MB o se quiera recuperar datos a un minuto exacto. Los límites gratuitos cambian: revisarlos en la web de cada servicio antes de lanzar.</div>

<h2>2. Cuánto cuesta el asesor virtual con la API de Claude</h2>
<p>Claude cobra por <b>tokens</b> (trozos de texto: una palabra en español son 1 a 2 tokens), con un precio por lo que lee y otro por lo que escribe. Lo que ya leyó hace menos de 5 minutos se guarda en caché y cuesta entre 10 y 20 veces menos. Tarifas oficiales de Anthropic, en dólares por millón de tokens:</p>
<table><thead><tr><th>Modelo</th><th>Lee</th><th>Escribe</th><th>Lee de caché</th><th>Guarda en caché</th></tr></thead><tbody>{tar}</tbody></table>
<h3>Costo al mes según cuántos chats lleguen</h3>
<table><thead><tr><th>Escenario</th>{''.join(f'<th>{m.split(" (")[0]}</th>' for m in M)}<th>Opus sin caché</th></tr></thead><tbody>{filas}</tbody></table>
<p><b>Supuestos</b> (medidos sobre el código del asistente): instrucciones, 6 proyectos y 4 herramientas ≈ {S["prefijo"]:,} tokens; {S["turnos"]} mensajes del cliente por chat; respuestas de 2 a 4 frases; 4 de cada 10 mensajes consultan lotes o calculan cuotas; razonamiento en nivel «bajo». Tipo de cambio S/ {r["tc"]} por dólar. Son estimaciones: el primer mes se mide el gasto real en la consola de Anthropic y se ajusta.</p>
<div class="two"><div class="box"><b>Recomendación:</b> mantener <b>Claude Opus 5.5</b> en el asesor virtual: es la cara de Vivaldi ante el cliente y conviene la mejor calidad. Con el volumen actual el gasto esperado es de {usd(r["escenarios"][M[0]]["Bajo"]["mes"])} a {usd(r["escenarios"][M[0]]["Medio"]["mes"])} al mes. Sonnet 5.5 cuesta la mitad; Haiku 5.5 casi nada, pero con respuestas más simples.</div>
<div class="box"><b>El gasto tiene techo:</b> cada cliente tiene máximo 40 mensajes al día y cada canal (web y WhatsApp) máximo 600 al día; al llegar, los chats pasan a los asesores sin llamar a Claude. Así, el peor mes posible con Opus 5.5 es de {usd(techo[M[0]])}, aunque alguien intente abusar. Además: límite de gasto mensual y alertas en la consola de Anthropic.</div></div>
<p><b>Ahorro ya aplicado:</b> el asistente guarda en caché las instrucciones (iguales para todos los chats) y el historial de cada conversación, lo que baja el costo entre 60 % y 63 % frente a no usar caché.</p>

<h2>3. Bloques de seguridad</h2>
<p>La seguridad va en capas: si una falla, la siguiente sigue protegiendo. Leyenda: <span class="ok">Hecho</span> ya está en el sistema y probado · <span class="pend">Configurar</span> archivo listo, falta activarlo en la cuenta de Vivaldi.</p>
<table><thead><tr><th>Capa</th><th>Qué se hace</th><th>Estado</th></tr></thead><tbody>
<tr><td>1. Entrada (Cloudflare)</td><td>HTTPS obligatorio con HSTS; política de contenido (CSP) que impide cargar código de sitios no autorizados; sin incrustar el sitio en páginas ajenas; reglas WAF gestionadas y modo anti-bots; DNSSEC en el dominio.</td><td><span class="ok">Hecho</span> cabeceras probadas en 7 páginas<br><span class="pend">Configurar</span> WAF y DNSSEC</td></tr>
<tr><td>2. Quién entra</td><td>El CRM y n8n detrás de Cloudflare Access (correo del equipo + código de un solo uso = segundo factor). Dentro, usuario y contraseña de Supabase con su rol: asesor, marketing o jefatura. Al salir alguien de la empresa, se le da de baja en ambos el mismo día.</td><td><span class="ok">Hecho</span> roles<br><span class="pend">Configurar</span> Access</td></tr>
<tr><td>3. Datos</td><td>Seguridad por filas en todas las tablas: el asesor ve solo sus clientes, marketing solo cifras sin datos personales y la jefatura todo. Funciones internas cerradas al público. Formularios con topes anti-spam (300 por hora; reclamos 50 por hora). Consentimiento según la Ley 29733.</td><td><span class="ok">Hecho</span> auditoría: 0 hallazgos</td></tr>
<tr><td>4. Gasto y abuso</td><td>Techo de mensajes por cliente y por canal en el asesor virtual; solo los dominios de Vivaldi pueden usar el chat desde el navegador; límite de gasto en la consola de Anthropic.</td><td><span class="ok">Hecho</span> techos y dominios<br><span class="pend">Configurar</span> límite en Anthropic</td></tr>
<tr><td>5. Secretos</td><td>Ninguna clave va en las páginas ni en el repositorio. Cada una vive en un solo lugar (tabla de abajo), con el permiso mínimo, y se cambia cada 90 días o apenas alguien con acceso deja la empresa.</td><td><span class="ok">Hecho</span> en el código<br><span class="pend">Configurar</span> al crear las cuentas</td></tr>
<tr><td>6. Integraciones</td><td>WhatsApp: cada aviso de Meta se verifica con su firma (HMAC). n8n: sus webhooks exigen una clave en la cabecera y solo se llegan por el túnel; n8n nunca usa la clave maestra de Supabase.</td><td><span class="ok">Hecho</span> firma de Meta<br><span class="pend">Configurar</span> n8n</td></tr>
<tr><td>7. Respaldos</td><td>Respaldo cifrado cada noche en R2 (solo la gerencia tiene la llave para abrirlo), 90 días de historia y una prueba de restauración al mes. Exportar los flujos de n8n cada semana.</td><td><span class="pend">Configurar</span> archivo listo</td></tr>
<tr><td>8. Vigilancia</td><td>Historial de cambios de cada registro; registros de Supabase y Cloudflare; auditoría de la base cada mes con el archivo auditoria-seguridad.sql.</td><td><span class="ok">Hecho</span> historial y auditoría</td></tr>
</tbody></table>

<h3>Dónde vive cada secreto</h3>
<table><thead><tr><th>Secreto</th><th>Dónde se guarda</th><th>Nunca en</th></tr></thead><tbody>
<tr><td>Clave de la API de Claude</td><td>Secretos de la función de Supabase</td><td>Páginas, n8n, correos o chats</td></tr>
<tr><td>Token y secreto de WhatsApp</td><td>Secretos de la función de Supabase</td><td>Páginas o el repositorio</td></tr>
<tr><td>Clave maestra de Supabase (service_role)</td><td>Solo en los secretos de las funciones</td><td>Páginas, n8n o la PC de un asesor</td></tr>
<tr><td>Token de Cloudflare</td><td>Secretos de GitHub, con permiso solo para publicar</td><td>Archivos del proyecto</td></tr>
<tr><td>Clave de cifrado de n8n</td><td>Archivo .env (solo lectura del dueño) y gestor de contraseñas</td><td>El repositorio</td></tr>
<tr><td>Llave para abrir respaldos</td><td>Fuera de internet, en poder de la gerencia</td><td>El servidor o la nube</td></tr>
</tbody></table>

<h3>Bloques listos para copiar (carpeta entregables/servidor)</h3>
<pre># _headers (Cloudflare Pages): seguridad en cada página
/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  Content-Security-Policy: default-src 'self'; object-src 'none'; frame-ancestors 'self'; ...
  X-Content-Type-Options: nosniff
/crm/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store</pre>
<pre># n8n/docker-compose.yml: n8n sin puertos abiertos, solo por el túnel de Cloudflare
N8N_ENCRYPTION_KEY=...           # cifra las credenciales guardadas
N8N_BLOCK_ENV_ACCESS_IN_NODE=true  # los flujos no leen las variables del servidor
EXECUTIONS_DATA_MAX_AGE=336        # borra el detalle de ejecuciones a los 14 días
tunel: cloudflared tunnel run      # cap_drop: ALL, read_only: true</pre>
<pre># github/respaldo-diario.yml: cada noche, 03:17 (hora de Lima)
curl .../rest/v1/                                   # despierta Supabase Free
pg_dump ... | gzip -9 | age -r "$CLAVE_PUBLICA" > vivaldi-AAAAMMDD.sql.gz.age
aws s3 cp ... s3://vivaldi-respaldos/ --endpoint-url https://CUENTA.r2.cloudflarestorage.com</pre>

<h3>Si algo pasa (respuesta a incidentes)</h3>
<ol><li><b>Contener:</b> desactivar el usuario sospechoso en Supabase y en Access; si es una clave, cambiarla de inmediato.</li>
<li><b>Revisar:</b> historial de cambios, registros de Supabase y Cloudflare: qué se vio o cambió, y desde cuándo.</li>
<li><b>Recuperar:</b> restaurar desde el último respaldo sano si hubo pérdida o alteración de datos.</li>
<li><b>Avisar:</b> si se expusieron datos personales, informar a la Autoridad Nacional de Protección de Datos Personales y a los afectados según la Ley 29733 (confirmar plazos con el abogado).</li>
<li><b>Corregir</b> la causa y anotar lo aprendido.</li></ol>

<h3>Lista antes de lanzar</h3>
<ul class="chk"><li>Crear el proyecto en Supabase Free, cargar esquema-supabase.sql y correr auditoria-seguridad.sql (debe dar 0 filas).</li>
<li>Cargar los secretos de las funciones (Claude, WhatsApp) y ORIGENES_PERMITIDOS con el dominio de Vivaldi.</li>
<li>Crear el proyecto en Cloudflare Pages y la regla de Access para /crm/* y para n8n.</li>
<li>Copiar los dos archivos de entregables/servidor/github a .github/workflows y cargar sus secretos.</li>
<li>Crear el bucket R2 «vivaldi-respaldos» con regla de borrado a 90 días y un token solo de escritura.</li>
<li>Levantar n8n con docker-compose (endurecer-servidor.sh --n8n en el equipo que lo aloje).</li>
<li>Poner el límite de gasto mensual y las alertas en la consola de Anthropic.</li>
<li>Activar DNSSEC, el modo anti-bots y las reglas WAF gratuitas de Cloudflare.</li>
<li>Hacer una prueba de restauración del respaldo antes del primer cliente real.</li></ul>
</body></html>'''
open(os.path.join(D, 'hosting_seguridad.html'), 'w', encoding='utf-8').write(html)
print('ok', len(html))
