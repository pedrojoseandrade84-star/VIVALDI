// Nube completa: descuentos, metas, tareas y contenido viajan entre equipos; la base rechaza tocar un lote bloqueado por otro
// y el equipo vuelve a la versión de la base; el traspaso de cartera llega al nuevo asesor.
// Uso: node tnube.js <herramienta.html>   (mock.js en 54321 y base reiniciada)
const {chromium} = require("playwright"); const M = "http://127.0.0.1:54321";
const W = "http://127.0.0.1:54401", F = W + "/herramienta.html";
const srv = require("http").createServer((q, r) => { if (q.url.split("?")[0].split("#")[0] !== "/herramienta.html") { r.writeHead(404); return r.end(); }
  r.writeHead(200, {"Content-Type": "text/html; charset=utf-8"}); require("fs").createReadStream(process.argv[2]).pipe(r); }).listen(54401);
const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) process.exitCode = 1; };
async function dev(b, seed) {
  const ctx = await b.newContext({viewport: {width: 1300, height: 900}}); const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message)); p.on("dialog", d => d.accept());
  await p.route(/^https?:/, r => r.request().url().startsWith(M) || r.request().url().startsWith(W) ? r.continue() : r.abort());
  await p.addInitScript(([cfg, seed]) => { if (!localStorage.getItem("nube-config")) { localStorage.setItem("nube-config", cfg); for (const [k, v] of Object.entries(seed || {})) localStorage.setItem(k, JSON.stringify(v)); } },
    [JSON.stringify({url: M, key: "anon-test-key"}), seed]);
  await p.goto(F + "#clientes"); await p.waitForTimeout(1200); return p;
}
const login = async (p, mail, pass) => { await p.evaluate(() => document.querySelector("#nubeBtn").click()); await p.fill("#nubeMail", mail); await p.fill("#nubePass", pass); await p.click("#nubeGo"); await p.waitForTimeout(2500);
  await p.evaluate(() => { const d = document.querySelector("#nubeDlg"); if (d) d.hidden = true; }); return p.evaluate(() => document.querySelector("#nubeBtn").innerText); };
