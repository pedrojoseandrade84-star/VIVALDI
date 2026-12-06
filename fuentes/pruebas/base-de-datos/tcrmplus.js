// CRM unificado: espacios por rol (asesor, marketing, analista), chatbot funcional que registra clientes, segmentos y 3D dentro del CRM.
const {chromium} = require('playwright'); const fs = require('fs');
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const T = 'file:///home/user/VIVALDI/entregables/software/planicie-herramienta-final.html?demo=1';
const AXE = '/tmp/claude-0/-home-user-VIVALDI/7bd92c7c-6d6a-5e61-b705-7cd0107bf55e/scratchpad/npmdl/axe/package/axe.min.js';
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}}); await c.route(/^https?:/, r => r.abort()); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(T + '&espacio=ventas'); await p.waitForTimeout(3500);
  // espacios
  // cada rol tiene su conjunto de pantallas (una a la vez): las que no son de su rol quedan apagadas
  const ver = async () => p.evaluate(() => [VV_ESP.vista, ...[...document.querySelectorAll('section[id]')].filter(s => !s.classList.contains('esp-off')).map(s => s.id)]);
  let v = await ver(); ok(v[0] === 'inicio' && v.includes('pipeline') && v.includes('chatbot') && v.includes('experiencia3d') && !v.includes('direccion') && !v.includes('conectar'), 'ventas: su inicio, embudo, chatbot y 3D; sin tablero de dirección ni administración');
  await p.evaluate(() => VV_ESP.cambiar('analitica')); await p.waitForTimeout(500); v = await ver();
  ok(v.includes('marketing') && v.includes('segmentos') && v.includes('direccion') && !v.includes('proforma') && !v.includes('cobranza'), 'marketing analítica: canales, segmentos y tablero; sin proformas ni cobranza');
  await p.evaluate(() => VV_ESP.cambiar('audiovisual')); await p.waitForTimeout(500); v = await ver();
  ok(v.includes('contenido') && v.includes('experiencia3d') && v.includes('accesos') && !v.includes('pipeline') && !v.includes('cobranza'), 'marketing audiovisual: calendario de contenido, 3D y web; sin embudo ni cobranza');
  ok(/Para esta semana/.test(await p.textContent('#inicio')), 'audiovisual: su inicio con las piezas de la semana');
  await p.evaluate(() => VV_ESP.cambiar('gerencia')); await p.waitForTimeout(500); v = await ver();
  ok(v.includes('direccion') && v.includes('conectar') && v.includes('segmentos') && v.includes('cobranza'), 'gerencia: todo el negocio, incluido conectar Evolta');
  const s0 = await p.textContent('#vvSide .sb-esp'); ok(['Ventas', 'Audiovisual', 'Analítica', 'Gerencia'].every(x => new RegExp(x).test(s0)), 'las áreas: Ventas, Audiovisual, Analítica y Gerencia');
  ok(!(await p.isVisible('header.hero')), 'el CRM abre directo en el inicio del rol (sin portada)');
  // chatbot
  await p.evaluate(() => VV_ESP.cambiar('asesor')); ok(await p.evaluate(() => VV_ESP.actual()) === 'ventas', 'los enlaces antiguos (?espacio=asesor) abren Ventas'); const n0 = await p.evaluate(() => CLIENTS.length);
  for (const t of ['Hola, me interesa La Planicie', '¿Cuánto es la cuota?', 'Quiero visitar el sábado, es para inversión', 'Carla Mendoza Ruiz', '987654321']) { await p.evaluate(t => vvCRMplus.enviar(t), t); await p.waitForTimeout(650); }
  const bot = await p.$$eval('#cbLog .cb-m.bot', a => a.map(x => x.textContent));
  ok(/lotes de 200 m² desde S\/ 29,000/.test(bot[1] || '') && /36 cuotas de S\/ 644/.test(bot[2] || ''), 'chatbot: responde con el precio y la cuota reales');
  const cl = await p.evaluate(() => CLIENTS[0]);
  ok(await p.evaluate(() => CLIENTS.length) === n0 + 1 && cl.name === 'Carla Mendoza Ruiz' && cl.phone === '987654321' && cl.stage === 'Visita agendada' && cl.src === 'Asesor virtual 24/7' && cl.interes === 'Inversión', 'chatbot: registra al cliente en el CRM con proyecto, interés, origen y visita');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-clientes-v1')).some(c => c.name === 'Carla Mendoza Ruiz')), 'el cliente del chatbot queda guardado');
  // segmentos
  await p.evaluate(() => VV_ESP.ver('segmentos')); await p.waitForTimeout(200);
  ok((await p.$$('#sgPre [data-pre]')).length === 7, 'segmentos: grupos listos de leads (calientes, atrasados, nuevos, visita, separados...)');
  await p.click('#sgPre [data-pre="visita"]'); await p.waitForTimeout(150); ok(await p.evaluate(() => [...document.querySelectorAll('#sgB tr')].every(r => /Visita agendada/.test(r.textContent))), 'grupo «Visita agendada» filtra la lista');
  await p.click('#sgWa'); await p.waitForTimeout(150); ok(await p.isVisible('#sgWaP') && /Hola /.test(await p.textContent('#swPrev')), 'WhatsApp al segmento: plantilla con vista previa personalizada');
  await p.evaluate(() => { window.__wa = []; window.sendWa = (t, n) => __wa.push([t, n]); }); const nc = (await p.$$('#swCola li button')).length;
  await p.click('#swSig'); await p.waitForTimeout(100); ok(await p.evaluate(() => __wa.length === 1 && __wa[0][0].indexOf('{nombre}') < 0) && /1 de/.test(await p.textContent('#swN')), 'enviar al siguiente: abre WhatsApp con el nombre ya puesto y cuenta el envío');
  ok(nc >= 1, 'la cola lista a los leads con celular'); await p.click('#sgPre [data-pre="visita"]'); await p.click('#sgWa');
  await p.evaluate(() => { const s = document.querySelector('#segmentos select[data-k=interes]'); s.value = 'Inversión'; s.dispatchEvent(new Event('change', {bubbles: true})); }); await p.waitForTimeout(200);
  const filas = await p.$$eval('#sgB tr', a => a.map(x => x.textContent)); ok(filas.length > 0 && filas.every(f => /Inversión/.test(f)) && filas.some(f => /Carla Mendoza/.test(f)), 'segmentos: filtra por interés e incluye al cliente del chatbot');
  ok(await p.$$eval('#sgF select', a => a.length) === 9, 'segmentos por proyecto, interés, cómo se enteró, contacto, distrito, edad, etapa, temperatura y motivo de descarte');
  await p.click('#sgLimpiar');
  // ficha 360 con campos de segmentación
  await p.evaluate(() => vvCRM.abrir360(CLIENTS.find(c => c.name === 'Carla Mendoza Ruiz'))); await p.waitForTimeout(200); await p.evaluate(() => vvCRMplus.ficha()); await p.waitForTimeout(200);
  ok(await p.$$eval('.p360 [data-seg]', a => a.length) === 5, 'la ficha 360 permite editar interés, cómo se enteró, contacto, distrito y edad'); await p.keyboard.press('Escape');
  // 3D
  await p.evaluate(() => { document.getElementById('experiencia3d').scrollIntoView(); document.getElementById('x3Ab').click(); }); await p.waitForTimeout(500);
  ok(/experiencia\/showroom\.html\?proyecto=planicie/.test(await p.$eval('#x3Fr iframe', f => f.getAttribute('src'))), '3D dentro del CRM: casa modelo del proyecto elegido');
  await p.click('#x3P [data-p="lirios"]'); await p.click('#x3V [data-v="explorador"]'); await p.waitForTimeout(300);
  ok(/explorar-lirios\.html/.test(await p.$eval('#x3Fr iframe', f => f.getAttribute('src'))), '3D: cambia a elegir lote en 3D de Lirios');
  // accesibilidad de lo nuevo
  await p.addScriptTag({content: fs.readFileSync(AXE, 'utf8')});
  const ax = await p.evaluate(async () => (await axe.run({include: [['#inicio'], ['#segmentos'], ['#chatbot'], ['#experiencia3d']]}, {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length));
  ok(ax.length === 0, 'accesibilidad (axe, WCAG AA): ' + (ax.join(', ') || 'sin problemas'));
  await p.setViewportSize({width: 390, height: 844}); await p.waitForTimeout(300); ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, 'en celular no se desborda');
  ok(errs.length === 0, 'sin errores: ' + errs.join(' | ')); await b.close(); })();
