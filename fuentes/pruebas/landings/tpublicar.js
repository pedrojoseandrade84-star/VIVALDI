// La carpeta «publicar/» (Cloudflare Pages, plan gratuito) funciona igual que como la sirve Cloudflare:
// cabeceras de seguridad (_headers), redirecciones (_redirects), recursos aparte, sin enlaces rotos ni imágenes caídas.
const {chromium} = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const {execSync} = require('child_process');
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const R = '/home/user/VIVALDI', P = '/tmp/vv-publicar';
const inf = JSON.parse(execSync(`python3 ${R}/fuentes/hosting/publicar.py ${P}`, {maxBuffer: 1e7}).toString());
ok(inf.mayor[1] < 25 && inf.paginas_MB['index.html'] < 1 && inf.paginas_despues_MB < inf.paginas_antes_MB / 5, `publicar: ningún archivo pasa de 25 MiB (mayor ${inf.mayor[1]} MB) y las páginas bajan de ${inf.paginas_antes_MB} a ${inf.paginas_despues_MB} MB`);
const todos = execSync(`find ${P} -type f`).toString(); ok(!/investigacion|diagnostico|\.md\n|\.sql\n|\.py\n|contrato|cotizacion/i.test(todos), 'publicar: no sale ningún documento interno');
// cabeceras y redirecciones como en Cloudflare
const REGLAS = {}; let r = null;
for (const l of fs.readFileSync(P + '/_headers', 'utf8').split('\n')) { if (/^\//.test(l)) { r = l.trim(); REGLAS[r] = {}; } else if (r && /^\s+[A-Za-z-]+:/.test(l)) { const i = l.indexOf(':'); REGLAS[r][l.slice(0, i).trim()] = l.slice(i + 1).trim(); } }
const RED = fs.readFileSync(P + '/_redirects', 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.trim().split(/\s+/));
const casa = (patron, u) => patron.endsWith('*') ? u.startsWith(patron.slice(0, -1)) : patron === u;
const NO = []; const srv = http.createServer((q, res) => { const u = decodeURIComponent(q.url.split('?')[0]);
  for (const [de, a, c] of RED) if (casa(de, u)) { res.writeHead(+c, {Location: a.replace(':splat', de.endsWith('*') ? u.slice(de.length - 1) : '') + (q.url.includes('?') ? q.url.slice(q.url.indexOf('?')) : '')}); return res.end(); }
  let f = path.join(P, u); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(P) || !fs.existsSync(f)) { NO.push(u); res.writeHead(404); return res.end(); }
  const h = {}; for (const [k, v] of Object.entries(REGLAS)) if (casa(k, u)) Object.assign(h, v);
  const T = {'.html': 'text/html; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.hdr': 'application/octet-stream', '.glb': 'model/gltf-binary', '.txt': 'text/plain'};
  res.writeHead(200, {...h, 'Content-Type': T[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(res); }).listen(54481);
const B = 'http://127.0.0.1:54481';
(async () => {
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const pags = [['web', '/', 4000], ['landing', '/proyectos/planicie.html', 3000], ['portal del cliente', '/portal.html?p=planicie', 2500], ['elegir lote en 3D', '/proyectos/explorar-planicie.html', 6000],
    ['showroom 3D', '/proyectos/showroom.html?ligero&proyecto=planicie', 25000], ['CRM', '/crm/?demo=1', 4000], ['enlace antiguo', '/landings/terrazas.html', 2500]];
  for (const [n, u, t] of pags) {
    const c = await b.newContext({viewport: {width: 1280, height: 800}}); await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, x => x.abort());
    const p = await c.newPage(); const viol = [], errs = []; NO.length = 0;
    await p.exposeFunction('vvViol', s => viol.push(s));
    await p.addInitScript(() => document.addEventListener('securitypolicyviolation', e => window.vvViol(e.violatedDirective + ' ' + (e.blockedURI || '').slice(0, 60))));
    p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
    const resp = await p.goto(B + u, {timeout: 120000}); await p.waitForTimeout(t);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(800);
    const rotas = await p.$$eval('img', a => a.filter(i => i.complete && i.getAttribute('src') && !i.getAttribute('src').startsWith('http') && i.naturalWidth === 0 && i.loading !== 'lazy').map(i => i.getAttribute('src').slice(0, 50)));
    const fuentes = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'error').map(f => f.family); });
    const lento = [...new Set(NO)].filter(x => !/favicon/.test(x));
    ok(resp.ok() && !viol.length && !errs.length && !rotas.length && !lento.length && !fuentes.length, `${n}: carga completa con cabeceras de seguridad` + (viol.length + errs.length + rotas.length + lento.length + fuentes.length ? ' → ' + [...new Set(viol), ...errs, ...rotas.map(x => 'imagen ' + x), ...lento.map(x => '404 ' + x), ...fuentes.map(x => 'fuente ' + x)].join(' | ') : ''));
    if (n === 'showroom 3D') ok(await p.evaluate(() => !!document.querySelector('canvas') && performance.getEntriesByType('resource').some(e => /recursos\/tex-piso-color\.[0-9a-f]{10}\.jpg/.test(e.name))), 'showroom 3D: carga sus texturas como archivos aparte (caché de un año)');
    if (n === 'web') { const h = await (await fetch(B + '/recursos/' + fs.readdirSync(P + '/recursos')[0])).headers; ok(/immutable/.test(h.get('cache-control') || ''), 'recursos con caché de un año'); }
    if (n === 'CRM') { const h = resp.headers(); ok(/noindex/.test(h['x-robots-tag'] || '') && h['cache-control'] === 'no-store', 'CRM: no se indexa ni se guarda en cachés'); }
    await c.close();
  }
  await b.close(); srv.close();
})();
