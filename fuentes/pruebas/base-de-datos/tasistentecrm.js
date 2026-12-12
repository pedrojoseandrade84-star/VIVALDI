// Asistente Vivaldi dentro de la herramienta: se adapta al área y a la persona, responde con datos y acciones, respeta permisos,
// escala a una persona, registra las consultas, no adivina y no sale a internet. Sin la palabra «IA» en la interfaz.
const {chromium} = require('playwright'); const fs = require('fs');
const H = process.argv[2] || '/home/user/VIVALDI/entregables/software/planicie-herramienta-final.html';
const AXE = '/tmp/claude-0/-home-user-VIVALDI/7bd92c7c-6d6a-5e61-b705-7cd0107bf55e/scratchpad/npmdl/axe/package/axe.min.js';
const ok = (c, m) => console.log((c ? 'OK   ' : 'FAIL ') + m);
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}}); const fuera = [];
  await c.route(/^https?:/, r => { fuera.push(r.request().url()); r.abort(); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + H + '?espacio=ventas'); await p.waitForTimeout(1500);
  await p.evaluate(() => { localStorage.setItem('vivaldi-asesor', 'Rosa Quispe'); vivaldiDemo.load(); }); await p.waitForTimeout(1500);
  await p.evaluate(() => VV_ESP.cambiar('ventas')); await p.waitForTimeout(200); fuera.length = 0;
  ok(!!(await p.$('#vaBtn')), 'botón del asistente visible');
  await p.click('#vaBtn'); await p.waitForTimeout(300);
  const t0 = await p.textContent('#vaP');
  ok(/Rosa/.test(t0) && /para contactar hoy/.test(t0) && /visita/.test(t0), 'abre con el resumen del día de la persona (ventas)');
  ok(await p.evaluate(() => document.activeElement.id === 'vaQ'), 'el foco va a la caja de texto');
  ok(await p.evaluate(() => vvAsistente.modos().join()) === 'comercial,conocimiento', 'ventas tiene los modos Comercial y Cómo se hace');
  ok(!/\bIA\b|inteligencia artificial/i.test(t0 + await p.textContent('#vaBtn')), 'no usa la palabra IA');
  const pregunta = async q => { await p.fill('#vaQ', q); await p.press('#vaQ', 'Enter'); await p.waitForTimeout(150); return p.evaluate(() => { const m = [...document.querySelectorAll('#vaL .va-m.as')]; return m[m.length - 1].innerText; }); };
  let r = await pregunta('¿a quién llamo hoy?'); ok(/esperan tu contacto|al día/.test(r), 'seguimiento del día: ' + r.split('\n')[0]);
  r = await pregunta('lotes disponibles'); ok(/disponibles/.test(r) && /La Planicie/.test(r), 'lotes disponibles por proyecto');
  r = await pregunta('busca a Lucía'); ok(/Lucía Torres/.test(r) && /Abrir ficha/.test(r), 'busca un cliente y ofrece acciones');
  // en ventas solo sus clientes
  r = await pregunta('busca a Martín Huerta'); ok(!/Martín Huerta/.test(r.split('\n').slice(1).join(' ')) || /No encontré/.test(r), 'ventas no ve clientes de otro asesor');
  // permisos: ventas no ve deudas
  r = await pregunta('¿quién está atrasado con sus cuotas?'); ok(/no tiene acceso/.test(r) && /Pedir a gerencia/.test(r), 'ventas no ve la mora: lo dice y ofrece escalar');
  // banco de palabras
  r = await pregunta('¿cómo separo un lote?'); ok(/plano/.test(r) && /Banco de palabras/.test(r), 'responde cómo se hace con el banco de palabras');
  // no adivina
  r = await pregunta('cuál es el precio del dólar mañana'); ok(/no adivinar|prefiero no adivinar/i.test(r), 'si no sabe, lo dice');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-consultas-v1')).some(x => x.sin && /dólar/.test(x.q) && x.por === 'Rosa Quispe')), 'la consulta sin respuesta queda registrada para el banco');
  await p.evaluate(() => { const b = [...document.querySelectorAll('#vaL button')].filter(x => x.textContent === 'Pedir ayuda a una persona').pop(); b.click(); }); await p.waitForTimeout(200);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-tareas-v1')).some(t => /Consulta de Rosa Quispe/.test(t.titulo) && t.resp === 'Gerencia')), 'escalar crea una tarea para gerencia');
  // crear tarea
  r = await pregunta('crea una tarea: llamar a Lucía por la proforma'); ok(/Creo esta tarea/.test(r) && /llamar a Lucía por la proforma/.test(r), 'propone crear la tarea con el texto original');
  await p.evaluate(() => [...document.querySelectorAll('#vaL button')].filter(x => x.textContent === 'Crear tarea').pop().click()); await p.waitForTimeout(150);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-tareas-v1')).some(t => t.titulo === 'llamar a Lucía por la proforma' && t.resp === 'Rosa Quispe')), 'la tarea se crea a su nombre');
  // acción que abre un módulo
  await p.evaluate(() => [...document.querySelectorAll('#vaL button')].filter(x => x.textContent === 'Ver tareas').pop().click()); await p.waitForTimeout(250);
  ok(await p.evaluate(() => VV_ESP.vista === 'tareas'), 'las acciones llevan al módulo');
  // explicación del modo
  await p.click('#vaI'); await p.waitForTimeout(100); r = await p.evaluate(() => { const m = [...document.querySelectorAll('#vaL .va-m.as')]; return m[m.length - 1].innerText; });
  ok(/Qué cubre/.test(r) && /Qué no hace/.test(r) && /no envía nada fuera/.test(r), 'cada modo explica alcance, límites, escalamiento y privacidad');
  // se adapta a lo que más consulta
  ok(await p.evaluate(() => [...document.querySelectorAll('#vaS button')].slice(0, 3).some(b => /llamo hoy|Lotes disponibles/.test(b.textContent))), 'las sugerencias ponen primero lo que la persona consulta más');
  await p.keyboard.press('Escape'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.getElementById('vaP').hidden), 'Esc cierra el asistente');
  // cobranza
  await p.evaluate(() => VV_ESP.cambiar('cobranza')); await p.waitForTimeout(200); await p.click('#vaBtn'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => vvAsistente.modos().join()) === 'atencion,conocimiento', 'cobranza tiene el modo Atención y cobranza');
  r = await pregunta('¿quién está atrasado?'); ok(/gestionar primero/.test(r) && /Martín Huerta/.test(r) && /Registrar gestión/.test(r), 'cobranza ve a quién gestionar primero, con acciones');
  r = await pregunta('lotes disponibles'); ok(/disponibles/.test(r), 'cobranza puede consultar el stock');
  await p.keyboard.press('Escape');
  // audiovisual y gerencia
  await p.evaluate(() => VV_ESP.cambiar('audiovisual')); await p.waitForTimeout(200); await p.click('#vaBtn'); await p.waitForTimeout(200);
  r = await pregunta('contenido de la semana'); ok(/calendario de contenido/i.test(r), 'audiovisual consulta su calendario');
  r = await pregunta('busca a Lucía'); ok(/no tiene acceso/.test(r), 'audiovisual no ve fichas de clientes');
  await p.keyboard.press('Escape');
  await p.evaluate(() => VV_ESP.cambiar('gerencia')); await p.waitForTimeout(200); await p.click('#vaBtn'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => vvAsistente.modos().length) === 5, 'gerencia tiene los cinco modos');
  r = await pregunta('descuentos por aprobar'); ok(/aprobación|No hay descuentos/.test(r), 'gerencia ve los descuentos por aprobar');
  ok(!fuera.length, 'no hizo ninguna llamada a internet ' + fuera.slice(0, 2).join(' '));
  // accesibilidad y celular
  await p.addScriptTag({content: fs.readFileSync(AXE, 'utf8')});
  const ax = await p.evaluate(async () => (await axe.run('#vaP', {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length)); ok(!ax.length, 'sin problemas de accesibilidad ' + ax.join(','));
  await p.keyboard.press('Escape'); await p.setViewportSize({width: 390, height: 844}); await p.waitForTimeout(300);
  const bx = await p.$eval('#vaBtn', e => { const r = e.getBoundingClientRect(); const o = [...document.querySelectorAll('#vvFab,#vvBar,#demoBar')].filter(x => x.offsetParent).map(x => x.getBoundingClientRect()); return o.every(q => r.bottom <= q.top || r.top >= q.bottom || r.right <= q.left || r.left >= q.right); });
  ok(bx, 'en celular el botón no tapa la barra ni otros botones');
  await p.click('#vaBtn'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const r = document.getElementById('vaP').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }), 'en celular el panel ocupa la pantalla sin desplazamiento lateral');
  ok(!errs.length, 'sin errores de página ' + errs.slice(0, 3).join(' | '));
  await b.close(); })();
