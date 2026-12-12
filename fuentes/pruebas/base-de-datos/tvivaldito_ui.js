// Vivaldito en la herramienta: ícono de robot, nombre, respuestas del servidor con la sesión de la persona, texto escapado,
// botones a la pantalla relacionada, respaldo local si el servidor está apagado o sin sesión, y sin la palabra «IA».
// Uso: node tvivaldito_ui.js <herramienta.html>   (mock.js en 54321 y base reiniciada)
const {chromium} = require("playwright"); const M = "http://127.0.0.1:54321";
const W = "http://127.0.0.1:54403", F = W + "/herramienta.html";
const srv = require("http").createServer((q, r) => { if (q.url.split("?")[0].split("#")[0] !== "/herramienta.html") { r.writeHead(404); return r.end(); }
  r.writeHead(200, {"Content-Type": "text/html; charset=utf-8"}); require("fs").createReadStream(process.argv[2]).pipe(r); }).listen(54403);
const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) process.exitCode = 1; };
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({viewport: {width: 1440, height: 900}}); const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept());
  const fuera = [], PED = []; let modo = "ok";
  await p.route(/^https?:/, r => { const u = r.request().url(); if (u.startsWith(W)) return r.continue();
    if (u.startsWith(M + "/functions/v1/vivaldito")) { PED.push({auth: r.request().headers()["authorization"] || "", body: JSON.parse(r.request().postData() || "{}")});
      if (modo === "apagado") return r.fulfill({status: 503, contentType: "application/json", body: JSON.stringify({apagado: true, error: "Vivaldito con modelo de lenguaje está apagado en el servidor"})});
      return r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({respuesta: "Llama primero a estos clientes:\n- Lucía Paredes, contacto vencido hace 2 días\n- <img src=x onerror=alert(1)> Mario\nDespués revisa tus visitas.", modulos: ["hoy", "cartera"], usados: 1, tope: 80})}); }
    if (u.startsWith(M)) return r.continue(); fuera.push(u); return r.abort(); });
  await p.addInitScript(cfg => { if (!localStorage.getItem("nube-config")) localStorage.setItem("nube-config", cfg); }, JSON.stringify({url: M, key: "anon-test-key"}));
  await p.goto(F + "?espacio=ventas"); await p.waitForTimeout(1500);
  // sin sesión: responde el motor local y no llama al servidor
  await p.evaluate(() => VV_ESP.cambiar("ventas")); await p.waitForTimeout(200);
  ok(await p.evaluate(() => !!document.querySelector("#vaBtn svg") && /Vivaldito/.test(document.querySelector("#vaBtn").textContent)), "botón con ícono de robot y el nombre Vivaldito");
  await p.click("#vaBtn"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelector("#vaT").textContent === "Vivaldito" && !!document.querySelector("#vaP .va-av svg")), "panel con el título Vivaldito y el robot");
  ok(/Asistente virtual 24\/7/.test(await p.textContent("#vaSub")) && /respuestas rápidas/.test(await p.textContent("#vaSub")), "sin sesión: asistente 24/7 en modo de respuestas rápidas");
  await p.evaluate(() => vvAsistente.preguntar("lotes disponibles")); await p.waitForTimeout(300);
  ok(PED.length === 0 && /Lotes disponibles por proyecto/.test(await p.textContent("#vaL")), "sin sesión: responde con los datos del equipo, sin llamar al servidor");
  await p.evaluate(() => vvAsistente.cerrar());
  // con sesión de Ana: las preguntas abiertas van al servidor con su token
  await p.evaluate(() => document.querySelector("#nubeBtn").click()); await p.fill("#nubeMail", "ana@vivaldi.pe"); await p.fill("#nubePass", "clave-ana"); await p.click("#nubeGo"); await p.waitForTimeout(2200);
  await p.evaluate(() => { const d = document.querySelector("#nubeDlg"); if (d) d.hidden = true; });
  ok(await p.evaluate(() => vvAsistente.modeloListo()), "con sesión: Vivaldito usa el servidor");
  await p.evaluate(() => vvAsistente.abrir()); await p.waitForTimeout(300);
  const n0 = await p.$$eval("#vaL .va-m", x => x.length);
  await p.fill("#vaQ", "¿A quién debería llamar primero hoy?"); await p.press("#vaQ", "Enter"); await p.waitForTimeout(600);
  ok(PED.length === 1 && /^Bearer .{10,}/.test(PED[0].auth) && PED[0].auth !== "Bearer anon-test-key", "envía la pregunta con la sesión de la persona (no con la clave pública)");
  ok(PED[0].body.mensaje === "¿A quién debería llamar primero hoy?" && Array.isArray(PED[0].body.historial), "envía el mensaje y el historial");
  const ult = await p.evaluate(() => { const m = [...document.querySelectorAll("#vaL .va-m.as")].pop(); return {li: m.querySelectorAll("li").length, img: m.querySelectorAll("img").length, txt: m.textContent, btn: [...m.querySelectorAll("button")].map(x => x.textContent)}; });
  ok(ult.li === 2 && /Lucía Paredes/.test(ult.txt) && /Después revisa/.test(ult.txt), "muestra la respuesta con su lista");
  ok(ult.img === 0 && /<img src=x/.test(ult.txt), "el texto del modelo se muestra escapado (no inyecta HTML)");
  ok(ult.btn.some(x => /Agenda y alertas/.test(x)) && !ult.btn.some(x => /Cartera/.test(x)) && ult.btn.some(x => /Pedir ayuda a una persona/.test(x)), "ofrece abrir la pantalla relacionada solo si la persona tiene acceso, y pedir ayuda");
  ok(/con tus permisos/.test(ult.txt), "indica la fuente: datos del CRM con tus permisos");
  ok(!(await p.$("#vaPen")), "quita el indicador «revisando el CRM» al responder");
  // las acciones y el resumen se resuelven en la herramienta, sin gastar consultas
  await p.evaluate(() => vvAsistente.preguntar("mi resumen de hoy")); await p.waitForTimeout(300);
  ok(PED.length === 1, "el resumen del día lo arma la herramienta (no llama al servidor)");
  // segunda pregunta: lleva el historial de la primera
  await p.evaluate(() => vvAsistente.preguntar("¿y después de eso?")); await p.waitForTimeout(500);
  ok(PED.length === 2 && PED[1].body.historial.length === 2 && PED[1].body.historial[0].rol === "yo", "la conversación sigue: manda el turno anterior");
  // servidor apagado: respaldo local y no insiste
  modo = "apagado"; await p.evaluate(() => vvAsistente.preguntar("lotes disponibles por favor")); await p.waitForTimeout(500);
  ok(/Lotes disponibles por proyecto/.test(await p.textContent("#vaL")) && /respuesta rápida/.test(await p.textContent("#vaL")), "servidor apagado: responde el motor local y lo indica");
  await p.evaluate(() => vvAsistente.preguntar("visitas de hoy")); await p.waitForTimeout(400);
  ok(PED.length === 3 && !(await p.evaluate(() => vvAsistente.modeloListo())), "después de un «apagado» no vuelve a llamar al servidor por un rato");
  ok(/respuestas rápidas/.test(await p.textContent("#vaSub")), "la cabecera avisa que está en respuestas rápidas");
  const todo = await p.evaluate(() => document.querySelector("#vaP").innerText + " " + document.querySelector("#vaBtn").innerText);
  ok(!/\bIA\b/.test(todo), "sin la palabra «IA» en Vivaldito");
  ok(!fuera.length, "no sale a internet desde el navegador " + fuera.slice(0, 2).join(" "));
  ok(!errs.length, "sin errores de página " + errs.slice(0, 2).join(" | "));
  await fetch(M + "/__prueba/restablecer", {method: "POST", headers: {apikey: "anon-test-key"}});
  await b.close(); srv.close(); })();
