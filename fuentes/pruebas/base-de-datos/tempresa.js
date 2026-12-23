// Periodo de prueba de punta a punta, como en la oficina: nginx real con la configuración interna (HTTPS, CSP, límites),
// base vacía, gerencia carga lotes, clientes y cartera, fija un precio; cada persona entra con su usuario y ve lo suyo;
// al cerrar sesión no quedan datos en el equipo; la revisión de datos queda en cero.
// Uso: node tempresa.js <herramienta.html>   (mock.js en 54321 y base reiniciada)
const {chromium} = require("playwright"); const fs = require("fs"), path = require("path"), os = require("os"), {execFileSync, spawn} = require("child_process");
const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const SL = path.resolve(__dirname, "../../../entregables/servidor-local"), D = fs.mkdtempSync(path.join(os.tmpdir(), "vvemp-")), PORT = 54443, BASE = `https://127.0.0.1:${PORT}`;
// ---------- nginx con la configuración real (solo se cambian rutas, puerto y el destino del proxy) ----------
fs.mkdirSync(D + "/crm"); fs.copyFileSync(process.argv[2], D + "/crm/planicie-herramienta-final.html");
fs.writeFileSync(D + "/crm/vivaldi-config.js", 'window.VV_BASE={url:location.origin,key:"anon-test-key"};\n');
execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-days", "1", "-subj", "/CN=crm.vivaldi.local", "-keyout", D + "/s.key", "-out", D + "/s.crt"], {stdio: "ignore"});
fs.copyFileSync(SL + "/cabeceras-internas.conf", D + "/cab.conf"); fs.writeFileSync(D + "/proxy.conf", fs.readFileSync(SL + "/proxy.conf", "utf8"));
let site = fs.readFileSync(SL + "/nginx-interno.conf", "utf8").replace(/server \{\s*listen 80[\s\S]*?\n\}\n/, "")
  .replace("listen 443 ssl http2 default_server;", `listen 127.0.0.1:${PORT} ssl default_server;`).replace(/\/etc\/vivaldi\/tls\/servidor\.crt/, D + "/s.crt").replace(/\/etc\/vivaldi\/tls\/servidor\.key/, D + "/s.key")
  .replaceAll("/etc/vivaldi/cabeceras-internas.conf", D + "/cab.conf").replaceAll("/etc/vivaldi/proxy.conf", D + "/proxy.conf").replaceAll("http://127.0.0.1:8000", "http://127.0.0.1:54321")
  .replace("root /srv/vivaldi/crm;", `root ${D}/crm;`).replace("access_log /var/log/nginx/vivaldi.log vivaldi;", `access_log ${D}/acc.log vivaldi;`);
fs.writeFileSync(D + "/nginx.conf", `worker_processes 1; pid ${D}/n.pid; error_log ${D}/err.log; daemon off;
events { worker_connections 64; }
http { include /etc/nginx/mime.types; client_body_temp_path ${D}; proxy_temp_path ${D}; fastcgi_temp_path ${D}; uwsgi_temp_path ${D}; scgi_temp_path ${D};
${site}
}`);
execFileSync("nginx", ["-t", "-c", D + "/nginx.conf", "-p", D], {stdio: "pipe"});
const NG = spawn("nginx", ["-c", D + "/nginx.conf", "-p", D], {stdio: "ignore"});
const PG = ["-h", "/var/tmp/vvpg", "-p", "5544", "-U", "postgres", "-d", "vv", "-tA", "-c"], sql = q => execFileSync("psql", [...PG, q], {encoding: "utf8"}).trim();
const tmp = (n, filas) => { const f = path.join(D, n); fs.writeFileSync(f, "\ufeff" + filas.join("\r\n")); return f; };
const LOTES = tmp("lotes.csv", ["Proyecto;Manzana;Lote;Área m²;Precio;Estado", "La Planicie de Asia;A;1;200;29000;Disponible", "La Planicie de Asia;A;2;200;29000;Disponible", "La Planicie de Asia;A;3;200;29000;Disponible",
  "Las Terrazas de Cerro Azul;B;7;200;25000;Disponible", "La Portada del Sol;C;1;90;37900;Disponible"]);
