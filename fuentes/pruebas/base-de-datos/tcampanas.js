// Campañas: inversión por campaña con costo por interesado y por cierre; cada pieza de contenido vinculada a su campaña y su enlace con QR.
const {chromium} = require('playwright');
const H = process.argv[2] || '/home/user/VIVALDI/entregables/software/planicie-herramienta-final.html';
const ok = (c, m) => console.log((c ? 'OK   ' : 'FAIL ') + m);
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}}); await c.route(/^https?:/, r => r.abort());
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept('evento-diciembre'));
  await p.goto('file://' + H + '?espacio=gerencia'); await p.waitForTimeout(1500); await p.evaluate(() => vivaldiDemo.load()); await p.waitForTimeout(1500);
  // pieza de ejemplo con su campaña y resultados
  await p.evaluate(() => VV_ESP.ver('contenido')); await p.waitForTimeout(200);
  const fila = await p.evaluate(() => [...document.querySelectorAll('#ctB tr')].map(t => t.textContent).find(t => /dron/.test(t)) || '');
  ok(/Campaña preventa-planicie/.test(fila) && /2 interesados/.test(fila), 'la pieza muestra su campaña y cuántos interesados trajo: ' + fila.replace(/\s+/g, ' ').slice(0, 120));
  // nueva pieza con campaña
  await p.fill('#ctF [name=tema]', 'Atardecer en el proyecto'); await p.fill('#ctF [name=camp]', 'Lotes Frente al Mar'); await p.click('#ctF button[type=submit]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => vvVentas.contenido.some(x => x.tema === 'Atardecer en el proyecto' && x.camp === 'lotes-frente-al-mar')), 'la campaña de la pieza se guarda con el mismo formato de los enlaces');
  // asignar campaña a una pieza sin campaña
  const sin = await p.evaluate(() => (vvVentas.contenido.find(x => !x.camp) || {}).id);
  await p.click(`[data-ctc="${sin}"]`); await p.waitForTimeout(150);
  ok(await p.evaluate(id => vvVentas.contenido.find(x => x.id === id).camp === 'evento-diciembre', sin), 'una pieza sin campaña se puede vincular a una');
  // enlace con QR desde la pieza
  const pid = await p.evaluate(() => vvVentas.contenido.find(x => x.camp === 'preventa-planicie').id);
  await p.click(`[data-ctl="${pid}"]`); await p.waitForTimeout(400);
  ok(await p.evaluate(() => VV_ESP.vista === 'marketing' && document.getElementById('mkCamp').value === 'preventa-planicie' && document.getElementById('mkCan').value === 'instagram' && /utm_campaign=preventa-planicie/.test(document.getElementById('mkUrl').textContent)), 'el enlace con QR de la pieza sale con su campaña y su red');
  // inversión por campaña
  const tabla = await p.textContent('#mkCp'); ok(/preventa-planicie/.test(tabla) && /Piezas/.test(tabla), 'la tabla de campañas lista la campaña y sus piezas');
  await p.fill('[data-cinv="preventa-planicie"]', '600'); await p.dispatchEvent('[data-cinv="preventa-planicie"]', 'change'); await p.waitForTimeout(200);
  const cel = await p.evaluate(() => { const tr = [...document.querySelectorAll('#mkCp tbody tr')].find(t => /preventa-planicie/.test(t.textContent)); return [...tr.children].map(td => td.textContent.trim()); });
  const n = +cel[2], esperado = 'S/ ' + Math.round(600 / n).toLocaleString('es-PE');
  ok(n > 0 && cel[7] === esperado, `costo por interesado de la campaña: 600 entre ${n} = ${cel[7]}`);
  const mk = await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-marketing-v1')));
  const mes = await p.evaluate(() => document.getElementById('mkMes').value);
  ok(mk['camp-' + mes] && mk['camp-' + mes]['preventa-planicie'] === 600, 'la inversión de la campaña se guarda aparte por mes');
  ok(!mk[mes] || !('preventa-planicie' in mk[mes]), 'y no se suma dos veces con la inversión por canal');
  ok(!errs.length, 'sin errores de página ' + errs.slice(0, 3).join(' | '));
  await b.close(); })();
