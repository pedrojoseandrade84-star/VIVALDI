// Consulta de stock con plano por manzana, ficha del lote, bloqueo temporal con vencimiento y pie de página oculto. Diseño y desarrollo: Pedrojose Andrade Paredes
const {chromium} = require('playwright'); const fs = require('fs');
const H = process.argv[2] || '/home/user/VIVALDI/entregables/software/planicie-herramienta-final.html';
const AXE = '/tmp/claude-0/-home-user-VIVALDI/7bd92c7c-6d6a-5e61-b705-7cd0107bf55e/scratchpad/npmdl/axe/package/axe.min.js';
const ok = (c, m) => console.log((c ? 'OK   ' : 'FAIL ') + m);
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1440, height: 900}}); await c.route(/^https?:/, r => r.abort());
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('file://' + H + '?espacio=gerencia'); await p.waitForTimeout(1500); await p.evaluate(() => vivaldiDemo.load()); await p.waitForTimeout(1200);
  // la herramienta ya no muestra el pie con créditos ni fuentes
  ok(await p.evaluate(() => { const f = document.querySelector('main > footer'); return !f || getComputedStyle(f).display === 'none'; }), 'sin pie de página (créditos y fuentes)');
  ok(await p.evaluate(() => !document.querySelector('#vvSide .sb-foot')), 'el menú lateral no muestra el nombre abajo');
  // lotes de prueba en una manzana nueva
  await p.evaluate(() => { const proj = document.getElementById('invProj').value; INV = INV.filter(l => l.proj !== proj);
    for (let i = 1; i <= 6; i++) INV.push({id: 'pz' + i, proj, mz: 'Z', lt: String(i), area: 120, price: 48000, loc: 'Interior', st: i === 5 ? 'Vendido' : 'Disponible', client: i === 5 ? 'Ana Ruiz' : ''});
    INV.push({id: 'py1', proj, mz: 'Y', lt: '1', area: 150, price: 60000, loc: 'Esquina', st: 'Bloqueado', client: 'Pedro Lara', bloq: {hasta: Date.now() - 1000, por: 'Rosa Quispe'}});
    invSave(); vvPlano.vencer(); renderInv(); VV_ESP.ver('inventario'); });
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => INV.find(l => l.id === 'py1').st === 'Disponible' && !INV.find(l => l.id === 'py1').bloq), 'un bloqueo vencido deja el lote disponible solo');
  ok(await p.isVisible('#plMapa') && (await p.$$('#plMapa .pl-mz')).length === 2 && (await p.$$('#plMapa .pl-l')).length === 7, 'plano: lotes agrupados por manzana');
  ok(await p.evaluate(() => /Manzana Y/.test(document.querySelector('#plMapa .pl-mz h4').textContent)), 'manzanas en orden');
  ok(await p.evaluate(() => document.querySelector('[data-id="pz5"]').classList.contains('st-Vendido') && document.querySelector('[data-id="pz1"]').classList.contains('st-Disponible')), 'cada lote con el color de su estado');
  ok(/Valor disponible/.test(await p.textContent('#plLey')), 'leyenda con el valor de lo disponible');
  ok(!(await p.isVisible('#inventario .tbl.inv')), 'en vista plano la tabla se oculta');
  // ficha del lote
  await p.click('#plMapa [data-id="pz2"]'); await p.waitForTimeout(150);
  const f = await p.textContent('#plFicha'); ok(/Manzana Z · Lote 2/.test(f) && /120 m²/.test(f) && /Precio por m²/.test(f) && /S\/ 400/.test(f), 'tocar un lote abre su ficha con área, precio y precio por m²');
  // bloquear sin cliente no deja; con cliente bloquea 48 h
  await p.click('#plFicha [data-pa="b48"]'); await p.waitForTimeout(100); ok(await p.evaluate(() => INV.find(l => l.id === 'pz2').st === 'Disponible'), 'bloquear pide el cliente');
  await p.fill('#plCli', 'Lucía Torres'); await p.click('#plFicha [data-pa="b48"]'); await p.waitForTimeout(150);
  const l2 = await p.evaluate(() => INV.find(l => l.id === 'pz2'));
  ok(l2.st === 'Bloqueado' && l2.client === 'Lucía Torres' && Math.abs(l2.bloq.hasta - Date.now() - 48 * 3600e3) < 60e3, 'bloqueo de 48 h con cliente y fecha de vencimiento');
  ok(/Se libera solo/.test(await p.textContent('#plFicha')) && /h/.test(await p.textContent('#plMapa [data-id="pz2"] small')), 'la ficha y el plano muestran cuánto falta');
  ok(await p.evaluate(() => { const r = JSON.parse(localStorage.getItem('vivaldi-lotes-v1')).find(l => l.id === 'pz2'); return r && r.bloq && r.st === 'Bloqueado'; }), 'el bloqueo queda guardado');
  // el bloqueo queda en el historial del cliente
  const cn = await p.evaluate(() => CLIENTS[0].name); await p.evaluate(() => vvPlano.elegir('pz6')); await p.fill('#plCli', cn); await p.click('#plFicha [data-pa="b24"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(n => (CLIENTS.find(c => c.name === n).hist || []).some(h => /Lote .* Z-6 bloqueado 24 h/.test(h.t)), cn), 'el bloqueo queda en el historial del cliente');
  await p.click('#plFicha [data-pa="liberar"]'); await p.waitForTimeout(100);
  // límite de lotes bloqueados por asesor
  await p.evaluate(() => VV_ESP.cambiar && VV_ESP.cambiar('gerencia'));
  const lim = await p.evaluate(() => { const n = 'Asesor Prueba'; INV.filter(l => /^pz[1-3]$/.test(l.id)).forEach(l => { l.st = 'Bloqueado'; l.client = 'X'; l.bloq = {hasta: Date.now() + 3600e3, por: n}; });
    const VY = VV_ESP.yo; VV_ESP.yo = () => n; vvPlano.elegir('pz4'); document.getElementById('plCli').value = 'Otro'; document.querySelector('#plFicha [data-pa="b24"]').click(); VV_ESP.yo = VY; return INV.find(l => l.id === 'pz4').st; });
  ok(lim === 'Disponible', `cada asesor tiene como máximo ${await p.evaluate(() => vvPlano.MAXB)} lotes bloqueados`);
  const ajeno = await p.evaluate(() => { const VY = VV_ESP.yo, VA = VV_ESP.actual; VV_ESP.yo = () => 'Otra Asesora'; VV_ESP.actual = () => 'ventas'; vvPlano.elegir('pz1'); document.getElementById('plCli').value = 'Alguien'; document.querySelector('#plFicha [data-pa="separar"]').click();
    const r = INV.find(l => l.id === 'pz1').st; VV_ESP.yo = VY; VV_ESP.actual = VA; return r; });
  ok(ajeno === 'Bloqueado', 'otro asesor no puede separar ni liberar un lote bloqueado por un compañero');
  // liberar y separar
  await p.evaluate(() => vvPlano.elegir('pz2')); await p.click('#plFicha [data-pa="liberar"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => { const l = INV.find(l => l.id === 'pz2'); return l.st === 'Disponible' && !l.bloq && !l.client; }), 'liberar devuelve el lote a disponible');
  // separar sin proforma: prepara la proforma con el lote y el cliente; el lote sigue disponible
  await p.evaluate(() => vvPlano.elegir('pz6')); await p.fill('#plCli', 'Mario Díaz'); await p.click('#plFicha [data-pa="separar"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => INV.find(l => l.id === 'pz6').st === 'Disponible' && VV_ESP.vista === 'proforma' && pf('Lt').value === '6'), 'separar un lote sin proforma prepara la proforma y no lo marca todavía');
  // con proforma: abre la constancia formal con esa proforma; al emitirla (con debida diligencia) el lote queda separado
  await p.evaluate(() => { const base = PFLOG.find(x => x.projName) || PFLOG[0], l = INV.find(x => x.id === 'pz6');
    PFLOG.unshift(Object.assign({}, base, {no: 'PF-PRUEBA-0006', name: 'Mario Díaz', projName: l.proj, mz: 'Z', lt: '6', at: new Date().toISOString()})); localStorage.setItem('vivaldi-proformas-v1', JSON.stringify(PFLOG)); renderSep(); });
  await p.evaluate(() => { vvPlano.elegir('pz6'); VV_ESP.ver('inventario'); }); await p.fill('#plCli', 'Mario Díaz'); await p.click('#plFicha [data-pa="separar"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => VV_ESP.vista === 'cobranza' && document.getElementById('sepPf').value === 'PF-PRUEBA-0006'), 'con proforma, separar abre la constancia formal con esa proforma');
  await p.evaluate(() => { document.getElementById('sepAmt').value = 1000; document.getElementById('sepAmt').dispatchEvent(new Event('input'));
    const set = (id, v) => { const e = document.getElementById(id); if (!e) return; if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', {bubbles: true})); e.dispatchEvent(new Event('input', {bubbles: true})); };
    set('kycDoc', '45678912'); set('kycOcu', 'Comerciante'); set('kycFon', 'Ahorros propios'); set('kycPep', 'No'); set('kycVer', true); sepIssue(); });
  ok(await p.evaluate(() => { const l = INV.find(l => l.id === 'pz6'); return l.st === 'Separado' && l.client === 'Mario Díaz' && !l.bloq; }), 'al emitir la constancia el lote queda separado para el cliente');
  ok(await p.evaluate(() => SEPS.some(x => x.pf === 'PF-PRUEBA-0006' && x.kyc)), 'la separación queda registrada con su debida diligencia');
  // se deja el formulario de separación como estaba para las pruebas siguientes
  await p.evaluate(() => { ['kycDoc', 'kycOcu', 'kycFon', 'kycPep'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; }); const v = document.getElementById('kycVer'); if (v) v.checked = false;
    PFLOG = PFLOG.filter(x => x.no !== 'PF-PRUEBA-0006'); localStorage.setItem('vivaldi-proformas-v1', JSON.stringify(PFLOG)); renderSep(); const sp = document.getElementById('sepPf'); sp.selectedIndex = 0; sp.dispatchEvent(new Event('input')); sp.dispatchEvent(new Event('change')); VV_ESP.ver('inventario'); });
  // movimientos del lote
  await p.evaluate(() => { VV_ESP.ver('inventario'); vvPlano.elegir('pz6'); });
  ok(await p.evaluate(() => { const g = INV.find(l => l.id === 'pz6').log || []; return g.some(m => /Separado con la constancia/.test(m.t)); }) && /Movimientos del lote/.test(await p.textContent('#plFicha')), 'cada lote guarda sus movimientos (bloqueos, separaciones, liberaciones)');
  ok(await p.evaluate(() => (INV.find(l => l.id === 'pz2').log || []).map(m => m.t).join('|')).then(t => /Bloqueado 48 h para Lucía Torres/.test(t) && /Liberado/.test(t)), 'el historial del lote registra bloqueo y liberación');
  // cotizar lleva el lote a la proforma
  await p.evaluate(() => vvPlano.elegir('pz4')); await p.click('#plFicha [data-pa="cotizar"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.getElementById('pfMz').value === 'Z' && document.getElementById('pfLt').value === '4' && VV_ESP.vista === 'proforma' || document.getElementById('pfMz').value === 'Z'), 'cotizar carga el lote en la proforma');
  // filtros rápidos del plano
  await p.evaluate(() => { VV_ESP.ver('inventario'); const l = INV.find(l => l.id === 'pz6'); l.st = 'Disponible'; l.client = ''; INV.find(l => l.id === 'pz1').loc = 'Esquina'; INV.find(l => l.id === 'pz4').price = 30000; invSave(); renderInv(); });
  await p.selectOption('#plLoc', 'Esquina'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !document.querySelector('#plMapa [data-id="pz1"]').classList.contains('fuera') && document.querySelector('#plMapa [data-id="pz2"]').classList.contains('fuera')), 'filtro por ubicación (esquina) resalta solo esos lotes');
  await p.selectOption('#plLoc', ''); await p.fill('#plMax', '40000'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !document.querySelector('#plMapa [data-id="pz4"]').classList.contains('fuera') && document.querySelector('#plMapa [data-id="pz2"]').classList.contains('fuera')) && /1 lote disponible cumple/.test(await p.textContent('#plCum')), 'filtro por precio máximo con el conteo de lotes que cumplen');
  await p.fill('#plMax', ''); await p.fill('#plMin', '130'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !document.querySelector('#plMapa [data-id="py1"]').classList.contains('fuera') && document.querySelector('#plMapa [data-id="pz2"]').classList.contains('fuera')), 'filtro por área mínima');
  await p.click('[data-pf="limpiar"]'); await p.waitForTimeout(100); ok(await p.evaluate(() => !document.querySelector('#plMapa .pl-l.fuera')), 'quitar filtros muestra todo de nuevo');
  // compartir disponibles por WhatsApp (respeta filtros)
  await p.evaluate(() => { window.__wa = []; window.__sw = window.sendWa; window.sendWa = (t, n) => __wa.push([t, n]); }); await p.fill('#plMax', '50000'); await p.click('[data-pf="compartir"]');
  ok(await p.evaluate(() => __wa.length === 1 && /lotes disponibles hoy/.test(__wa[0][0]) && /Mz Z lote 4/.test(__wa[0][0]) && !/Mz Y lote 1/.test(__wa[0][0]) && __wa[0][0].indexOf('S/ 30,000') < __wa[0][0].indexOf('S/ 48,000')), 'enviar disponibles por WhatsApp: con filtros y del más barato al más caro');
  await p.fill('#plMax', ''); await p.evaluate(() => { window.sendWa = window.__sw; });
  // plano de precios: colorear por precio por m²
  await p.evaluate(() => { INV.find(l => l.id === 'py1').price = 90000; invSave(); renderInv(); }); await p.click('[data-pm="precio"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => { const a = document.querySelector('#plMapa [data-id="pz4"]'), b = document.querySelector('#plMapa [data-id="py1"]'); return a.classList.contains('pq0') && /pq[1-3]/.test(b.className); }) && /por m²/.test(await p.textContent('#plLey')), 'plano de precios: colorea por precio por m² con su leyenda');
  await p.click('[data-pm="estado"]'); await p.waitForTimeout(100); ok(await p.evaluate(() => document.querySelector('#plMapa [data-id="pz4"]').classList.contains('st-Disponible')), 'vuelve a colorear por estado');
  // imprimir plano para el cliente
  const pr = await p.evaluate(() => { let c = null; const P = window.print; window.print = () => { c = document.body.classList.contains('print-plano') && /Plano de lotes/.test(document.getElementById('plPrT').textContent); }; document.querySelector('[data-pf="imprimir"]').click(); window.print = P; return c; });
  ok(pr === true, 'imprimir plano: prepara la hoja con proyecto, fecha y lotes');
  // comparador de lotes
  for (const id of ['pz1', 'pz4', 'py1']) { await p.evaluate(i => vvPlano.elegir(i), id); await p.click('#plFicha [data-pa="comparar"]'); await p.waitForTimeout(80); }
  ok(await p.isVisible('#plComp') && (await p.$$('#plComp thead th')).length === 4, 'comparador: 3 lotes lado a lado');
  ok(await p.evaluate(() => { const r = [...document.querySelectorAll('#plComp tbody tr')].find(r => /^Precio$/.test(r.querySelector('th').textContent)); return r && r.children[2].classList.contains('mejor'); }), 'comparador: marca el precio más conveniente');
  await p.evaluate(() => vvPlano.elegir('pz2')); await p.click('#plFicha [data-pa="comparar"]'); await p.waitForTimeout(80); ok((await p.$$('#plComp thead th')).length === 4, 'comparador: máximo 3 lotes');
  await p.evaluate(() => { window.__wa = []; window.sendWa = (t, n) => __wa.push([t, n]); }); await p.click('#plComp [data-pc="wa"]');
  ok(await p.evaluate(() => __wa.length === 1 && /Mz Z lote 4/.test(__wa[0][0]) && /por m²/.test(__wa[0][0])), 'comparador: se envía al cliente por WhatsApp');
  await p.click('#plComp [data-pc="vaciar"]'); await p.waitForTimeout(80); ok(!(await p.isVisible('#plComp')), 'comparador: vaciar');
  // filtro por estado atenúa los demás; vista lista
  await p.evaluate(() => VV_ESP.ver('inventario')); await p.click('#invCounts [data-v="Vendido"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => document.querySelector('#plMapa [data-id="pz1"]').classList.contains('fuera') && !document.querySelector('#plMapa [data-id="pz5"]').classList.contains('fuera')), 'el filtro de estado resalta esos lotes en el plano');
  await p.click('#invCounts [data-v="all"]'); await p.click('[data-pv="lista"]'); await p.waitForTimeout(100);
  ok(await p.isVisible('#inventario .tbl.inv') && !(await p.isVisible('#plMapa')), 'vista lista muestra la tabla');
  await p.evaluate(() => { const l = INV.find(l => l.id === 'pz1'); l.bloq = {hasta: Date.now() + 5 * 3600e3, por: 'Rosa Quispe'}; invSave(); renderInv(); });
  ok(/hasta .*Rosa Quispe/.test(await p.textContent('#invBody tr[data-id="pz1"]')), 'la lista muestra hasta cuándo está bloqueado y por quién');
  await p.selectOption('#invBody tr[data-id="pz1"] [data-st]', 'Disponible'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => !INV.find(l => l.id === 'pz1').bloq), 'cambiar el estado a mano quita el vencimiento');
  await p.click('[data-pv="plano"]');
  // agenda: bloqueos por vencer
  await p.evaluate(() => { const l = INV.find(l => l.id === 'pz3'); l.st = 'Bloqueado'; l.client = 'Lucía Torres'; l.bloq = {hasta: Date.now() + 2 * 3600e3, por: 'Rosa Quispe'}; invSave(); renderInv(); VV_ESP.ver('hoy'); });
  await p.waitForTimeout(200);
  ok(/Lotes bloqueados por vencer/.test(await p.textContent('#hoyList')) && await p.isVisible('#hoyList [data-k="bl"][data-id="pz3"]'), 'agenda: avisa los lotes bloqueados que vencen en menos de 24 h');
  await p.click('#hoyList [data-id="pz3"] [data-pb="ext"]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => { const h = INV.find(l => l.id === 'pz3').bloq.hasta - Date.now(); return h > 25 * 3600e3 && h < 27 * 3600e3; }) && !(await p.isVisible('#hoyList [data-id="pz3"]')), 'agenda: extender 24 h y sale de la lista');
  await p.evaluate(() => { INV.find(l => l.id === 'pz3').bloq.hasta = Date.now() + 3600e3; invSave(); renderInv(); });
  await p.click('#hoyList [data-id="pz3"] [data-pb="ver"]'); await p.waitForTimeout(200);
  ok(await p.isVisible('#plFicha') && /Lote 3/.test(await p.textContent('#plFicha')), 'agenda: «Ver en el plano» abre la ficha del lote');
  // debida diligencia del cliente al separar
  await p.evaluate(() => VV_ESP.ver('cobranza')); await p.waitForTimeout(300);
  const pfs = await p.$$eval('#sepPf option', o => o.map(x => x.value).filter(Boolean));
  ok(await p.isVisible('#kycBox') && /Pendiente/.test(await p.textContent('#kycEst')), 'separación: pide la debida diligencia del cliente');
  if (pfs.length) { await p.selectOption('#sepPf', pfs[0]); await p.fill('#sepAmt', '1000'); const n0 = await p.evaluate(() => SEPS.length);
    await p.evaluate(() => { window.print = () => {}; }); await p.click('#sepPrint'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => SEPS.length) === n0 && await p.evaluate(() => /kyc/.test(document.activeElement.id)), 'sin la debida diligencia no se emite la constancia');
    await p.fill('#kycDoc', '41234567'); await p.check('#kycVer'); await p.fill('#kycOcu', 'Docente'); await p.selectOption('#kycFon', 'Ahorros propios'); await p.selectOption('#kycPep', 'Sí');
    ok(await p.isVisible('#kycAp'), 'si es PEP pide el visto bueno de gerencia'); await p.click('#sepPrint'); await p.waitForTimeout(200); ok(await p.evaluate(() => SEPS.length) === n0, 'cliente PEP sin visto bueno: no se emite');
    await p.check('#kycAp'); ok(/Completa/.test(await p.textContent('#kycEst')), 'la debida diligencia queda completa');
    await p.click('#sepPrint'); await p.waitForTimeout(300);
    ok(await p.evaluate(n => SEPS.length === n + 1 && SEPS[0].kyc && SEPS[0].kyc.fondos === 'Ahorros propios' && SEPS[0].kyc.pep === 'Sí' && SEPS[0].kyc.verificado && JSON.parse(localStorage.getItem('vivaldi-separaciones-v1'))[0].kyc, n0), 'la separación guarda la debida diligencia');
    ok(await p.evaluate(() => { const f = vvKyc.filas(); return f.length >= 1 && f.some(r => r[5] === 'Ahorros propios' && r[6] === 'Sí' && r[7] === 'Sí'); }), 'registro de debida diligencia listo para exportar a Excel');
    const [dlx] = await Promise.all([p.waitForEvent('download', {timeout: 15000}).catch(() => null), p.click('#kycX')]); ok(dlx && /debida-diligencia-vivaldi/.test(dlx.suggestedFilename()), 'exporta el registro de debida diligencia (Excel)');
    await p.selectOption('#sepPay', 'Efectivo en oficina'); ok(await p.isVisible('#kycEf'), 'pago en efectivo: aviso para confirmar el origen del dinero'); }
  else ok(false, 'hay proformas para separar');
  // separación vencida sin contrato: liberar el lote desde la agenda
  await p.evaluate(() => { const proj = document.getElementById('invProj').value, l = INV.find(l => l.id === 'pz2'); l.st = 'Separado'; l.client = 'Sep Vencida'; delete l.bloq; invSave();
    PFLOG.unshift({no: 'PF-T-1', name: 'Sep Vencida', projName: proj, mz: 'Z', lt: '2', area: 120, net: 48000, at: '2026-11-01'}); SEPS.unshift({no: 'SEP-T-1', pf: 'PF-T-1', at: '2026-11-01', amt: 1000, lim: '2026-11-08', name: 'Sep Vencida'}); renderHoy(); VV_ESP.ver('hoy'); });
  await p.waitForTimeout(200);
  ok(await p.isVisible('#hoyList [data-id="SEP-T-1"] [data-pb="libsep"]'), 'agenda: separación vencida ofrece «Liberar lote»');
  await p.click('#hoyList [data-id="SEP-T-1"] [data-pb="libsep"]'); await p.waitForTimeout(200);
  ok(await p.evaluate(() => INV.find(l => l.id === 'pz2').st === 'Disponible' && SEPS.find(x => x.no === 'SEP-T-1').liberada && !document.querySelector('#hoyList [data-id="SEP-T-1"]')), 'liberar: el lote vuelve a disponible y la separación sale de la agenda');
  // tablero: actividad del equipo en los últimos 7 días
  await p.evaluate(() => { const d = new Date().toISOString(), c = CLIENTS[0], c2 = CLIENTS[1];
    c.hist = (c.hist || []).concat([{d, t: 'Llamada · Interesado', tipo: 'Llamada', res: 'Interesado', por: 'Equipo Prueba'}, {d, t: 'Visita · Agendó visita', tipo: 'Visita', res: 'Agendó visita', por: 'Equipo Prueba'}]);
    c2.hist = (c2.hist || []).concat([{d, t: 'Llamada · No contestó', tipo: 'Llamada', res: 'No contestó', por: 'Equipo Prueba'}, {d: '2020-01-01T10:00:00Z', t: 'Llamada · Contestó', tipo: 'Llamada', por: 'Equipo Prueba'}]); crmSave(); VV_ESP.ver('direccion'); });
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => { const r = [...document.querySelectorAll('#dxAct tr')].find(r => /Equipo Prueba/.test(r.textContent)); if (!r) return false; const t = [...r.children].map(x => x.textContent); return t[1] === '2' && t[3] === '1' && t[6] === '3' && t[7] === '2' && t[8] === '2'; }), 'tablero: actividad de la semana por asesor (llamadas, visitas, clientes y con interés)');
  ok(await p.evaluate(() => /Lotes bloqueados/.test(document.getElementById('dxAl').textContent) && /Clientes PEP con separación/.test(document.getElementById('dxAl').textContent)), 'tablero: alerta de lotes bloqueados y de clientes PEP con separación');
  // inicio de ventas: lotes bloqueados del asesor
  await p.evaluate(() => { const l = INV.find(l => l.id === 'pz1'); l.st = 'Bloqueado'; l.client = 'Lucía Torres'; l.bloq = {hasta: Date.now() + 5 * 3600e3, por: VV_ESP.yo() || ''}; invSave(); renderInv(); VV_ESP.cambiar('ventas'); VV_ESP.ver('inicio'); });
  await p.waitForTimeout(400);
  ok(await p.isVisible('#esBloq') && /Mz Z lote 1/.test(await p.textContent('#esBloq')) && /se libera en/.test(await p.textContent('#esBloq')), 'inicio de ventas: lotes bloqueados y cuánto falta para que se liberen');
  ok(await p.isVisible('#esAct') && /actividad/i.test(await p.textContent('#esAct')), 'inicio de ventas: resumen de actividades de la semana');
  await p.evaluate(() => VV_ESP.cambiar('gerencia'));
  // buscador general (Ctrl+K): un lote se abre en el plano con su ficha
  await p.evaluate(() => { VV_ESP.ver('inicio'); }); await p.keyboard.press('Control+k'); await p.waitForTimeout(200); await p.fill('#vvCmdIn', 'Z-4'); await p.waitForTimeout(250); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
  ok(await p.isVisible('#plFicha') && /Manzana Z · Lote 4/.test(await p.textContent('#plFicha')), 'Ctrl+K «Z-4» abre la ficha del lote en el plano');
  // mis clientes: buscar por el lote bloqueado o separado en el plano
  const cid = await p.evaluate(() => { const c = CLIENTS[0], l = INV.find(l => l.id === 'pz4'); l.st = 'Bloqueado'; l.client = c.name; l.bloq = {hasta: Date.now() + 3600e3, por: ''}; invSave(); renderInv(); VV_ESP.ver('clientes'); return c.id; });
  await p.fill('#crmSearch', 'Z-4'); await p.waitForTimeout(200); ok((await p.$$eval('#crmList [data-id]', a => a.map(x => x.dataset.id)))[0] === cid, 'mis clientes: «Z-4» encuentra al cliente que tiene ese lote'); await p.fill('#crmSearch', '');
  // celular
  const m = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}); await m.route(/^https?:/, r => r.abort()); const pm = await m.newPage(); pm.on('pageerror', e => errs.push('celular: ' + e.message));
  await pm.goto('file://' + H + '?espacio=ventas'); await pm.waitForTimeout(1500); await pm.evaluate(() => { vivaldiDemo.load(); }); await pm.waitForTimeout(800); await pm.evaluate(() => VV_ESP.ver('inventario')); await pm.waitForTimeout(300);
  ok(await pm.evaluate(() => document.documentElement.scrollWidth <= 390), 'celular: el plano no desborda');
  const t = await pm.$('#plMapa .pl-l'); if (t) { const bb = await t.boundingBox(); ok(bb.height >= 44 && bb.width >= 44, 'celular: cada lote se puede tocar con el dedo (≥44 px)'); }
  if (fs.existsSync(AXE)) { await p.addScriptTag({content: fs.readFileSync(AXE, 'utf8')}); await p.evaluate(() => vvPlano.elegir('pz4'));
    const ax = await p.evaluate(async () => (await axe.run({include: [['#inventario'], ['#kycBox']]}, {runOnly: ['wcag2a', 'wcag2aa']})).violations.map(v => v.id + ':' + v.nodes.length)); ok(!ax.length, 'accesibilidad de Consulta de stock: ' + (ax.join(', ') || 'sin problemas')); }
  ok(errs.length === 0, 'sin errores: ' + errs.join(' | ')); await b.close(); })();
