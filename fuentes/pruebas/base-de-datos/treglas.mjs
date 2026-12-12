// Reglas de la base (actualización de diciembre de 2026): colecciones nuevas, rol cobranza, lotes bloqueados y traspaso de cartera.
// Uso: bash reiniciar.sh && node treglas.mjs   (PostgreSQL de prueba en /var/tmp/vvpg, puerto 5544)
import {execFileSync} from "child_process";
const PG = ["-h", "/var/tmp/vvpg", "-p", "5544", "-U", "postgres", "-d", "vv", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1"];
const U = {ana: "00000000-0000-0000-0000-00000000000a", beto: "00000000-0000-0000-0000-00000000000b", jefa: "00000000-0000-0000-0000-00000000000c", mkt: "00000000-0000-0000-0000-00000000000e", cob: "00000000-0000-0000-0000-00000000000f"};
const q = (who, s) => { const pre = who ? `begin; set local role authenticated; set local request.jwt.claim.sub = '${U[who]}';` : "begin;";
  try { return {ok: true, out: execFileSync("psql", [...PG, "-c", `${pre} ${s}; commit;`], {encoding: "utf8", stdio: ["ignore", "pipe", "pipe"]}).trim()}; }
  catch (e) { return {ok: false, err: (e.stderr || "").replace(/^.*ERROR:\s*/s, "").trim()}; } };
let ok = 0, fail = 0; const t = (n, c, extra = "") => { if (c) { ok++; console.log("OK  ", n); } else { fail++; console.log("FAIL", n, extra); } };
const J = o => "'" + JSON.stringify(o).replace(/'/g, "''") + "'::jsonb";
const H = Date.now() + 24 * 3600e3, BA = {hasta: H, por: "Ana Flores", desde: Date.now()};

// usuario de cobranza
q(null, `insert into auth.users values ('${U.cob}', 'cobranza@vivaldi.pe') on conflict do nothing; insert into perfiles (id, nombre, rol, activo) values ('${U.cob}', 'Carla Cobranza', 'cobranza', true) on conflict (id) do nothing`);

// 1) colecciones nuevas
for (const c of ["metas", "descuentos", "postventa", "referidos", "contenido", "marketing", "firmas", "tareas", "palabras", "gestiones", "consultas"]) {
  const r = q("ana", `insert into registros (id, coleccion, contenido) values ('${c}:prueba-ana', '${c}', ${J({id: "x", k: "x"})})`);
  t(`se guarda la colección ${c}`, r.ok, r.err);
}
t("una colección desconocida se rechaza", !q("ana", `insert into registros (id, coleccion, contenido) values ('otra:1', 'otra', '{}')`).ok);

// 2) compartidas: Beto ve las tareas y el banco de palabras de Ana, pero no sus descuentos ni sus consultas al asistente
const ve = (who, id) => q(who, `select count(*) from registros where id = '${id}'`).out === "1";
t("las tareas son del equipo", ve("beto", "tareas:prueba-ana"));
t("el banco de palabras es del equipo", ve("beto", "palabras:prueba-ana"));
t("los descuentos de Ana no los ve Beto", !ve("beto", "descuentos:prueba-ana"));
t("las consultas al asistente de Ana no las ve Beto", !ve("beto", "consultas:prueba-ana"));
t("la jefatura ve las consultas al asistente", ve("jefa", "consultas:prueba-ana"));
t("Beto puede actualizar una tarea del equipo", q("beto", `update registros set contenido = ${J({id: "x", estado: "Hecha"})} where id = 'tareas:prueba-ana' returning 1`).out === "1");
t("Beto no puede cambiar las metas", q("beto", `update registros set contenido = '{}' where id = 'metas:prueba-ana' returning 1`).out === "");
t("marketing puede aprobar contenido", q("mkt", `update registros set contenido = ${J({id: "x", estado: "Aprobado"})} where id = 'contenido:prueba-ana' returning 1`).out === "1");

// 3) rol cobranza: ve clientes y cobranzas de todos, no ve marketing de otros ni descuentos
q("ana", `insert into registros (id, coleccion, contenido) values ('clientes:a:c1', 'clientes', ${J({id: "c1", name: "Rosa Vargas", adv: "Ana Flores"})})`);
q("ana", `insert into registros (id, coleccion, contenido) values ('cobranza:a:k1', 'cobranza', ${J({id: "k1", name: "Rosa Vargas"})})`);
t("cobranza ve los clientes", ve("cob", "clientes:a:c1"));
t("cobranza ve las cobranzas", ve("cob", "cobranza:a:k1"));
t("cobranza no ve descuentos", !ve("cob", "descuentos:prueba-ana"));
t("cobranza registra el pago de una cuota", q("cob", `update registros set contenido = ${J({id: "k1", name: "Rosa Vargas", pagado: 1})} where id = 'cobranza:a:k1' returning 1`).out === "1");
t("cobranza no edita el cliente", q("cob", `update registros set contenido = '{}' where id = 'clientes:a:c1' returning 1`).out === "");
t("Beto no ve los clientes de Ana", !ve("beto", "clientes:a:c1"));

// 4) lotes bloqueados
const lote = (id, st, bloq, client = "Rosa Vargas") => J(Object.assign({id, proj: "La Planicie de Asia", lot: id, st, client}, bloq ? {bloq} : {}));
t("Ana bloquea un lote a su nombre", q("ana", `insert into registros (id, coleccion, contenido) values ('lotes:L1', 'lotes', ${lote("L1", "Bloqueado", BA)})`).ok);
let r = q("beto", `update registros set contenido = ${lote("L1", "Separado", null, "Otro")} where id = 'lotes:L1'`);
t("Beto no puede separar un lote bloqueado por Ana", !r.ok && /bloqueado por Ana Flores/.test(r.err), r.err);
r = q("beto", `update registros set contenido = ${lote("L1", "Disponible", null)} where id = 'lotes:L1'`);
t("Beto no puede liberar un lote bloqueado por Ana", !r.ok, r.err);
r = q("beto", `update registros set contenido = ${J({id: "L1", proj: "La Planicie de Asia", lot: "L1", st: "Bloqueado", client: "Rosa Vargas", bloq: BA, nota: "x"})} where id = 'lotes:L1' returning 1`);
t("Beto puede cambiar otros datos sin tocar el bloqueo", r.ok && r.out === "1", r.err);
t("Ana puede separar su lote bloqueado", q("ana", `update registros set contenido = ${lote("L1", "Separado", null)} where id = 'lotes:L1'`).ok);
r = q("beto", `insert into registros (id, coleccion, contenido) values ('lotes:L2', 'lotes', ${lote("L2", "Bloqueado", {hasta: H, por: "Ana Flores"})})`);
t("nadie bloquea a nombre de otra persona", !r.ok, r.err);
for (const n of [3, 4, 5]) q("beto", `insert into registros (id, coleccion, contenido) values ('lotes:L${n}', 'lotes', ${lote("L" + n, "Bloqueado", {hasta: H, por: "Beto Ruiz"})})`);
r = q("beto", `insert into registros (id, coleccion, contenido) values ('lotes:L6', 'lotes', ${lote("L6", "Bloqueado", {hasta: H, por: "Beto Ruiz"})})`);
t("máximo 3 bloqueos por persona", !r.ok && /3 lotes/.test(r.err), r.err);
t("Beto extiende uno de sus bloqueos", q("beto", `update registros set contenido = ${lote("L3", "Bloqueado", {hasta: H + 24 * 3600e3, por: "Beto Ruiz"})} where id = 'lotes:L3'`).ok);
r = q("beto", `insert into registros (id, coleccion, contenido) values ('lotes:L3', 'lotes', ${lote("L3", "Bloqueado", {hasta: H + 24 * 3600e3, por: "Beto Ruiz"})}) on conflict (id) do update set contenido = excluded.contenido`);
t("la subida «crear o actualizar» de un lote ya existente funciona", r.ok, r.err);
t("un bloqueo vencido lo puede liberar cualquiera", (() => { q(null, `update registros set contenido = ${lote("L4", "Bloqueado", {hasta: Date.now() - 1000, por: "Beto Ruiz"})} where id = 'lotes:L4'`);
  return q("ana", `update registros set contenido = ${lote("L4", "Disponible", null)} where id = 'lotes:L4'`).ok; })());
t("gerencia libera un lote bloqueado por otro", q("jefa", `update registros set contenido = ${lote("L5", "Disponible", null)} where id = 'lotes:L5'`).ok);

// 5) traspaso de cartera
r = q("ana", `select traspasar_clientes('["c1"]'::jsonb, 'Beto Ruiz')`);
t("un asesor no puede traspasar", !r.ok && /No autorizado/.test(r.err), r.err);
r = q("jefa", `select traspasar_clientes('["c1"]'::jsonb, 'Beto Ruiz')`);
t("la jefatura traspasa el cliente", r.ok && r.out === "1", r.err || r.out);
t("Beto ve el cliente traspasado", ve("beto", "clientes:a:c1"));
t("el cliente indica su nuevo asesor", q("beto", `select contenido->>'adv' from registros where id = 'clientes:a:c1'`).out === "Beto Ruiz");
t("Ana ya no ve el cliente", !ve("ana", "clientes:a:c1"));
t("un asesor no puede cambiarse el dueño por su cuenta", (() => { q("beto", `update registros set asesor = '${U.ana}' where id = 'clientes:a:c1'`); return q(null, `select asesor from registros where id = 'clientes:a:c1'`).out === U.beto; })());
r = q("jefa", `select traspasar_clientes('["c1"]'::jsonb, 'Nadie')`);
t("traspasar a alguien que no existe avisa", !r.ok && /No hay un usuario activo/.test(r.err), r.err);
t("el traspaso queda en el historial", +q(null, `select count(*) from historial where registro = 'clientes:a:c1'`).out >= 2);

console.log(`\n${ok} OK, ${fail} FAIL`); process.exit(fail ? 1 : 0);
