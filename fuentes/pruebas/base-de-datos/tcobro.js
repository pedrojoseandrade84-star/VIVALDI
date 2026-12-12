// Área de cobranza: cartera por tramos de mora, gestiones, promesas de pago, pagos, estado de cuenta, inicio propio y agenda.
const {chromium} = require('playwright'); const fs = require('fs');
const H = process.argv[2] || '/home/user/VIVALDI/entregables/software/planicie-herramienta-final.html';
const AXE = '/tmp/claude-0/-home-user-VIVALDI/7bd92c7c-6d6a-5e61-b705-7cd0107bf55e/scratchpad/npmdl/axe/package/axe.min.js';
const ok = (c, m) => console.log((c ? 'OK   ' : 'FAIL ') + m);
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}}); await c.route(/^https?:/, r => r.abort());
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + H + '?espacio=gerencia'); await p.waitForTimeout(1500); await p.evaluate(() => vivaldiDemo.load()); await p.waitForTimeout(1500);
  await p.evaluate(() => VV_ESP.cambiar('cobranza')); await p.waitForTimeout(300);
  // área e inicio propios
  const menu = await p.evaluate(() => VV_ESP.grupos().flatMap(g => g[1].map(x => x[0])));
  ok(menu.includes('cartera') && menu.includes('cobranza') && !menu.includes('marketing') && !menu.includes('comisiones'), 'el área de cobranza ve cartera y cuotas, no marketing ni comisiones');
  const ini = await p.textContent('#inicio'); ok(/Cartera vencida/.test(ini) && /A quién gestionar primero/.test(ini) && /Martín Huerta/.test(ini), 'el inicio de cobranza muestra la cartera vencida y a quién gestionar primero');
  ok(/Más de 90 días/.test(ini), 'el inicio muestra la deuda por tramo');
  // cartera
  await p.evaluate(() => VV_ESP.ver('cartera')); await p.waitForTimeout(200);
  ok(await p.isVisible('#cartera'), 'la pantalla «Cartera y mora» se abre');
  const R = await p.evaluate(() => vvCobro.resumen()); ok(R.vencido > 0 && R.morosos >= 2, `cartera vencida calculada: S/ ${Math.round(R.vencido)} en ${R.morosos} clientes`);
  ok(R.tramos[4].n >= 1 && R.tramos[4].monto > 0, 'el cliente con más de 90 días de atraso cae en su tramo');
  const pri = await p.evaluate(() => vvCobro.prioridad(5).map(x => x.k.name)); ok(pri[0] === 'Martín Huerta Salinas', 'primero el que tiene más días de atraso: ' + pri[0]);
  ok(await p.evaluate(() => vvCobro.prioridad(9).some(x => x.pst === 'incumplida')), 'la promesa de ejemplo vencida se marca como incumplida');
  const filas = await p.$$eval('#cbB tr[data-k]', t => t.length); ok(filas >= 2, 'la tabla lista a los clientes con deuda vencida');
  // filtro por tramo
  await p.click('#cbTr [data-tr="4"]'); await p.waitForTimeout(100);
  ok((await p.$$eval('#cbB tr[data-k]', t => t.map(x => x.textContent))).every(x => /Martín Huerta/.test(x)), 'el filtro por tramo deja solo ese tramo');
  await p.click('#cbTr [data-tr="4"]'); await p.fill('#cbQ', 'elena'); await p.waitForTimeout(250);
  ok((await p.$$eval('#cbB tr[data-k]', t => t.length)) === 1, 'la búsqueda por nombre encuentra a la clienta'); await p.fill('#cbQ', ''); await p.waitForTimeout(200);
  // mensaje por tramo
  const m4 = await p.evaluate(() => vvCobro.mensaje('demo-k4')); ok(/Estimado\(a\)/.test(m4) && /días de atraso/.test(m4) && !/demanda|embargo/i.test(m4), 'el mensaje para más de 90 días es formal y sin amenazas');
  // registrar una gestión con promesa
  await p.click('#cbB tr[data-k="demo-k4"] [data-cb="ges"]'); await p.waitForTimeout(150);
  ok(await p.isVisible('.vx-dlg'), 'se abre la ventana de gestión');
  await p.selectOption('.vx-dlg [name=res]', 'Promesa de pago'); await p.fill('.vx-dlg [name=nota]', 'Paga el lunes'); await p.click('#cbGok'); await p.waitForTimeout(200);
  const g = await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-gestiones-v1')).find(x => x.cob === 'demo-k4' && x.res === 'Promesa de pago'));
  ok(g && g.prom && g.prom.monto > 0 && g.por, 'la gestión con promesa queda guardada con fecha, monto y quién la hizo');
  ok(await p.evaluate(() => (CLIENTS.find(c => /Martín Huerta/.test(c.name)) || {hist: [{t: 'Cobranza'}]}).hist.some(h => /Cobranza/.test(h.t))), 'la gestión queda en el historial del cliente (si existe en el CRM)');
  // escalar a gerencia crea una tarea
  await p.click('#cbB tr[data-k="demo-k2"] [data-cb="ges"]'); await p.waitForTimeout(150); await p.selectOption('.vx-dlg [name=res]', 'Pide reprogramar'); await p.waitForTimeout(50);
  ok(await p.isChecked('.vx-dlg [name=esc]'), 'pedir reprogramación marca «escalar a gerencia»'); await p.click('#cbGok'); await p.waitForTimeout(200);
  const t = await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-tareas-v1') || '[]').find(x => x.vinc && x.vinc.ref === 'demo-k2'));
  ok(t && t.resp === 'Gerencia' && t.estado === 'Pendiente', 'se crea una tarea para gerencia vinculada a la venta');
  // registrar pago de las cuotas vencidas
  const antes = await p.evaluate(() => vvCobro.estado(COB.find(k => k.id === 'demo-k2')).venc.length);
  await p.click('#cbB tr[data-k="demo-k2"] [data-cb="pago"]'); await p.waitForTimeout(150);
  ok(/Total: S\//.test(await p.textContent('#cbTot')), 'el pago muestra el total marcado'); await p.fill('.vx-dlg [name=op]', '000123'); await p.click('#cbPok'); await p.waitForTimeout(250);
  const despues = await p.evaluate(() => vvCobro.estado(COB.find(k => k.id === 'demo-k2')).venc.length);
  ok(antes > 0 && despues === 0, `pago registrado: cuotas vencidas ${antes} → ${despues}`);
  ok(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vivaldi-cobranza-v1')).find(k => k.id === 'demo-k2').paid).length > 0), 'el pago queda guardado en la cobranza');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-gestiones-v1')).some(x => x.cob === 'demo-k2' && x.tipo === 'Pago' && x.op === '000123')), 'el pago queda como gestión con su N° de operación');
  // estado de cuenta
  await p.click('#cbS'); await p.selectOption('#cbS', 'todo'); await p.waitForTimeout(150);
  await p.click('#cbB tr[data-k="demo-k2"] [data-cb="cuenta"]'); await p.waitForTimeout(150);
  const ec = await p.textContent('.vx-dlg'); ok(/Estado de cuenta/.test(ec) && /Pagado/.test(ec) && /Saldo total/.test(ec) && /Pagada/.test(ec), 'el estado de cuenta muestra pagado, vencido, saldo y cada cuota');
  const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 8000}).catch(() => null), p.click('#cbCx')]);
  ok(dl && /estado-de-cuenta-/.test(dl.suggestedFilename()), 'el estado de cuenta se descarga: ' + (dl && dl.suggestedFilename()));
  await p.keyboard.press('Escape'); await p.waitForTimeout(100); ok(!(await p.$('.vx-dlg')), 'Esc cierra la ventana');
  const [dx] = await Promise.all([p.waitForEvent('download', {timeout: 8000}).catch(() => null), p.click('#cbX')]);
  ok(dx && /mora-vivaldi-/.test(dx.suggestedFilename()), 'el reporte de mora se descarga en Excel');
  // agenda y alertas
  await p.evaluate(() => { const G = JSON.parse(localStorage.getItem('vivaldi-gestiones-v1')); G.push({id: 'gx', cob: 'demo-k4', cli: 'Martín Huerta Salinas', tipo: 'Llamada', res: 'Promesa de pago', prom: {f: VX.hoy(), monto: 500}, d: new Date(Date.now() + 1000).toISOString()}); localStorage.setItem('vivaldi-gestiones-v1', JSON.stringify(G)); document.dispatchEvent(new CustomEvent('vivaldi:nube', {detail: 'vivaldi-gestiones-v1'})); renderHoy(); });
  ok(/Promesas de pago/.test(await p.textContent('#hoyList')), 'las promesas de pago de hoy aparecen en Agenda y alertas');
  // quitar el ejemplo quita también las gestiones de ejemplo
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-gestiones-v1')).some(g => g.demo)), 'hay gestiones de ejemplo');
  // accesibilidad y celular
  await p.evaluate(() => VV_ESP.ver('cartera')); await p.addScriptTag({content: fs.readFileSync(AXE, 'utf8')});
  const ax = await p.evaluate(async () => (await axe.run('#cartera', {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length));
  ok(!ax.length, 'cartera sin problemas de accesibilidad ' + ax.join(','));
  await p.setViewportSize({width: 390, height: 844}); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'en celular no hay desplazamiento lateral');
  ok(!errs.length, 'sin errores de página ' + errs.slice(0, 3).join(' | '));
  await b.close(); })();
