// Buscador de clientes, ficha con DNI/correo/origen, duplicados, motivo de descarte y reparto de leads. Diseño y desarrollo: Pedrojose Andrade Paredes
const {chromium} = require('playwright'); const fs = require('fs');
const H = process.argv[2] || '/home/user/VIVALDI/entregables/software/planicie-herramienta-final.html';
const AXE = '/tmp/claude-0/-home-user-VIVALDI/7bd92c7c-6d6a-5e61-b705-7cd0107bf55e/scratchpad/npmdl/axe/package/axe.min.js';
const ok = (c, m) => console.log((c ? 'OK   ' : 'FAIL ') + m);
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}}); await c.route(/^https?:/, r => r.abort());
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + H + '?espacio=gerencia'); await p.waitForTimeout(1500); await p.evaluate(() => vivaldiDemo.load()); await p.waitForTimeout(1500);
  await p.evaluate(() => { CLIENTS.unshift({id: 'bz1', name: 'José Ñahui Pérez', phone: '+51 987 654 321', dni: '45678912', email: 'jose@correo.pe', proj: 'Lirios del Mar de Asia', stage: 'Contactado', adv: 'Rosa Quispe', src: 'TikTok', notes: 'Quiere lote esquina', created: '2026-01-02'}); crmSave(); });
  await p.evaluate(() => VV_ESP.ver('clientes')); await p.waitForTimeout(300);
  const busca = async q => { await p.fill('#crmSearch', q); await p.waitForTimeout(150); return p.$$eval('#crmList [data-id]', a => a.map(x => x.dataset.id)); };
  ok((await busca('jose nahui'))[0] === 'bz1', 'sin tildes ni eñe: «jose nahui» encuentra a José Ñahui');
  ok((await busca('perez jose'))[0] === 'bz1', 'en cualquier orden: «perez jose»');
  ok((await busca('987654321'))[0] === 'bz1' && (await busca('987 654'))[0] === 'bz1', 'por celular, con o sin espacios ni +51');
  ok((await busca('45678912'))[0] === 'bz1', 'por DNI');
  ok((await busca('jose@correo'))[0] === 'bz1' && (await busca('esquina'))[0] === 'bz1' && (await busca('tiktok lirios')).includes('bz1'), 'por correo, notas, origen y proyecto');
  await busca('jose nahui'); ok(/<mark>/.test(await p.innerHTML('#crmList [data-id="bz1"] .crm-row b')) && /DNI 45678912/.test(await p.textContent('#crmList [data-id="bz1"]')), 'resalta lo buscado y muestra DNI en la lista');
  ok(/1 de \d+ clientes/.test(await p.textContent('#crmTop .bz-n')), 'cuenta los resultados');
  await busca('zzzz cliente inexistente'); ok(await p.isVisible('[data-bz="crear"]'), 'sin resultados: ofrece registrarlo como prospecto');
  await busca('912 333 444'); await p.click('[data-bz="crear"]'); await p.waitForTimeout(300); ok(await p.inputValue('#cPhone') === '912 333 444', 'registrar desde la búsqueda llena el celular');
  await p.fill('#crmSearch', ''); await p.waitForTimeout(100);
  // filtros y orden
  await p.selectOption('#bzAdv', 'Rosa Quispe'); await p.waitForTimeout(150); ok(await p.evaluate(() => [...document.querySelectorAll('#crmList [data-id]')].every(x => CLIENTS.find(c => c.id === x.dataset.id).adv === 'Rosa Quispe')), 'filtro por asesor');
  await p.selectOption('#bzAdv', ''); await p.selectOption('#bzOrd', 'nombre'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => { const n = [...document.querySelectorAll('#crmList [data-id]')].map(x => CLIENTS.find(c => c.id === x.dataset.id).name); return n.every((x, i) => !i || n[i - 1].localeCompare(x, 'es') <= 0); }), 'ordenar por nombre');
  await p.selectOption('#bzOrd', 'next');
  // duplicados
  await p.fill('#cName', 'Otra Persona'); await p.fill('#cPhone', '987654321'); await p.waitForTimeout(400); ok(await p.isVisible('.bz-dup') && /José Ñahui/.test(await p.textContent('.bz-dup')), 'avisa si el celular ya está registrado');
  p.once('dialog', d => d.dismiss()); const n0 = await p.evaluate(() => CLIENTS.length); await p.click('#cSave'); await p.waitForTimeout(300); ok(await p.evaluate(() => CLIENTS.length) === n0, 'no guarda el duplicado si no se confirma');
  await p.evaluate(() => resetCrmForm());
  // ficha con DNI, correo y origen
  await p.fill('#cName', 'María Ledesma Vidal'); await p.fill('#cPhone', '955 111 222'); await p.fill('#cDni', '70112233'); await p.fill('#cMail', 'maria@correo.pe'); await p.selectOption('#cSrc', 'Referido');
  await p.click('#cSave'); await p.waitForTimeout(300); const m = await p.evaluate(() => CLIENTS.find(c => c.name === 'María Ledesma Vidal'));
  ok(m && m.dni === '70112233' && m.email === 'maria@correo.pe' && m.src === 'Referido', 'la ficha guarda DNI, correo y cómo se enteró');
  // motivo de descarte
  await p.click(`#crmList [data-id="${m.id}"] [data-a="edit"]`); await p.waitForTimeout(200); ok(await p.inputValue('#cDni') === '70112233', 'al editar trae DNI y correo');
  await p.selectOption('#cStage', 'Descartado'); await p.waitForTimeout(100); ok(await p.isVisible('#cMotivo'), 'al descartar pide el motivo');
  await p.click('#cSave'); await p.waitForTimeout(200); ok(await p.evaluate(id => CLIENTS.find(c => c.id === id).stage, m.id) !== 'Descartado', 'sin motivo no se descarta');
  await p.selectOption('#cMotivo', 'Precio'); await p.click('#cSave'); await p.waitForTimeout(300); ok(await p.evaluate(id => { const c = CLIENTS.find(c => c.id === id); return c.stage === 'Descartado' && c.motivo === 'Precio'; }, m.id), 'guarda el descarte con su motivo');
  await p.evaluate(() => VV_ESP.ver('segmentos')); await p.waitForTimeout(300); ok(/Por qué se descartaron/.test(await p.textContent('#sgG')), 'segmentos: reporte de motivos de descarte');
  // reparto de leads sin asesor
  await p.evaluate(() => { CLIENTS.push({id: 'l1', name: 'Lead Uno', phone: '911000001', proj: 'La Planicie de Asia', stage: 'Nuevo', created: '2026-12-01'}, {id: 'l2', name: 'Lead Dos', phone: '911000002', proj: 'La Planicie de Asia', stage: 'Nuevo', created: '2026-12-01'}); crmSave(); });
  await p.evaluate(() => VV_ESP.ver('clientes')); await p.waitForTimeout(5300); ok(await p.isVisible('[data-bz="repartir"]'), 'gerencia ve «Repartir leads sin asesor»');
  await p.evaluate(() => VV_ESP.cambiar('ventas')); await p.evaluate(() => VV_ESP.ver('clientes')); await p.waitForTimeout(5300); ok(!(await p.isVisible('[data-bz="repartir"]')), 'ventas no ve el reparto de leads');
  await p.evaluate(() => VV_ESP.cambiar('gerencia')); await p.evaluate(() => VV_ESP.ver('clientes')); await p.waitForTimeout(5300);
  await p.click('[data-bz="repartir"]'); await p.waitForTimeout(300); ok(await p.evaluate(() => ['l1', 'l2'].every(id => CLIENTS.find(c => c.id === id).adv)), 'el reparto asigna asesor a cada lead libre');
  // traspaso de cartera entre asesores
  ok(await p.isVisible('[data-bz="traspasar"]'), 'gerencia ve «Traspasar cartera»');
  await p.evaluate(() => { CLIENTS.push({id: 't1', name: 'Tras Uno', phone: '911000011', proj: 'La Planicie de Asia', stage: 'Contactado', adv: 'Asesor Saliente', created: '2026-12-01'}, {id: 't2', name: 'Tras Dos', phone: '911000012', proj: 'La Planicie de Asia', stage: 'Vendido', adv: 'Asesor Saliente', created: '2026-12-01'}); crmSave(); renderCrm(); });
  await p.click('[data-bz="traspasar"]'); await p.waitForTimeout(150); await p.selectOption('#bzDe', 'Asesor Saliente'); await p.waitForTimeout(100);
  ok(/Traspasar 1 clientes/.test(await p.textContent('[data-bz="hacerTras"]')), 'cuenta solo los clientes en seguimiento');
  const dest = await p.evaluate(() => [...document.querySelectorAll('#bzA option')].map(o => o.value).find(v => v !== '*')); await p.selectOption('#bzA', dest);
  p.once('dialog', d => d.accept()); await p.click('[data-bz="hacerTras"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(d => { const a = CLIENTS.find(c => c.id === 't1'), b = CLIENTS.find(c => c.id === 't2'); return a.adv === d && b.adv === 'Asesor Saliente' && /Traspasado de Asesor Saliente/.test(a.hist.slice(-1)[0].t); }, dest), 'traspasa la cartera activa y lo deja en el historial');
  // buscador general
  await p.keyboard.press('Control+k'); await p.waitForTimeout(200); await p.fill('#vvCmdIn', 'nahui'); await p.waitForTimeout(200);
  ok(/José Ñahui Pérez/.test(await p.textContent('#vvCmdList')) && /<mark>/.test(await p.innerHTML('#vvCmdList')), 'buscador general (Ctrl+K): encuentra sin tildes y resalta'); await p.keyboard.press('Escape');
  if (fs.existsSync(AXE)) { await p.addScriptTag({content: fs.readFileSync(AXE, 'utf8')}); await p.evaluate(() => VV_ESP.ver('clientes'));
    const ax = await p.evaluate(async () => (await axe.run({include: [['#clientes']]}, {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length)); ok(!ax.length, 'accesibilidad de Mis clientes: ' + (ax.join(', ') || 'sin problemas')); }
  ok(errs.length === 0, 'sin errores: ' + errs.join(' | ')); await b.close(); })();
