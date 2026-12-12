// Banco de palabras clave: vocabulario incluido, búsqueda por sinónimos, alta y edición, ocultar, CSV, Ctrl+K y consultas sin entender.
const {chromium} = require('playwright'); const fs = require('fs'); const path = require('path'); const os = require('os');
const H = process.argv[2] || '/home/user/VIVALDI/entregables/software/planicie-herramienta-final.html';
const AXE = '/tmp/claude-0/-home-user-VIVALDI/7bd92c7c-6d6a-5e61-b705-7cd0107bf55e/scratchpad/npmdl/axe/package/axe.min.js';
const ok = (c, m) => console.log((c ? 'OK   ' : 'FAIL ') + m);
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true}); await c.route(/^https?:/, r => r.abort());
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + H + '?espacio=gerencia'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => VV_ESP.grupos().flatMap(g => g[1].map(x => x[0])).includes('palabras')), 'gerencia tiene el banco en Administración');
  ok(await p.evaluate(() => { VV_ESP.cambiar('ventas'); const r = !VV_ESP.grupos().flatMap(g => g[1].map(x => x[0])).includes('palabras'); VV_ESP.cambiar('gerencia'); return r; }), 'ventas no edita el banco');
  await p.evaluate(() => VV_ESP.ver('palabras')); await p.waitForTimeout(200);
  const n0 = await p.evaluate(() => vvPalabras.todas().length); ok(n0 >= 30, 'vocabulario incluido: ' + n0 + ' términos');
  ok(await p.evaluate(() => vvPalabras.todas().every(x => VV_ESP.destinos().some(d => d.id === x.modulo))), 'cada término lleva a un módulo que existe');
  // la búsqueda entiende frases como las diría el equipo
  const casos = await p.evaluate(() => [['quiero ver quién está atrasado', 'cartera'], ['cuanto cuesta el lote', 'proforma'], ['apartar lote para un cliente', 'cobranza'], ['qué lotes hay libres', 'inventario'], ['el cpl de la campaña', 'marketing'], ['editar el reel del dron', 'contenido']]
    .map(([q, m]) => [q, (vvPalabras.buscar(q)[0] || {t: {}}).t.modulo, m]));
  casos.forEach(([q, got, m]) => ok(got === m, `«${q}» lleva a ${m} (${got})`));
  ok(await p.evaluate(() => vvPalabras.buscar('hola buenos días').length === 0), 'una frase sin relación no inventa destino');
  // probar una frase
  await p.fill('#pwT', 'quedó en pagar el viernes'); await p.waitForTimeout(100);
  ok(/Cartera y mora/.test(await p.textContent('#pwTr')), 'probar una frase muestra a dónde lleva');
  // nuevo término
  await p.click('#pwN'); await p.waitForTimeout(150);
  await p.fill('#pwF [name=termino]', 'Minuta'); await p.fill('#pwF [name=sinonimos]', 'contrato de compraventa, minuta notarial');
  await p.selectOption('#pwF [name=categoria]', 'Proyectos y gestión'); await p.selectOption('#pwF [name=modulo]', 'cobranza'); await p.fill('#pwF [name=intencion]', 'Preparar la minuta');
  await p.click('#pwOk'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => (vvPalabras.buscar('necesito el contrato de compraventa')[0] || {t: {}}).t.termino === 'Minuta'), 'el término nuevo se usa al buscar');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-palabras-v1')).some(x => x.termino === 'Minuta' && x.por)), 'se guarda con quién lo agregó');
  // duplicado
  await p.click('#pwN'); await p.waitForTimeout(150); await p.fill('#pwF [name=termino]', 'minuta'); await p.click('#pwOk'); await p.waitForTimeout(150);
  ok(!!(await p.$('.vx-dlg')), 'no deja repetir un término'); await p.keyboard.press('Escape');
  // editar un término incluido y quitar otro
  await p.click('[data-pw="ed"][data-id="base-mora"]'); await p.waitForTimeout(150); await p.fill('#pwF [name=sinonimos]', 'deuda, vencido, atrasado, debe cuotas'); await p.click('#pwOk'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => (vvPalabras.buscar('debe cuotas')[0] || {t: {}}).t.id === 'base-mora'), 'editar un término incluido');
  await p.click('[data-pw="del"][data-id="base-plusvalia"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => !vvPalabras.todas().some(x => x.id === 'base-plusvalia') && !vvPalabras.buscar('plusvalía').some(x => x.t.id === 'base-plusvalia')), 'quitar un término incluido lo oculta');
  // CSV: exportar e importar
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#pwX')]); const fx = path.join(os.tmpdir(), 'pw.csv'); await dl.saveAs(fx);
  const txt = fs.readFileSync(fx, 'utf8'); ok(/termino,sinonimos,categoria/.test(txt) && /Minuta/.test(txt), 'exporta CSV con los términos');
  const fi = path.join(os.tmpdir(), 'pw-in.csv'); fs.writeFileSync(fi, 'termino;sinonimos;categoria;intencion;modulo;respuesta\nLetra protestada;protesto | letra impaga;Finanzas;Revisar letras impagas;cartera;\nX;y;Finanzas;z;no-existe;\n');
  await p.setInputFiles('#pwI', fi); await p.waitForTimeout(300);
  ok(await p.evaluate(() => vvPalabras.todas().some(x => x.termino === 'Letra protestada' && x.sinonimos.includes('letra impaga')) && !vvPalabras.todas().some(x => x.termino === 'X')), 'importa CSV y rechaza módulos que no existen');
  // Ctrl+K usa el banco
  await p.keyboard.press('Control+k'); await p.waitForTimeout(150); await p.fill('#vvCmdIn', 'quien esta atrasado'); await p.waitForTimeout(150);
  const cmd = await p.textContent('#vvCmdList'); ok(/Sugerencias/.test(cmd) && /Cartera y mora/.test(cmd), 'Ctrl+K sugiere el módulo por sus palabras');
  await p.keyboard.press('Enter'); await p.waitForTimeout(300); ok(await p.evaluate(() => VV_ESP.vista === 'cartera'), 'Enter lleva al módulo');
  // consultas sin entender
  await p.evaluate(() => { localStorage.setItem('vivaldi-consultas-v1', JSON.stringify([{id: 'q1', q: 'habilitación urbana', sin: true, por: 'Rosa', d: new Date().toISOString()}])); VV_ESP.ver('palabras'); vvPalabras.render(); });
  ok(/habilitación urbana/.test(await p.textContent('#pwS')), 'muestra lo que no se entendió');
  await p.click('[data-pws="add"]'); await p.waitForTimeout(150); ok(await p.inputValue('#pwF [name=termino]') === 'habilitación urbana', 'agregar término desde la consulta');
  await p.selectOption('#pwF [name=modulo]', 'oferta'); await p.click('#pwOk'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('vivaldi-consultas-v1'))[0].resuelta === true), 'la consulta queda resuelta');
  // accesibilidad y celular
  await p.addScriptTag({content: fs.readFileSync(AXE, 'utf8')});
  const ax = await p.evaluate(async () => (await axe.run('#palabras', {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length)); ok(!ax.length, 'sin problemas de accesibilidad ' + ax.join(','));
  await p.click('#pwN'); await p.waitForTimeout(150);
  const ax2 = await p.evaluate(async () => (await axe.run('.vx-dlg', {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length)); ok(!ax2.length, 'la ventana sin problemas de accesibilidad ' + ax2.join(','));
  await p.keyboard.press('Escape'); await p.setViewportSize({width: 390, height: 844}); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'en celular no hay desplazamiento lateral');
  ok(!errs.length, 'sin errores de página ' + errs.slice(0, 3).join(' | '));
  await b.close(); })();