const CLI = tmp("clientes.csv", ["Nombre;Celular;Proyecto;Etapa;Asesor;Origen", "Lucía Paredes;987111222;Planicie;Contactado;Ana Flores;Facebook", "Jorge Salas;987333444;Terrazas;Nuevo;ana flores;Web",
  "Rosa Díaz;987555666;Portada del Sol;Visita agendada;Beto Ruiz;Referido"]);
const CAR = tmp("cartera.csv", ["Cliente;DNI;Celular;Proyecto;Manzana;Lote;Asesor;N° de cuota;Vence;Monto;Fecha de pago", "María Torres;45678912;987654321;Planicie;A;1;Ana Flores;0;15/01/2026;5800;15/01/2026",
  "María Torres;45678912;987654321;Planicie;A;1;Ana Flores;1;15/02/2026;967;16/02/2026", "María Torres;45678912;987654321;Planicie;A;1;Ana Flores;2;15/03/2026;967;",
  "Pedro Ramos;;912345678;Terrazas;B;7;Beto Ruiz;1;10/11/2026;1000;", "Pedro Ramos;;912345678;Terrazas;B;7;Beto Ruiz;2;10/12/2026;1000;"]);

let b = null;
(async () => { await new Promise(r => setTimeout(r, 800)); b = await chromium.launch(); const errs = [], csp = [], fuera = [];
  const equipo = async () => { const ctx = await b.newContext({viewport: {width: 1440, height: 900}, ignoreHTTPSErrors: true}); const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept()); p.on("console", m => { if (/Content.Security.Policy|Refused to/i.test(m.text())) csp.push(m.text()); });
    p.on("request", q => { if (!q.url().startsWith(BASE) && !/^(data|blob):/.test(q.url())) fuera.push(q.url()); }); return p; };
  const entrar = async (p, mail, pass) => { if (await p.isHidden("#nubeDlg")) await p.click("#nubeBtn"); await p.fill("#nubeMail", mail); await p.fill("#nubePass", pass); await p.click("#nubeGo");
    await p.waitForFunction(() => window.vivaldiNube.sesion && /Sincronizado|Clientes sin atender/.test(document.querySelector("#nubeBtn").textContent), null, {timeout: 20000}); await p.evaluate(() => { document.querySelector("#nubeDlg").hidden = true; }); };
  const sincronizar = async p => { await p.evaluate(() => window.vivaldiNube.sync()); await p.waitForTimeout(400); await p.evaluate(() => window.vivaldiNube.sync()); await p.waitForTimeout(300); };
  const importar = async (p, f) => { await p.setInputFiles("#cnFile", f); await p.waitForTimeout(400); await p.click("#cnGo"); await p.waitForTimeout(300); };

  // ---------- gerencia, primer día ----------
  const g = await equipo(); const r0 = await g.goto(BASE + "/crm"); await g.waitForTimeout(1500);
  const h = r0.headers();
  ok(/default-src 'self'/.test(h["content-security-policy"] || "") && h["x-frame-options"] === "DENY" && /no-store/.test(h["cache-control"] || ""), "el CRM llega por HTTPS con las cabeceras de seguridad del servidor interno");
  ok(await g.isVisible("#nubeDlg") && /Ingresa con tu usuario/.test(await g.textContent("#nubeMsg")), "al abrir sin sesión pide ingresar con el usuario");
  ok(await g.evaluate(() => window.vivaldiDemo.empresa === true && !document.querySelector("#demoBtn, #vtDemo")), "modo empresa: sin botón de datos de ejemplo");
  await entrar(g, "jefa@vivaldi.pe", "clave-jefa");
  await g.evaluate(() => VX.ir("conectar")); await g.waitForTimeout(300);
  await importar(g, LOTES); await importar(g, CLI); await importar(g, CAR);
  const gl = await g.evaluate(() => ({lotes: INV.length, cli: CLIENTS.length, cob: COB.length, a1: (INV.find(l => l.mz === "A" && l.lt === "1") || {}).st}));
  ok(gl.lotes === 5 && gl.cli === 5 && gl.cob === 2 && gl.a1 === "Vendido", `gerencia cargó 5 lotes, 3 clientes + 2 compradores y 2 ventas; Mz A Lt 1 vendido (${JSON.stringify(gl)})`);
  // gerencia fija el precio de La Planicie de Asia en «Precios y datos»
  await g.evaluate(() => VX.ir("datos")); await g.waitForTimeout(300);
  const cambiado = await g.evaluate(() => { const tr = [...document.querySelectorAll("#edBody tr")].find(r => (r.querySelector('[data-k="name"]') || {}).value === "La Planicie de Asia"); if (!tr) return false;
    const i = tr.querySelector('[data-k="price"]'); i.value = "31000"; i.dispatchEvent(new Event("input", {bubbles: true})); i.dispatchEvent(new Event("change", {bubbles: true})); return true; });
  await g.waitForTimeout(300);
  ok(cambiado && await g.evaluate(() => STATE.data.find(d => d.name === "La Planicie de Asia").pen === 31000), "gerencia cambia el precio de La Planicie de Asia a S/ 31,000");
  await sincronizar(g);
  ok(sql("select count(*) from registros where coleccion = 'precios'") >= "1", "el precio queda en la base para todo el equipo");
  const due = sql("select string_agg(coleccion || ':' || (contenido->>'name') || '=' || (select nombre from perfiles where id = asesor), ', ' order by 1) from registros where coleccion in ('clientes', 'cobranza') and not eliminado");
  ok(/clientes:Lucía Paredes=Ana Flores/.test(due) && /clientes:Jorge Salas=Ana Flores/.test(due) && /clientes:Rosa Díaz=Beto Ruiz/.test(due) && /cobranza:Pedro Ramos=Beto Ruiz/.test(due), "en la base cada cliente y cada venta es de su asesor (también «ana flores» en minúsculas)");
  await g.evaluate(() => VX.ir("conectar")); await g.waitForTimeout(200); await g.click("#cnRevGo"); await g.waitForTimeout(800);
  ok(/Todo coincide · revisado en la base de datos de Vivaldi/.test(await g.textContent("#cnRevR")), "revisión en la base: todo coincide");

  // ---------- Ana, en su computadora ----------
  const a = await equipo(); await a.goto(BASE + "/crm"); await a.waitForTimeout(1200); await entrar(a, "ana@vivaldi.pe", "clave-ana"); await a.waitForTimeout(500);
  const av = await a.evaluate(() => ({cli: CLIENTS.map(c => c.name).sort(), cob: COB.map(k => k.name), lotes: INV.length, precio: STATE.data.find(d => d.name === "La Planicie de Asia").pen, firma: localStorage.getItem("vivaldi-asesor")}));
  ok(av.cli.join() === "Jorge Salas,Lucía Paredes,María Torres" && av.cob.join() === "María Torres", "Ana ve solo sus 3 clientes y su venta (" + av.cli.join(", ") + ")");
  ok(av.lotes === 5, "Ana ve el stock completo (5 lotes)");
  ok(av.precio === 31000, "Ana cotiza con el precio que fijó gerencia (S/ 31,000)");
  ok(av.firma === "Ana Flores", "las proformas de Ana salen a su nombre");
  await a.evaluate(() => { CLIENTS.unshift({id: "ana-nuevo-1", created: todayIso(), name: "Cliente Nuevo de Ana", phone: "987999000", proj: "La Planicie de Asia", stage: "Nuevo", next: todayIso(), budget: 0, adv: "Ana Flores"}); crmSave(); renderCrm(); });
  await sincronizar(a);
  // un asesor no puede cambiar el precio del equipo
  await a.evaluate(() => { STATE.data.find(d => d.name === "La Planicie de Asia").pen = 1000; refresh(); }); await sincronizar(a);
  ok(sql("select contenido::text from registros where coleccion = 'precios' and contenido->>'k' = 'data'").includes("31000"), "si un asesor cambia un precio en su equipo, la base no lo acepta");
  // Ana cierra sesión: su equipo queda limpio
  await a.click("#nubeBtn"); await a.click("#nubeOut"); await a.waitForTimeout(1500);
  const limpio = await a.evaluate(() => ({cli: CLIENTS.length, cob: COB.length, ls: JSON.parse(localStorage.getItem("vivaldi-clientes-v1") || "[]").length, ses: !!window.vivaldiNube.sesion, firma: localStorage.getItem("vivaldi-asesor")}));
  ok(!limpio.ses && limpio.cli === 0 && limpio.cob === 0 && limpio.ls === 0 && !limpio.firma, "al cerrar sesión no quedan datos de Ana en el equipo");
  ok(sql("select count(*) from registros where id like 'clientes:%:ana-nuevo-1' and not eliminado") === "1", "el cliente nuevo de Ana quedó guardado en la base antes de cerrar");
  // en la misma computadora entra Beto
  await entrar(a, "beto@vivaldi.pe", "clave-beto"); await a.waitForTimeout(500);
  const bv = await a.evaluate(() => ({cli: CLIENTS.map(c => c.name).sort(), firma: localStorage.getItem("vivaldi-asesor")}));
  ok(bv.cli.join() === "Pedro Ramos,Rosa Díaz" && bv.firma === "Beto Ruiz", "en la misma computadora Beto ve solo lo suyo y firma con su nombre (" + bv.cli.join(", ") + ")");

  // ---------- cobranza ----------
  const c = await equipo(); await c.goto(BASE + "/crm"); await c.waitForTimeout(1200); await entrar(c, "cobranza@vivaldi.pe", "clave-cob"); await c.waitForTimeout(500);
  const cv = await c.evaluate(() => ({cob: COB.map(k => k.name).sort(), mora: vvCobro.prioridad(10).map(x => x.k.name + ":" + x.deuda)}));
  ok(cv.cob.join() === "María Torres,Pedro Ramos" && cv.mora.includes("Pedro Ramos:2000"), "cobranza ve toda la cartera con la mora (" + cv.mora.join(", ") + ")");
  await c.evaluate(() => { const k = COB.find(x => x.name === "Pedro Ramos"); k.paid = Object.assign({}, k.paid, {1: todayIso()}); cobSave(); renderCob(); }); await sincronizar(c);

  // ---------- gerencia ve todo al día ----------
  await sincronizar(g); await g.waitForTimeout(300);
  const fin = await g.evaluate(() => ({nuevo: CLIENTS.some(c => c.name === "Cliente Nuevo de Ana"), pago: !!(COB.find(x => x.name === "Pedro Ramos").paid || {})[1]}));
  ok(fin.nuevo && fin.pago, "gerencia ve el cliente nuevo de Ana y el pago que registró cobranza");
  ok(sql("select count(*) from public.verificar_datos() where grave and n > 0") === "0", "al cierre del día la revisión de datos sigue en cero");
  ok(!csp.length, "el navegador no bloqueó nada por la política de seguridad" + (csp.length ? ": " + csp.slice(0, 2).join(" | ") : ""));
  ok(!fuera.length, "la herramienta no pidió nada fuera del servidor interno" + (fuera.length ? ": " + fuera.slice(0, 3).join(" ") : ""));
  ok(!errs.length, "sin errores de JavaScript" + (errs.length ? ": " + errs.slice(0, 3).join(" | ") : ""));
})().catch(e => { console.log("FAIL " + e.message.split("\n")[0]); process.exitCode = 1; }).finally(async () => { try { if (b) await b.close(); } catch (e) {} try { NG.kill(); } catch (e) {} setTimeout(() => fs.rmSync(D, {recursive: true, force: true}), 300); });
