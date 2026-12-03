// Venta de lotes en el CRM: metas y pronóstico, descuentos con aprobación, postventa y comisiones de referidos y brokers, por rol.
const {chromium} = require('playwright'); const fs = require('fs');
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const T = 'file:///home/user/VIVALDI/entregables/software/planicie-herramienta-final.html?demo=1';
const AXE = '/tmp/claude-0/-home-user-VIVALDI/7bd92c7c-6d6a-5e61-b705-7cd0107bf55e/scratchpad/npmdl/axe/package/axe.min.js';
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}}); await c.route(/^https?:/, r => r.abort()); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(T + '&espacio=gerencia'); await p.waitForTimeout(3500);
  const on = async () => p.evaluate(() => [...document.querySelectorAll('section[id]')].filter(s => !s.classList.contains('esp-off')).map(s => s.id));
  let v = await on(); ok(['metas', 'descuentos', 'postventa', 'comisiones'].every(x => v.includes(x)), 'analista: metas, descuentos, postventa y comisiones');
  await p.evaluate(() => VV_ESP.cambiar('marketing')); await p.waitForTimeout(300); v = await on(); ok(v.includes('comisiones') && !v.includes('descuentos') && !v.includes('postventa'), 'marketing: referidos y brokers; sin descuentos ni postventa');
  await p.evaluate(() => VV_ESP.cambiar('asesor')); await p.waitForTimeout(300); v = await on(); ok(v.includes('metas') && v.includes('descuentos') && v.includes('postventa') && !v.includes('comisiones'), 'asesor: su meta, descuentos y postventa');
  // descuentos
  await p.evaluate(() => VV_ESP.ver('descuentos')); await p.waitForTimeout(200);
  const pedir = async pct => { await p.selectOption('#dsF [name=cli]', {index: 0}); await p.fill('#dsF [name=pct]', String(pct)); await p.fill('#dsF [name=motivo]', 'Paga al contado'); await p.fill('#dsF [name=lote]', 'Mz C · Lt 9'); await p.click('#dsF button[type=submit]'); await p.waitForTimeout(150); };
  await pedir(2); await pedir(6);
  const D = await p.evaluate(() => vvVentas.descuentos.slice(-2).map(d => d.estado)); ok(D[0] === 'Aprobado' && D[1] === 'Pendiente', 'descuento hasta 2 % lo da el asesor; 6 % queda pendiente de la gerencia');
  ok(await p.$$eval('#dsB [data-ds]', a => a.length) === 0, 'el asesor no puede aprobar descuentos');
  const fila = await p.$eval('#dsB tr', r => r.textContent); ok(/S\/ /.test(fila) && /6 %/.test(fila) && /Mz C · Lt 9/.test(fila), 'el pedido muestra precio del lote, descuento, precio final y el lote');
  await p.evaluate(() => VV_ESP.cambiar('gerencia')); await p.evaluate(() => VV_ESP.ver('descuentos')); await p.waitForTimeout(300);
  const id = await p.evaluate(() => vvVentas.descuentos.at(-1).id); await p.click(`#dsB [data-ds="${id}"][data-a="Aprobado"]`); await p.waitForTimeout(150);
  ok(await p.evaluate(() => vvVentas.descuentos.at(-1).estado === 'Aprobado' && JSON.parse(localStorage.getItem('vivaldi-descuentos-v1')).at(-1).estado === 'Aprobado'), 'la gerencia aprueba y queda guardado');
  // metas
  await p.evaluate(() => VV_ESP.ver('metas')); await p.waitForTimeout(200);
  const a0 = await p.$eval('#mtB [data-meta]', i => i.dataset.meta); await p.fill(`#mtB [data-meta="${a0}"]`, '7'); await p.dispatchEvent(`#mtB [data-meta="${a0}"]`, 'change'); await p.waitForTimeout(150);
  ok(await p.evaluate(a => vvVentas.metas[a] === 7, a0), 'la gerencia fija la meta de lotes de cada asesor');
  const k = await p.$eval('#mtK', x => x.textContent); ok(/lotes esperados al cierre/.test(k) && /ventas esperadas/.test(k), 'pronóstico del mes en lotes y en soles');
  // postventa
  await p.evaluate(() => VV_ESP.ver('postventa')); await p.waitForTimeout(200); const n0 = await p.evaluate(() => vvVentas.postventa.length);
  await p.selectOption('#pvF [name=tipo]', 'Entrega del lote'); await p.fill('#pvF [name=det]', 'Quiere coordinar la entrega con hitos'); await p.fill('#pvF [name=lote]', 'Mz A · Lt 3'); await p.click('#pvF button[type=submit]'); await p.waitForTimeout(150);
  const pc = await p.evaluate(() => vvVentas.postventa.at(-1)); ok(await p.evaluate(() => vvVentas.postventa.length) === n0 + 1 && pc.estado === 'Abierto' && pc.vence > pc.f, 'postventa: abre el caso con plazo en días hábiles');
  ok(await p.$$eval('#pvF [name=cli] option', a => a.length) > 0 && await p.evaluate(() => [...document.querySelectorAll('#pvF [name=cli] option')].every(o => ['Separado', 'Vendido'].includes(CLIENTS.find(c => c.name === o.value).stage))), 'postventa: solo para quienes ya separaron o compraron');
  await p.click(`#pvB [data-pv="${pc.id}"]`); await p.waitForTimeout(100); await p.click(`#pvB [data-pv="${pc.id}"]`); await p.waitForTimeout(100);
  ok(await p.evaluate(id => vvVentas.postventa.find(x => x.id === id).estado === 'Resuelto', pc.id), 'postventa: se toma y se resuelve');
  // comisiones
  await p.evaluate(() => VV_ESP.ver('comisiones')); await p.waitForTimeout(200); await p.selectOption('#rfV [name=soc]', '0'); await p.click('#rfV button[type=submit]'); await p.waitForTimeout(150);
  const cm = await p.evaluate(() => { const v = vvVentas.referidos.ventas.at(-1), cl = CLIENTS.find(c => c.name === v.cli); return [document.querySelector('#rfB tr').textContent, cl.budget, cl.proj]; });
  ok(/3 %/.test(cm[0]) && /Por pagar/.test(cm[0]), 'comisión del broker por lote: 3 % del precio, por pagar');
  await p.click('#rfB [data-rf]'); await p.waitForTimeout(150); ok(/Pagada/.test(await p.$eval('#rfB tr', r => r.textContent)), 'la gerencia marca la comisión como pagada');
  // inicio
  await p.evaluate(() => VV_ESP.ver('inicio')); await p.waitForTimeout(200); ok(/Venta de lotes/.test(await p.$eval('#vtIni', x => x.textContent)), 'el inicio muestra lo pendiente de la venta de lotes');
  if (fs.existsSync(AXE)) { await p.addScriptTag({content: fs.readFileSync(AXE, 'utf8')});
    for (const s of ['metas', 'descuentos', 'postventa', 'comisiones']) { await p.evaluate(x => VV_ESP.ver(x), s); await p.waitForTimeout(150);
      const ax = await p.evaluate(async x => (await axe.run({include: [['#' + x]]}, {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length), s); ok(ax.length === 0, `accesibilidad de ${s}: ` + (ax.join(', ') || 'sin problemas')); } }
  await p.setViewportSize({width: 390, height: 844}); for (const s of ['metas', 'descuentos', 'postventa', 'comisiones']) { await p.evaluate(x => VV_ESP.ver(x), s); await p.waitForTimeout(150); }
  ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, 'en celular no se desborda');
  ok(errs.length === 0, 'sin errores: ' + errs.join(' | ')); await b.close(); })();