const sync = p => p.evaluate(() => vivaldiNube.sync());
const LS = (p, k) => p.evaluate(k => JSON.parse(localStorage.getItem(k) || "null"), k);
(async () => {
  const b = await chromium.launch();
  const H = Date.now() + 24 * 3600e3;
  const ana = await dev(b, {"vivaldi-asesor": "Ana Flores",
    "vivaldi-clientes-v1": [{id: "a1", created: "2026-12-01", name: "Lucía Torres", phone: "987111222", proj: "La Planicie de Asia", stage: "Visita agendada", adv: "Ana Flores"},
      {id: "a2", created: "2026-12-02", name: "Jorge Ramos", phone: "987333444", proj: "La Planicie de Asia", stage: "Contactado", adv: "Ana Flores"}],
    "vivaldi-lotes-v1": [{id: "L1", proj: "La Planicie de Asia", mz: "A", lt: "1", st: "Bloqueado", client: "Lucía Torres", bloq: {hasta: H, por: "Ana Flores", desde: Date.now()}, area: 200, price: 50000}],
    "vivaldi-descuentos-v1": [{id: 101, cli: "Lucía Torres", lote: "A-1", pct: 6, motivo: "Contado", por: "Ana Flores", f: "2026-12-12", estado: "Pendiente"}]});
  ok((await login(ana, "ana@vivaldi.pe", "clave-ana")) === "Sincronizado", "Ana conectada");
  const jefa = await dev(b, {}); ok((await login(jefa, "jefa@vivaldi.pe", "clave-jefa")) === "Sincronizado", "Jefatura conectada");

  // 1) el descuento pedido por Ana llega a gerencia, que lo aprueba; la aprobación vuelve a Ana
  let d = await LS(jefa, "vivaldi-descuentos-v1"); ok(d && d.length === 1 && d[0].estado === "Pendiente", "la solicitud de descuento llega a gerencia");
  ok(await jefa.evaluate(() => window.vvVentas && vvVentas.descuentos.length === 1), "y aparece en la pantalla de descuentos de gerencia");
  await jefa.evaluate(() => { const a = JSON.parse(localStorage.getItem("vivaldi-descuentos-v1")); a[0].estado = "Aprobado"; localStorage.setItem("vivaldi-descuentos-v1", JSON.stringify(a)); });
  await jefa.waitForTimeout(3500); await sync(ana);
  d = await LS(ana, "vivaldi-descuentos-v1"); ok(d[0].estado === "Aprobado", "la aprobación llega al equipo de Ana");
  ok(await ana.evaluate(() => vvVentas.descuentos[0].estado === "Aprobado"), "y el módulo de Ana la muestra sin recargar");

  // 2) metas (compartidas): gerencia fija la meta y Ana la recibe
  await jefa.evaluate(() => localStorage.setItem("vivaldi-metas-v1", JSON.stringify({"Ana Flores": 6, "Beto Ruiz": 5})));
  await jefa.waitForTimeout(3500); await sync(ana);
  ok((await LS(ana, "vivaldi-metas-v1") || {})["Ana Flores"] === 6, "la meta de gerencia llega a Ana");

  // 3) tareas del equipo: gerencia asigna, Ana la marca hecha y gerencia lo ve
  await jefa.evaluate(() => localStorage.setItem("vivaldi-tareas-v1", JSON.stringify([{id: "t1", titulo: "Llamar a Lucía Torres", resp: "Ana Flores", estado: "Pendiente"}])));
  await jefa.waitForTimeout(3500); await sync(ana);
  let t = await LS(ana, "vivaldi-tareas-v1"); ok(t && t[0] && t[0].titulo === "Llamar a Lucía Torres", "la tarea asignada llega a Ana");
  await ana.evaluate(() => { const a = JSON.parse(localStorage.getItem("vivaldi-tareas-v1")); a[0].estado = "Hecha"; localStorage.setItem("vivaldi-tareas-v1", JSON.stringify(a)); });
  await ana.waitForTimeout(3500); await sync(jefa);
  t = await LS(jefa, "vivaldi-tareas-v1"); ok(t[0].estado === "Hecha", "gerencia ve la tarea hecha");

  // 4) Beto intenta separar el lote que bloqueó Ana: la base lo rechaza y su equipo vuelve a la versión de la base
  const beto = await dev(b, {"vivaldi-asesor": "Beto Ruiz"}); ok((await login(beto, "beto@vivaldi.pe", "clave-beto")) === "Sincronizado", "Beto conectado");
  ok((await beto.evaluate(() => INV.find(l => l.id === "L1") || {})).st === "Bloqueado", "Beto ve el lote bloqueado por Ana");
  await beto.evaluate(() => { const l = INV.find(x => x.id === "L1"); l.st = "Separado"; l.client = "Cliente de Beto"; delete l.bloq; localStorage.setItem("vivaldi-lotes-v1", JSON.stringify(INV)); });
  await beto.waitForTimeout(4000); await sync(beto);
  const lb = await beto.evaluate(() => INV.find(l => l.id === "L1"));
  ok(lb.st === "Bloqueado" && lb.client === "Lucía Torres", "el equipo de Beto vuelve a mostrar el bloqueo de Ana: " + lb.st + " " + lb.client);
  await sync(ana); ok((await ana.evaluate(() => INV.find(l => l.id === "L1").st)) === "Bloqueado", "el lote sigue bloqueado para Ana");
  ok((await beto.evaluate(() => document.querySelector("#nubeBtn").innerText)) === "Sincronizado", "la sincronización de Beto sigue funcionando");

  // 5) traspaso de cartera desde la herramienta de gerencia: el cliente llega al equipo de Beto
  await jefa.evaluate(() => { const c = CLIENTS.find(x => x.id === "a2"); c.adv = "Beto Ruiz"; localStorage.setItem("vivaldi-clientes-v1", JSON.stringify(CLIENTS)); return vivaldiNube.traspasar(["a2"], "Beto Ruiz"); });
  await jefa.waitForTimeout(1000); await sync(beto);
  ok(await beto.evaluate(() => CLIENTS.some(c => c.id === "a2" && c.adv === "Beto Ruiz")), "el cliente traspasado llega al equipo de Beto");

  // 6) los datos de ejemplo no viajan a la base
  await ana.evaluate(() => localStorage.setItem("vivaldi-postventa-v1", JSON.stringify([{id: 1, demo: true, cli: "Ejemplo"}, {id: 202, cli: "Lucía Torres", estado: "Abierto"}])));
  await ana.waitForTimeout(3500); await sync(jefa);
  const pv = await LS(jefa, "vivaldi-postventa-v1") || []; ok(pv.length === 1 && pv[0].id === 202, "solo el caso real de postventa llega a gerencia");

  for (const [n, p] of [["ana", ana], ["jefa", jefa], ["beto", beto]]) ok(!p.errs.length, `${n} sin errores de página ${p.errs.slice(0, 2).join(";")}`);
  await b.close(); srv.close();
})().catch(e => { console.log("FAIL excepción", e.message); process.exit(1); });
