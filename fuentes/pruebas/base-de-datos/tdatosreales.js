// Periodo de prueba con datos reales: carga de la cartera de cobranza desde Excel/CSV (cronogramas y pagos), plantillas,
// revisión de datos (en el equipo y en la base), dueño del registro según el asesor y modo empresa sin datos de ejemplo.
// Uso: node tdatosreales.js <herramienta.html>   (mock.js en 54321 y base reiniciada)
const {chromium} = require("playwright"); const fs = require("fs"), path = require("path"), os = require("os");
const M = "http://127.0.0.1:54321", W = "http://127.0.0.1:54404", F = W + "/herramienta.html";
const srv = require("http").createServer((q, r) => { if (q.url.split("?")[0].split("#")[0] !== "/herramienta.html") { r.writeHead(404); return r.end(); }
  r.writeHead(200, {"Content-Type": "text/html; charset=utf-8"}); fs.createReadStream(process.argv[2]).pipe(r); }).listen(54404);
const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "vvdr-")), CSV = path.join(DIR, "cartera.csv");
fs.writeFileSync(CSV, "\ufeff" + [
  "Cliente;DNI;Celular;Proyecto;Manzana;Lote;Asesor;N° de cuota;Vence;Monto;Fecha de pago",
  "María Torres;45678912;987654321;Planicie;A;1;Ana Flores;Inicial;15/01/2026;5800;15/01/2026",
  "María Torres;45678912;987654321;Planicie;A;1;Ana Flores;1;15/02/2026;967;16/02/2026",
  "María Torres;45678912;987654321;Planicie;A;1;Ana Flores;2;15/03/2026;967;",
  "Pedro Ramos;;912345678;Terrazas de Cerro Azul;B;7;Beto Ruiz;1;10/11/2026;1000;",
  "Pedro Ramos;;912345678;Terrazas de Cerro Azul;B;7;Beto Ruiz;2;10/12/2026;1000;",
  "Sin Monto;;;Planicie;C;3;;1;10/12/2026;;"].join("\r\n"));
