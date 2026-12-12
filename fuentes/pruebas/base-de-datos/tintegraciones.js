// Integraciones: modo interno por defecto, estado de cada integración, pausar, probar sin inventar resultados, claves solo por nombre.
const {chromium} = require('playwright'); const fs = require('fs');
const H = process.argv[2] || '/home/user/VIVALDI/entregables/software/planicie-herramienta-final.html';
const AXE = '/tmp/claude-0/-home-user-VIVALDI/7bd92c7c-6d6a-5e61-b705-7cd0107bf55e/scratchpad/npmdl/axe/package/axe.min.js';
const ok = (c, m) => console.log((c ? 'OK   ' : 'FAIL ') + m);
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}}); const fuera = [];
  await c.route(/^https?:/, r => { fuera.push(r.request().url()); r.abort(); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + H + '?espacio=gerencia'); await p.waitForTimeout(1500); await p.evaluate(() => vivaldiDemo.load()); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => VV_ESP.grupos().flatMap(g => g[1].map(x => x[0])).includes('integraciones')), 'gerencia tiene Integraciones en Administración');
  await p.evaluate(() => VV_ESP.ver('integraciones')); await p.waitForTimeout(300);
  ok(await p.evaluate(() => vvIntegraciones.interno()), 'el modo interno viene activado');
  const t = await p.textContent('#integraciones');
  ok(/Modo interno activo/.test(t), 'avisa que la herramienta no sale a internet');
  ok(await p.$$eval('#integraciones [data-igc]', x => x.length) === 9, 'nueve integraciones en el panel (con Vivaldito)');
  ok(await p.evaluate(() => vvIntegraciones.estado('vivaldito') !== 'interno'), 'Vivaldito no se bloquea en el navegador: lo enciende el servidor');
  ok(await p.evaluate(() => ['whatsapp', 'conversiones', 'asistente', 'calendario'].every(id => vvIntegraciones.estado(id) === 'interno')), 'las externas quedan bloqueadas en modo interno');
  ok(await p.$eval('[data-igc="whatsapp"] [data-ig="probar"]', x => x.disabled), 'no se puede probar una integración externa en modo interno');
  ok(/WHATSAPP_TOKEN/.test(t) && /META_CAPI_TOKEN/.test(t) && /nunca aquí/.test(t), 'las claves se muestran solo por su nombre');
  ok(await p.evaluate(() => !/(^|[^A-Za-z0-9+/])EAA[A-Za-z0-9]{40,}|sk-ant-api/.test(document.documentElement.outerHTML.replace(/data:[a-z0-9/+.-]+;base64,[A-Za-z0-9+/=]+/gi, ''))), 'no hay claves reales en la página (sin contar fuentes incrustadas)');
  // datos de ejemplo de conectores sin sesión
  ok(/Evolta · clientes/.test(t) && /Ejemplo/.test(t), 'conectores de ejemplo con su última sincronización');
  ok(await p.evaluate(() => vvIntegraciones.estado('conectores')) === 'error' && /tiempo de espera agotado/.test(t), 'muestra el último error de un conector');
  // probar el servidor sin configurar: resultado real, no inventado
  await p.click('[data-igc="servidor"] [data-ig="probar"]'); await p.waitForTimeout(300);
  ok(/No hay dirección del servidor configurada/.test(await p.textContent('[data-igc="servidor"]')), 'probar el servidor sin dirección dice que falta configurarlo');
  // pausar y reanudar
  await p.evaluate(() => { localStorage.setItem('vivaldi-modo-interno', '0'); vvIntegraciones.render(); }); await p.waitForTimeout(200);
  await p.click('[data-igc="whatsapp"] [data-ig="pausa"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => vvIntegraciones.estado('whatsapp')) === 'pausa', 'pausar una integración');
  await p.click('[data-igc="whatsapp"] [data-ig="pausa"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => vvIntegraciones.estado('whatsapp')) !== 'pausa', 'reanudarla');
  await p.click('[data-igc="whatsapp"] [data-ig="probar"]'); await p.waitForTimeout(200);
  ok(/inicia sesión como gerencia/.test(await p.textContent('[data-igc="whatsapp"]')), 'sin sesión, la prueba de WhatsApp dice que se hace desde el servidor');
  // volver a activar el modo interno
  await p.check('#igModo'); await p.waitForTimeout(150); ok(await p.evaluate(() => localStorage.getItem('vivaldi-modo-interno') === '1'), 'reactivar el modo interno');
  // Google Sheets bloqueado en modo interno
  await p.evaluate(() => VV_ESP.ver('conectar')); await p.click('#conectar [data-t="gs"]'); await p.fill('#cnGsUrl', 'https://docs.google.com/spreadsheets/d/abc123/edit'); await p.click('#cnGsGo'); await p.waitForTimeout(300);
  ok(!fuera.some(u => /docs\.google\.com/.test(u)), 'en modo interno no se pide nada a Google Sheets');
  ok(await p.evaluate(() => Object.keys(vvConectar).length === 3), 'Conectar datos expone sus hojas al panel');
  // cómo se activa
  await p.evaluate(() => VV_ESP.ver('integraciones')); await p.waitForTimeout(150); await p.click('[data-igc="calendario"] [data-ig="como"]'); await p.waitForTimeout(150);
  ok(/visitas-a-google-calendar\.json/.test(await p.textContent('.vx-dlg')), 'explica cómo activar el calendario con la plantilla de n8n');
  await p.addScriptTag({content: fs.readFileSync(AXE, 'utf8')});
  const ax2 = await p.evaluate(async () => (await axe.run('.vx-dlg', {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length)); ok(!ax2.length, 'la ventana sin problemas de accesibilidad ' + ax2.join(','));
  await p.keyboard.press('Escape');
  const ax = await p.evaluate(async () => (await axe.run('#integraciones', {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length)); ok(!ax.length, 'sin problemas de accesibilidad ' + ax.join(','));
  await p.setViewportSize({width: 390, height: 844}); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'en celular no hay desplazamiento lateral');
  ok(!errs.length, 'sin errores de página ' + errs.slice(0, 3).join(' | '));
  await b.close(); })();
