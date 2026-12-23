// crear-usuarios.py contra un servidor simulado (auth admin y perfiles): alta desde CSV, nombres repetidos,
// lista, contraseña nueva, desactivar y activar. Las contraseñas no salen por pantalla.
// Uso: node tusuarios.js   (no necesita la base)
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), {execFile} = require("child_process");
const ok = (c, m) => { console.log((c ? "OK   " : "FAIL ") + m); if (!c) process.exitCode = 1; };
const PY = path.resolve(__dirname, "../../../entregables/servidor-local/crear-usuarios.py"), D = fs.mkdtempSync(path.join(os.tmpdir(), "vvus-"));
fs.writeFileSync(D + "/.env", "SERVICE_ROLE_KEY=clave-servicio\n");
const U = [], P = {}, LOG = []; let n = 0;
const srv = http.createServer((q, r) => { let b = ""; q.on("data", c => b += c); q.on("end", () => {
  const u = new URL(q.url, "http://x"), j = b ? JSON.parse(b) : null, send = (s, o) => { r.writeHead(s, {"Content-Type": "application/json"}); r.end(o === undefined ? "" : JSON.stringify(o)); };
  LOG.push(q.method + " " + u.pathname); if (q.headers.authorization !== "Bearer clave-servicio") return send(401, {msg: "no"});
  if (u.pathname === "/auth/v1/admin/users" && q.method === "POST") { if (U.some(x => x.email === j.email)) return send(422, {msg: "ya existe"}); const x = {id: "u" + (++n), email: j.email, password: j.password}; U.push(x); return send(200, x); }
  if (u.pathname === "/auth/v1/admin/users" && q.method === "GET") return send(200, {users: U.map(x => ({id: x.id, email: x.email}))});
  const m = u.pathname.match(/^\/auth\/v1\/admin\/users\/(\w+)$/); if (m && q.method === "PUT") { const x = U.find(y => y.id === m[1]); if (!x) return send(404, {}); Object.assign(x, j); return send(200, {id: x.id}); }
  if (u.pathname === "/rest/v1/perfiles" && q.method === "POST") { P[j.id] = j; return send(201); }
  if (u.pathname === "/rest/v1/perfiles" && q.method === "GET") return send(200, Object.values(P));
  if (u.pathname === "/rest/v1/perfiles" && q.method === "PATCH") { const id = u.searchParams.get("id").replace("eq.", ""); Object.assign(P[id], j); return send(204); }
  send(404, {}); }); }).listen(54406, async () => {
  // asíncrono: el servidor simulado corre en este mismo proceso y tiene que poder responder
  const run = (...a) => new Promise(res => execFile("python3", [PY, ...a], {encoding: "utf8", env: Object.assign({}, process.env, {VIVALDI_ENV: D + "/.env", VIVALDI_API: "http://127.0.0.1:54406", VIVALDI_CLAVES: D + "/claves.txt"})},
    (e, out, err) => res(e ? "ERROR " + (out || "") + (err || "") : out)));
  fs.writeFileSync(D + "/rep.csv", "correo,nombre,rol\nana@vivaldi.local,Ana Flores,asesor\nana2@vivaldi.local,ana  flores,asesor\n");
  const r0 = await run(D + "/rep.csv");
  ok(/repetido en el archivo/.test(r0) && U.length === 0, "nombre repetido en el archivo: se detiene sin crear a nadie");
  fs.writeFileSync(D + "/u.csv", "correo,nombre,rol\nana@vivaldi.local,Ana Flores,asesor\njefa@vivaldi.local,Jefa Comercial,jefatura\nmal-correo,Sin Correo,asesor\nx@vivaldi.local,Rol Raro,vendedor\n");
  const r1 = await run(D + "/u.csv"), claves = fs.readFileSync(D + "/claves.txt", "utf8");
  ok(/2 creados, 2 con problemas/.test(r1) && U.length === 2 && P.u1.nombre === "Ana Flores" && P.u2.rol === "jefatura", "crea 2 usuarios con su perfil y omite correo y rol inválidos");
  ok(!U.some(x => r1.includes(x.password)) && U.every(x => claves.includes(x.password)), "las contraseñas no salen por pantalla: quedan en el archivo de claves");
  ok((fs.statSync(D + "/claves.txt").mode & 0o777) === 0o600, "el archivo de claves tiene permisos 600");
  fs.writeFileSync(D + "/u2.csv", "correo,nombre,rol\nana.f@vivaldi.local,ANA FLORES,asesor\n");
  ok(/ya existe un usuario con el nombre/.test(await run(D + "/u2.csv")) && U.length === 2, "no crea otro usuario con un nombre que ya existe");
  const l = await run("--lista"); ok(/ana@vivaldi.local\s+Ana Flores\s+asesor\s+activo/.test(l) && /jefa@vivaldi.local/.test(l), "--lista muestra correo, nombre, rol y estado");
  const antes = U[0].password, r2 = await run("--nueva-clave", "ANA@vivaldi.local");
  ok(U[0].password !== antes && !r2.includes(U[0].password) && fs.readFileSync(D + "/claves.txt", "utf8").includes(U[0].password), "--nueva-clave cambia la contraseña y la deja en el archivo, no en pantalla");
  await run("--desactivar", "ana@vivaldi.local"); ok(P.u1.activo === false && U[0].ban_duration === "876000h", "--desactivar quita el acceso y bloquea el ingreso");
  ok(/INACTIVO/.test(await run("--lista")), "la lista muestra al usuario como INACTIVO");
  await run("--activar", "ana@vivaldi.local"); ok(P.u1.activo === true && U[0].ban_duration === "none", "--activar lo vuelve a habilitar");
  ok(/No existe un usuario/.test(await run("--desactivar", "nadie@vivaldi.local")), "avisa si el correo no existe");
  srv.close(); fs.rmSync(D, {recursive: true, force: true}); });