(async () => { const b = await chromium.launch(); const errs = [], fuera = [];
  const nueva = async (init) => { const ctx = await b.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true}); const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept());
    await p.route(/^https?:/, r => { const u = r.request().url(); if (u.startsWith(W) || u.startsWith(M)) return r.continue(); fuera.push(u); return r.abort(); });
    if (init) await p.addInitScript(init.fn, init.arg); return p; };

  // ---------- 1. equipo sin servidor: la cartera se carga desde un archivo ----------
  let p = await nueva(); await p.goto(F); await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !window.vivaldiDemo.empresa && typeof window.vivaldiDemo.load === "function"), "sin servidor interno: la demostración sigue disponible para reuniones");
  await p.evaluate(() => { INV.push({id: "t1", proj: "La Planicie de Asia", mz: "A", lt: "1", st: "Disponible", area: 200, price: 29000}); invSave(); });
  await p.setInputFiles("#cnFile", CSV); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.querySelector('#cnPrev [data-ty="cartera"]').getAttribute("aria-pressed") === "true"), "reconoce sola que el archivo es una cartera de cobranza");
  const prev = await p.textContent("#cnPrev");
  ok(/2 ventas nuevas/.test(prev) && /1 se omiten/.test(prev) && /Sin monto/.test(prev), "vista previa: 2 ventas nuevas y 1 fila omitida (sin monto)");
  ok(/Importar 2 ventas/.test(await p.textContent("#cnGo")), "botón «Importar 2 ventas»");
  await p.click("#cnGo"); await p.waitForTimeout(400);
  const r1 = await p.evaluate(() => ({cob: COB.map(k => ({name: k.name, proj: k.projName, lot: k.lot, adv: k.adv, dni: k.dni, sched: k.sched, paid: k.paid})),
    cli: CLIENTS.map(c => ({name: c.name, stage: c.stage, adv: c.adv, proj: c.proj, phone: c.phone})), lot: INV.find(l => l.id === "t1"), res: document.querySelector("#cnRes").textContent,
    guardado: JSON.parse(localStorage.getItem("vivaldi-cobranza-v1") || "[]").length}));
  const ma = r1.cob.find(k => k.name === "María Torres"), pe = r1.cob.find(k => k.name === "Pedro Ramos");
  ok(r1.cob.length === 2 && r1.guardado === 2, "crea 2 ventas en Cartera y mora y quedan guardadas");
  ok(ma && ma.proj === "La Planicie de Asia" && ma.lot === "Mz A Lt 1" && ma.adv === "Ana Flores" && ma.dni === "45678912", "proyecto con su nombre oficial, lote, asesor y DNI");
  ok(ma && ma.sched.map(s => s.i).join() === "0,1,2" && ma.sched[0].amt === 5800 && ma.sched[0].d === "2026-01-15", "cronograma: inicial (cuota 0) y cuotas 1 y 2 con fecha y monto");
  ok(ma && ma.paid[0] === "2026-01-15" && ma.paid[1] === "2026-02-16" && !ma.paid[2], "pagos: inicial y cuota 1 pagadas, cuota 2 pendiente");
  ok(pe && pe.sched.length === 2 && Object.keys(pe.paid).length === 0, "Pedro: 2 cuotas sin pagar");
  const cm = r1.cli.find(c => c.name === "María Torres");
  ok(cm && cm.stage === "Vendido" && cm.adv === "Ana Flores" && cm.phone === "987654321", "el comprador queda en Mis clientes como «Vendido» a nombre de su asesor");
  ok(r1.lot.st === "Vendido" && r1.lot.client === "María Torres", "el lote Mz A Lt 1 queda vendido a nombre del comprador");
  ok(/2 ventas nuevas/.test(r1.res) && /2 compradores nuevos/.test(r1.res) && /1 lotes marcados/.test(r1.res), "resumen de lo importado");
  const mora = await p.evaluate(() => vvCobro.prioridad(10).map(x => ({n: x.k.name, d: x.deuda, m: x.mora})));
  ok(mora.some(x => x.n === "Pedro Ramos" && x.d === 2000) && mora.some(x => x.n === "María Torres" && x.d === 967), "Cartera y mora calcula la deuda vencida de lo importado");
  // deshacer
  await p.click("#cnUndo"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => COB.length === 0 && !CLIENTS.some(c => c.name === "María Torres") && INV.find(l => l.id === "t1").st === "Disponible"), "deshacer devuelve la cartera, los clientes y los lotes a como estaban");
  // volver a importar y luego repetir el mismo archivo: no duplica
  await p.setInputFiles("#cnFile", CSV); await p.waitForTimeout(400); await p.click("#cnGo"); await p.waitForTimeout(300);
  await p.setInputFiles("#cnFile", CSV); await p.waitForTimeout(400);
  ok(/0 ventas nuevas/.test(await p.textContent("#cnPrev")) && /2 ya existen/.test(await p.textContent("#cnPrev")), "el mismo archivo otra vez: 0 ventas nuevas, 2 ya existen");
  await p.click("#cnGo"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => COB.length === 2 && CLIENTS.filter(c => c.name === "María Torres").length === 1), "no duplica ventas ni clientes");
  // un pago nuevo en el archivo actualiza la venta existente
  fs.writeFileSync(CSV, fs.readFileSync(CSV, "utf8").replace("Ana Flores;2;15/03/2026;967;", "Ana Flores;2;15/03/2026;967;20/03/2026"));
  await p.setInputFiles("#cnFile", CSV); await p.waitForTimeout(400); await p.click("#cnGo"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => COB.find(k => k.name === "María Torres").paid[2] === "2026-03-20"), "un pago nuevo en el archivo se agrega a la venta existente");
  // plantillas
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click('[data-pl="cartera"]')]);
  const plant = fs.readFileSync(await dl.path(), "utf8");
  ok(dl.suggestedFilename() === "plantilla-cartera-vivaldi.csv" && /N° de cuota;Vence;Monto;Fecha de pago/.test(plant), "descarga la plantilla de cartera con sus columnas");
  // revisión de datos en el equipo
  await p.evaluate(() => { INV.push({id: "t2", proj: "La Planicie de Asia", mz: "a", lt: "1", st: "Disponible"}); CLIENTS.push({id: "x9", name: "Sin Asesor", phone: "955555555", proj: "Planicie vieja", stage: "Nuevo"}); });
  await p.click("#cnRevGo"); await p.waitForTimeout(300);
  const rev = await p.textContent("#cnRevR");
  ok(/revisado en este equipo/.test(rev) && /Lotes repetidos \(mismo proyecto, manzana y lote\): 1/.test(rev) && /Clientes sin asesor asignado: 1/.test(rev) && /Planicie vieja/.test(rev), "revisión en el equipo: lote repetido, cliente sin asesor y proyecto mal escrito");
  await p.context().close();

  // ---------- 2. modo empresa (servidor interno): sin datos de ejemplo ----------
  p = await nueva({fn: cfg => { window.VV_BASE = cfg; if (!sessionStorage.getItem("sem")) { sessionStorage.setItem("sem", "1");
      localStorage.setItem("vivaldi-demo", "1"); localStorage.setItem("vivaldi-asesor", "Rosa Quispe");
      localStorage.setItem("vivaldi-clientes-v1", JSON.stringify([{id: "demo-c1", demo: true, name: "Ejemplo Demo", stage: "Nuevo"}, {id: "r1", name: "Cliente Real", phone: "987000111", stage: "Nuevo", adv: "Ana Flores"}]));
      localStorage.setItem("vivaldi-tareas-v1", JSON.stringify([{id: "demo-t1", demo: true, t: "x"}])); } }, arg: {url: M, key: "anon-test-key"}});
  await p.goto(F); await p.waitForTimeout(2200);
  const em = await p.evaluate(() => ({emp: window.vivaldiDemo.empresa, demoFlag: localStorage.getItem("vivaldi-demo"), ases: localStorage.getItem("vivaldi-asesor"), cli: JSON.parse(localStorage.getItem("vivaldi-clientes-v1") || "[]").map(c => c.name),
    tar: JSON.parse(localStorage.getItem("vivaldi-tareas-v1") || "[]").length, btn: !!document.querySelector("#demoBtn, #demoBar, #vtDemo"), vx: VX.demo()}));
  ok(em.emp === true && em.vx === false, "desde el servidor interno la herramienta trabaja en modo empresa");
  ok(em.demoFlag === null && em.ases !== "Rosa Quispe", "quita la marca de demostración y el asesor ficticio");
  ok(em.cli.join() === "Cliente Real" && em.tar === 0, "borra los datos de ejemplo del equipo y conserva los reales");
  ok(!em.btn, "no ofrece «Ver con datos de ejemplo»");
  await p.evaluate(() => window.vivaldiDemo.load()); await p.waitForTimeout(300);
  ok(await p.evaluate(() => !localStorage.getItem("vivaldi-demo") && !CLIENTS.some(c => c.demo)), "aunque se intente, no carga datos de ejemplo");
  // gerencia: la revisión se hace en la base de datos
  await p.evaluate(() => document.querySelector("#nubeBtn").click()); await p.fill("#nubeMail", "jefa@vivaldi.pe"); await p.fill("#nubePass", "clave-jefa"); await p.click("#nubeGo"); await p.waitForTimeout(2500);
  await p.evaluate(() => { const d = document.querySelector("#nubeDlg"); if (d) d.hidden = true; VX.ir("conectar"); }); await p.waitForTimeout(400);
  ok(await p.isVisible("#cnRevGo"), "gerencia abre Conectar datos con la revisión");
  await p.click("#cnRevGo"); await p.waitForTimeout(800);
  const rv = await p.textContent("#cnRevR");
  ok(/revisado en la base de datos de Vivaldi/.test(rv) && /Usuarios activos/.test(rv) && /Ana Flores \(asesor\)/.test(rv), "gerencia: la revisión se hace en la base de datos, con los usuarios activos");
  // gerencia importa la cartera: en la base queda a nombre del asesor de cada venta
  fs.writeFileSync(CSV, fs.readFileSync(CSV, "utf8"));
  await p.setInputFiles("#cnFile", CSV); await p.waitForTimeout(400); await p.click("#cnGo"); await p.waitForTimeout(400);
  await p.evaluate(() => window.vivaldiNube.sync && window.vivaldiNube.sync()); await p.waitForTimeout(2500);
  const {execFileSync} = require("child_process"), PG = ["-h", "/var/tmp/vvpg", "-p", "5544", "-U", "postgres", "-d", "vv", "-tA", "-c"];
  const due = execFileSync("psql", [...PG, "select coleccion || '=' || coalesce((select nombre from perfiles where id = asesor), '?') from registros where contenido->>'name' in ('María Torres', 'Pedro Ramos') and not eliminado order by 1"], {encoding: "utf8"}).trim().split("\n");
  ok(due.includes("cobranza=Ana Flores") && due.includes("cobranza=Beto Ruiz") && due.includes("clientes=Ana Flores") && due.includes("clientes=Beto Ruiz"), "en la base, cada venta y cada comprador quedan a nombre de su asesor (" + due.join(", ") + ")");
  await p.context().close();

  // ---------- 3. Ana ve en su CRM los clientes que gerencia le cargó ----------
  p = await nueva({fn: cfg => { window.VV_BASE = cfg; }, arg: {url: M, key: "anon-test-key"}});
  await p.goto(F); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector("#nubeBtn").click()); await p.fill("#nubeMail", "ana@vivaldi.pe"); await p.fill("#nubePass", "clave-ana"); await p.click("#nubeGo"); await p.waitForTimeout(3000);
  const ana = await p.evaluate(() => ({cli: CLIENTS.map(c => c.name), cob: COB.map(k => k.name)}));
  ok(ana.cli.includes("María Torres") && !ana.cli.includes("Pedro Ramos"), "Ana ve a su compradora y no al cliente de Beto");
  ok(ana.cob.includes("María Torres") && !ana.cob.includes("Pedro Ramos"), "Ana ve solo la cuenta por cobrar de su venta");

  ok(!errs.length, "sin errores de JavaScript" + (errs.length ? ": " + errs.slice(0, 3).join(" | ") : ""));
  ok(!fuera.length, "no sale a internet" + (fuera.length ? ": " + fuera.slice(0, 3).join(" ") : ""));
  await b.close(); srv.close(); fs.rmSync(DIR, {recursive: true, force: true});
})().catch(e => { console.log("FAIL " + e.message); process.exitCode = 1; srv.close(); process.exit(1); });
