// Tareas y seguimiento: tablero por estado, crear con vínculo, subtareas, comentarios, historial, incidencias, alertas y permisos por área.
const {chromium} = require('playwright'); const fs = require('fs');
const H = process.argv[2] || '/home/user/VIVALDI/entregables/software/planicie-herramienta-final.html';
const AXE = '/tmp/claude-0/-home-user-VIVALDI/7bd92c7c-6d6a-5e61-b705-7cd0107bf55e/scratchpad/npmdl/axe/package/axe.min.js';
const ok = (c, m) => console.log((c ? 'OK   ' : 'FAIL ') + m);
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}}); await c.route(/^https?:/, r => r.abort());
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + H + '?espacio=gerencia'); await p.waitForTimeout(1500); await p.evaluate(() => vivaldiDemo.load()); await p.waitForTimeout(1500);
  // cada área tiene sus tareas en el menú
  const menus = await p.evaluate(() => ['ventas', 'audiovisual', 'analitica', 'cobranza', 'gerencia'].map(k => { VV_ESP.cambiar(k); return VV_ESP.grupos().flatMap(g => g[1].map(x => x[0])).includes('tareas'); }));
  ok(menus.every(Boolean), 'todas las áreas tienen «Tareas» en su menú');
  await p.evaluate(() => VV_ESP.cambiar('gerencia'));
  ok(/Tareas del equipo/.test(await p.textContent('#inicio')), 'el inicio de gerencia muestra las tareas del equipo');
  await p.evaluate(() => VV_ESP.ver('tareas')); await p.waitForTimeout(200);
  await p.click('[data-ver="todas"]'); await p.waitForTimeout(100);
  const cols = await p.$$eval('#tkB .tk-col h3', h => h.map(x => x.textContent));
  ok(cols.length === 4 && /Pendiente/.test(cols[0]) && /Hecha/.test(cols[3]), 'tablero con cuatro columnas: ' + cols.join(' | '));
  ok((await p.$$('#tkB .tk-card')).length >= 6, 'tareas de ejemplo en el tablero');
  const k = await p.textContent('#tkK'); ok(/Vencidas/.test(k) && /Incidencias abiertas/.test(k), 'indicadores: vencidas e incidencias');
  // la incidencia y las vencidas van primero en su columna
  ok(await p.evaluate(() => /Incidencia/.test(document.querySelector('#tkB .tk-col:nth-child(3) .tk-card').textContent)), 'la incidencia se marca en su tarjeta');
  // filtro solo incidencias
  await p.check('#tkI'); await p.waitForTimeout(100); ok((await p.$$('#tkB .tk-card')).length === 1, 'filtro «solo incidencias»'); await p.uncheck('#tkI'); await p.waitForTimeout(100);
  // crear una tarea vinculada a un cliente
  await p.click('#tkN'); await p.waitForTimeout(150);
  await p.fill('#tkF [name=titulo]', 'Llamar para confirmar la firma'); await p.fill('#tkF [name=resp]', 'Rosa Quispe'); await p.selectOption('#tkF [name=prio]', 'Alta');
  await p.selectOption('#tkF [name=vt]', 'cliente'); await p.fill('#tkF [name=vr]', 'María Fernández Soto'); await p.evaluate(() => { document.querySelector('#tkF [name=vence]').value = VX.hoy(); });
  await p.click('#tkOk'); await p.waitForTimeout(200);
  const nt = await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-tareas-v1')).find(t => t.titulo === 'Llamar para confirmar la firma'));
  ok(nt && nt.resp === 'Rosa Quispe' && nt.prio === 'Alta' && nt.vinc && nt.vinc.tipo === 'cliente' && /^demo-/.test(nt.vinc.ref), 'la tarea se guarda con responsable, prioridad y el cliente vinculado');
  ok(nt.hist && /asignada a Rosa Quispe/.test(nt.hist[0].t), 'el historial registra la creación');
  // detalle: subtarea, comentario, cambio de estado
  await p.click(`[data-tk="${nt.id}"]`); await p.waitForTimeout(150);
  await p.fill('#tkSn', 'Revisar el contrato'); await p.click('#tkSa'); await p.waitForTimeout(80);
  await p.check('.vx-dlg [data-sub="0"]'); await p.waitForTimeout(80);
  await p.fill('#tkCn', 'La clienta pide la firma el sábado'); await p.click('#tkCa'); await p.waitForTimeout(80);
  await p.selectOption('#tkF [name=estado]', 'En curso'); await p.click('#tkOk'); await p.waitForTimeout(200);
  const t2 = await p.evaluate(id => JSON.parse(localStorage.getItem('vivaldi-tareas-v1')).find(t => t.id === id), nt.id);
  ok(t2.subt.length === 1 && t2.subt[0].ok, 'subtarea agregada y completada'); ok(t2.com.length === 1 && t2.com[0].por, 'comentario con autor');
  ok(t2.estado === 'En curso' && t2.hist.some(h => /Pendiente → En curso/.test(h.t)) && t2.hist.some(h => /Completó la subtarea/.test(h.t)), 'el historial guarda los cambios');
  // abrir el vínculo lleva a la ficha del cliente
  await p.click(`[data-tk="${nt.id}"]`); await p.waitForTimeout(150); await p.click('#tkV'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => VV_ESP.vista === 'clientes' && /María Fernández/.test(document.body.innerText)), 'el vínculo abre la ficha del cliente');
  await p.keyboard.press('Escape');
  // alertas en Agenda
  await p.evaluate(() => { VV_ESP.ver('hoy'); renderHoy(); });
  ok(/Tareas \(/.test(await p.textContent('#hoyList')), 'las tareas vencidas o de hoy aparecen en Agenda y alertas');
  await p.evaluate(id => document.querySelector(`#hoyList [data-k="tk"][data-id="${id}"] [data-tkh="ok"]`).click(), nt.id); await p.waitForTimeout(150);
  ok(await p.evaluate(id => JSON.parse(localStorage.getItem('vivaldi-tareas-v1')).find(t => t.id === id).estado === 'Hecha', nt.id), 'marcar «Hecha» desde la agenda');
  // áreas: audiovisual ve las suyas; «Todas» solo en gerencia
  await p.evaluate(() => { VV_ESP.cambiar('audiovisual'); VV_ESP.ver('tareas'); }); await p.waitForTimeout(200);
  const av = await p.$$eval('#tkB .tk-card b', x => x.map(y => y.textContent));
  ok(av.some(t => /reel/i.test(t)) && !av.some(t => /bloqueo|cuota duplicada|Informe de leads/i.test(t)), 'audiovisual ve las de su área y las propias, no las de otras áreas: ' + av.join(', '));
  ok(!(await p.$('[data-ver="todas"]')), 'fuera de gerencia no aparece «Todas»');
  // tarea creada por cobranza al escalar
  ok(await p.evaluate(() => typeof vvTareas.crear === 'function' && vvTareas.crear({titulo: 'Prueba', resp: 'Gerencia'}).hist.length === 1), 'otros módulos pueden crear tareas');
  // accesibilidad y celular
  await p.evaluate(() => { VV_ESP.cambiar('gerencia'); VV_ESP.ver('tareas'); }); await p.addScriptTag({content: fs.readFileSync(AXE, 'utf8')});
  const ax = await p.evaluate(async () => (await axe.run('#tareas', {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length)); ok(!ax.length, 'sin problemas de accesibilidad ' + ax.join(','));
  await p.click('[data-tk]'); await p.waitForTimeout(150);
  const ax2 = await p.evaluate(async () => (await axe.run('.vx-dlg', {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length)); ok(!ax2.length, 'la ventana de tarea sin problemas de accesibilidad ' + ax2.join(','));
  await p.keyboard.press('Escape'); await p.setViewportSize({width: 390, height: 844}); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'en celular no hay desplazamiento lateral');
  ok(!errs.length, 'sin errores de página ' + errs.slice(0, 3).join(' | '));
  await b.close(); })();
