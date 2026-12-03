// Las cabeceras de seguridad del servidor (entregables/servidor/_headers) no rompen ninguna página:
// se sirven las páginas reales con esa política (CSP, HSTS, etc.) y se buscan bloqueos o errores.
const {chromium} = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const E = '/home/user/VIVALDI/entregables';
const H = {}; let ruta = null;
for (const l of fs.readFileSync(E + '/servidor/_headers', 'utf8').split('\n')) { if (/^\//.test(l)) ruta = l.trim(); else if (ruta === '/*' && /^\s+[A-Za-z-]+:/.test(l)) { const i = l.indexOf(':'); H[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/TU-PROYECTO/g, 'xxxx'); } }
const TIPOS = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png'};
const srv = http.createServer((q, r) => { const f = path.join(E, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(E) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, {...H, 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r); }).listen(54480);
(async () => {
  ok(/default-src 'self'/.test(H['Content-Security-Policy'] || '') && /max-age=31536000/.test(H['Strict-Transport-Security'] || '') && H['X-Content-Type-Options'] === 'nosniff' && /object-src 'none'/.test(H['Content-Security-Policy']), 'cabeceras: CSP, HSTS, nosniff y sin plugins');
  const b = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  const pags = [['CRM (asesor)', '/software/planicie-herramienta-final.html?demo=1', 4000], ['web', '/web/Vivaldi-web-final.html', 4000], ['landing', '/landings/planicie.html', 3000],
    ['portal del cliente', '/web/portal.html', 2500], ['elegir lote en 3D', '/experiencia/explorar-planicie.html', 6000], ['showroom 3D', '/experiencia/showroom.html?ligero', 20000]];
  for (const [n, u, t] of pags) {
    const c = await b.newContext({viewport: {width: 1280, height: 800}}); await c.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    const p = await c.newPage(); const viol = [], errs = [];
    await p.exposeFunction('vvViol', s => viol.push(s));
    await p.addInitScript(() => document.addEventListener('securitypolicyviolation', e => window.vvViol(e.violatedDirective + ' ' + (e.blockedURI || '').slice(0, 60))));
    p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
    await p.goto('http://127.0.0.1:54480' + u, {timeout: 120000}); await p.waitForTimeout(t);
    ok(viol.length === 0 && errs.length === 0, n + ': funciona con las cabeceras de seguridad' + (viol.length || errs.length ? ' → ' + [...new Set(viol)].concat(errs).join(' | ') : ''));
    await c.close();
  }
  await b.close(); srv.close();
})();
