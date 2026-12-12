// Cambiar la contraseña inicial desde la herramienta (servidor interno): reglas de longitud, coincidencia y nuevo ingreso.
// Uso: node tclave.js <herramienta.html>   (mock.js en 54321 y base reiniciada)
const {chromium} = require("playwright"); const M = "http://127.0.0.1:54321";
const W = "http://127.0.0.1:54402", F = W + "/herramienta.html";
const srv = require("http").createServer((q, r) => { if (q.url.split("?")[0].split("#")[0] !== "/herramienta.html") { r.writeHead(404); return r.end(); }
  r.writeHead(200, {"Content-Type": "text/html; charset=utf-8"}); require("fs").createReadStream(process.argv[2]).pipe(r); }).listen(54402);
const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) process.exitCode = 1; };
(async () => { const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept());
  await p.route(/^https?:/, r => r.request().url().startsWith(M) || r.request().url().startsWith(W) ? r.continue() : r.abort());
  await p.addInitScript(cfg => { if (!localStorage.getItem("nube-config")) localStorage.setItem("nube-config", cfg); }, JSON.stringify({url: M, key: "anon-test-key"}));
  await p.goto(F); await p.waitForTimeout(1200);
  const entrar = async (mail, pass) => { await p.evaluate(() => document.querySelector("#nubeBtn").click()); await p.fill("#nubeMail", mail); await p.fill("#nubePass", pass); await p.click("#nubeGo"); await p.waitForTimeout(2000); };
  ok(await p.evaluate(() => document.querySelector("#nubeClave").hidden), "sin sesión no aparece «Cambiar mi contraseña»");
  await entrar("ana@vivaldi.pe", "clave-ana");
  ok(await p.evaluate(() => !document.querySelector("#nubeClave").hidden), "con sesión aparece «Cambiar mi contraseña»");
  await p.evaluate(() => document.querySelector("#nubeClave").open = true);
  await p.fill("#nubeP1", "corta1A"); await p.fill("#nubeP2", "corta1A"); await p.click("#nubeP"); await p.waitForTimeout(200);
  ok(/12 caracteres/.test(await p.textContent("#nubeMsg")), "rechaza una contraseña corta");
  await p.fill("#nubeP1", "NuevaClaveAna2027"); await p.fill("#nubeP2", "NuevaClaveAna2028"); await p.click("#nubeP"); await p.waitForTimeout(200);
  ok(/no coinciden/.test(await p.textContent("#nubeMsg")), "avisa si no coinciden");
  await p.fill("#nubeP2", "NuevaClaveAna2027"); await p.click("#nubeP"); await p.waitForTimeout(600);
  ok(/Contraseña cambiada/.test(await p.textContent("#nubeMsg")) && await p.inputValue("#nubeP1") === "", "cambia la contraseña y limpia los campos");
  await p.click("#nubeOut"); await p.waitForTimeout(1500);
  await entrar("ana@vivaldi.pe", "clave-ana"); ok(/incorrect/.test(await p.textContent("#nubeMsg")) && !(await p.evaluate(() => !!(window.vivaldiNube && vivaldiNube.sesion))), "la contraseña anterior ya no sirve");
  await p.evaluate(() => { const d = document.querySelector("#nubeDlg"); if (d) d.hidden = true; });
  await entrar("ana@vivaldi.pe", "NuevaClaveAna2027"); ok(/Conectado como Ana/.test(await p.textContent("#nubeMsg")), "entra con la nueva contraseña");
  ok(!errs.length, "sin errores de página " + errs.slice(0, 2).join(" | "));
  await fetch(M + "/__prueba/restablecer", {method: "POST", headers: {apikey: "anon-test-key"}});
  await b.close(); srv.close(); })();
