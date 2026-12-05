// CRM de presentación en un solo archivo: se copia solo a otra carpeta y todo abre desde ahí (web, portal, proyectos, 3D, simulador).
// Uso: node tpaquete.js [ruta del paquete]   ·   Diseño y desarrollo: Pedrojose Andrade Paredes
const {chromium} = require('playwright'); const fs = require('fs'), os = require('os'), path = require('path');
const ORIG = process.argv[2] && /presentacion/.test(process.argv[2]) ? process.argv[2] : path.join(__dirname, '../../../entregables/software/CRM-Vivaldi-presentacion.html');
const ok = (c, m) => console.log((c ? 'OK   ' : 'FAIL ') + m);
if (!fs.existsSync(ORIG)) { console.log('FAIL falta el paquete: python3 fuentes/paquete/paquete.py'); process.exit(0); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vvpaq-')), F = path.join(dir, 'CRM.html'); fs.copyFileSync(ORIG, F);
(async () => { const b = await chromium.launch(); const c = await b.newContext({viewport: {width: 1366, height: 820}}); await c.route(/^https?:/, r => r.abort());
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const t0 = Date.now(); await p.goto('file://' + F + '?espacio=ventas'); await p.waitForFunction(() => window.vvPaquete && window.VV_ESP, null, {timeout: 60000});
  ok(Date.now() - t0 < 15000, `el CRM abre en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await p.evaluate(() => window.vivaldiDemo && vivaldiDemo.load()); await p.waitForTimeout(800);
  const pags = await p.evaluate(() => vvPaquete.paginas); ok(pags.length >= 17, `${pags.length} páginas dentro del archivo`);
  // el marco del visor es de otro origen (blob): se lee con el marco de Playwright
  const marco = async () => { const u = await p.evaluate(() => document.querySelector('#pkV iframe').src); return p.frames().find(f => f.url() === u.split('#')[0] || f.url() === u); };
  const esperar = async (cond, ms) => { const t = Date.now() + ms; while (Date.now() < t) { const f = await marco(); if (f) { try { if (await f.evaluate(cond)) return f; } catch (e) {} } await p.waitForTimeout(300); } return null; };
  const conTexto = () => document.readyState === 'complete' && document.body && document.body.innerText.trim().length > 40;
  // cada página abre en el visor y muestra contenido
  const malas = [];
  for (const pg of pags) { await p.evaluate(x => vvPaquete.ver(x), pg);
    if (!(await esperar(conTexto, 30000))) malas.push(pg); }
  ok(!malas.length, 'todas las páginas abren con contenido' + (malas.length ? ': fallan ' + malas.join(', ') : ''));
  // enlaces dentro de una página: de la web a un proyecto y de vuelta al CRM
  await p.evaluate(() => vvPaquete.ver('/')); const fw = await esperar(conTexto, 30000);
  const link = fw && await fw.evaluate(() => { const a = [...document.querySelectorAll('a[href]')].find(a => /proyectos\/|landings\/|\.html/.test(a.getAttribute('href')) && !/^https?:/.test(a.getAttribute('href'))); if (a) a.click(); return a && a.getAttribute('href'); });
  if (link) { await p.waitForTimeout(2500);
    const tit = await p.textContent('#pkT'); ok(!/Web de Vivaldi/.test(tit) && !(await p.isDisabled('#pkAtras')), `un enlace de la web abre otra página en el visor (${tit.trim()})`);
    await p.click('#pkAtras'); await p.waitForTimeout(1500); ok(/Web de Vivaldi/.test(await p.textContent('#pkT')), 'Atrás vuelve a la web'); }
  else ok(false, 'la web tiene enlaces a los proyectos');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200); ok(!(await p.isVisible('#pkV')), 'Esc cierra el visor y vuelve al CRM');
  // casa modelo 3D: arma sus recursos comprimidos y dibuja la escena
  await p.evaluate(() => vvPaquete.ver('experiencia/showroom.html')); const lienzo = !!(await esperar(() => { const cv = document.querySelector('canvas'); return cv && cv.width > 100; }, 45000));
  ok(lienzo, 'la casa modelo 3D dibuja su escena');
  await p.keyboard.press('Escape');
  // las pantallas 3D del CRM (marcos con ruta relativa) también se arman
  await p.evaluate(() => VV_ESP.ver('experiencia3d')); await p.waitForTimeout(2500);
  const marcos = await p.evaluate(() => [...document.querySelectorAll('#experiencia3d iframe')].map(f => f.getAttribute('src') || ''));
  ok(!marcos.length || marcos.every(s => /^blob:|^about:blank|^https?:/.test(s)), 'los marcos 3D del CRM usan las páginas del archivo');
  // abrir en otra pestaña
  const [nueva] = await Promise.all([c.waitForEvent('page', {timeout: 20000}).catch(() => null), p.evaluate(() => { vvPaquete.ver('/portal.html'); return new Promise(r => setTimeout(() => { document.getElementById('pkTab').click(); r(); }, 1500)); })]);
  if (nueva) { await nueva.waitForLoadState('load').catch(() => {}); await nueva.waitForTimeout(2500); ok(/^blob:/.test(nueva.url()) && (await nueva.evaluate(() => document.body.innerText.length)) > 40, '«Abrir en otra pestaña» abre la página completa'); }
  else ok(false, '«Abrir en otra pestaña» abre la página completa');
  // celular
  const m = await b.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}); await m.route(/^https?:/, r => r.abort()); const pm = await m.newPage(); pm.on('pageerror', e => errs.push('celular: ' + e.message));
  await pm.goto('file://' + F + '?espacio=ventas'); await pm.waitForFunction(() => window.vvPaquete, null, {timeout: 60000}); await pm.waitForTimeout(800);
  ok(await pm.isVisible('#vvBar') && await pm.evaluate(() => document.documentElement.scrollWidth) <= 390, 'en celular: barra inferior y sin desbordes');
  ok(errs.length === 0, 'sin errores: ' + errs.slice(0, 4).join(' | '));
  await b.close(); fs.rmSync(dir, {recursive: true, force: true}); })();
