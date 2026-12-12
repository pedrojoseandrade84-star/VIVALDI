// Prueba de Vivaldito en el servidor (funciones/vivaldito): solo con sesión, encendido explícito, permisos por rol con las reglas
// de la base (RLS), datos mínimos hacia el modelo (sin celulares), tope diario por persona y forma del pedido a la API.
// El cliente de Anthropic se reemplaza por un sustituto con la forma documentada de la API (no se llama a la API real).
import {execSync} from 'node:child_process';
const q = s => execSync(`psql -h /var/tmp/vvpg -p 5544 -U postgres -X -At -d vv -c "${s.replace(/"/g, '\\"')}"`).toString().trim();
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const M = 'http://127.0.0.1:54321';
Object.assign(process.env, {SUPABASE_URL: M, SUPABASE_ANON_KEY: 'anon-test-key', VIVALDITO_ACTIVO: '', ANTHROPIC_API_KEY: ''});

const PEDIDOS = []; let GUION = [];
const texto = t => ({id: 'msg_t', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{type: 'text', text: t}]});
const herr = (name, input) => ({id: 'msg_h', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'tool_use', content: [{type: 'tool_use', id: 'toolu_' + Math.random().toString(36).slice(2, 10), name, input}]});
globalThis.__AnthropicPrueba = {beta: {messages: {create: async p => { PEDIDOS.push(JSON.parse(JSON.stringify(p))); const r = GUION.shift(); if (!r) throw new Error('guion vacío'); return typeof r === 'function' ? r(p) : r; }}}};
const {atender, herramientas, PERMISOS} = await import('./vivaldito.mts');

const entrar = async (email, password) => { const r = await fetch(M + '/auth/v1/token?grant_type=password', {method: 'POST', headers: {apikey: 'anon-test-key', 'Content-Type': 'application/json'}, body: JSON.stringify({email, password})}); return (await r.json()).access_token; };
const pedir = async (token, body) => { const r = await atender(new Request('http://x', {method: 'POST', headers: Object.assign({'Content-Type': 'application/json'}, token ? {Authorization: 'Bearer ' + token} : {}), body: JSON.stringify(body)})); return [r.status, await r.json()]; };
const ultimoResultado = p => { const c = p.messages.at(-1).content; return JSON.parse(c[0].content); };

// datos de ejemplo: un cliente de Ana, uno de Beto (con celulares que nunca deben llegar al modelo), cartera, tareas y lotes
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b', J = '00000000-0000-0000-0000-00000000000c';
const hoy = new Date().toLocaleDateString('en-CA', {timeZone: 'America/Lima'}), antes = d => new Date(Date.parse(hoy) - d * 864e5).toISOString().slice(0, 10);
q(`insert into registros (id, coleccion, asesor, contenido) values
 ('clientes:${A}:v1','clientes','${A}','{"id":"v1","name":"Lucía Paredes","phone":"987111222","stage":"Contactado","proj":"La Planicie de Asia","adv":"Ana Flores","next":"${antes(2)}","src":"Meta","notes":"DNI 44556677"}'),
 ('clientes:${B}:v2','clientes','${B}','{"id":"v2","name":"Mario Quispe","phone":"987333444","stage":"Nuevo","proj":"Lirios del Mar de Asia","adv":"Beto Ruiz","next":"${antes(1)}","src":"Web"}'),
 ('cobranza:${J}:k1','cobranza','${J}','{"id":"k1","name":"Rosa Díaz","proj":"La Portada del Sol","sched":[{"i":1,"d":"${antes(40)}","amt":1000},{"i":2,"d":"${antes(10)}","amt":1000},{"i":3,"d":"2099-01-01","amt":1000}],"paid":{}}'),
 ('tareas:t1','tareas','${J}','{"id":"t1","titulo":"Llamar a interesados de la feria","resp":"Ana Flores","estado":"Pendiente","prio":"Alta","vence":"${antes(1)}"}'),
 ('tareas:t2','tareas','${J}','{"id":"t2","titulo":"Informe de pauta","resp":"Analítica","estado":"Pendiente","prio":"Media"}'),
 ('lotes:vl1','lotes','${J}','{"id":"vl1","proj":"La Planicie de Asia","mz":"B","lt":"4","area":"200","price":"34000","st":"Disponible"}')
 on conflict (id) do nothing`);

const ana = await entrar('ana@vivaldi.pe', 'clave-ana'), jefa = await entrar('jefa@vivaldi.pe', 'clave-jefa'), mkt = await entrar('mkt@vivaldi.pe', 'clave-mkt'), cob = await entrar('cobranza@vivaldi.pe', 'clave-cob'), baja = await entrar('baja@vivaldi.pe', 'clave-baja');
ok(ana && jefa && mkt && cob, 'sesiones de prueba');

// ---------- 1. sin sesión no responde; apagado por defecto ----------
let [st, j] = await pedir(null, {mensaje: 'hola'}); ok(st === 401, 'sin sesión: 401');
[st, j] = await pedir('anon-test-key', {mensaje: 'hola'}); ok(st === 401, 'con la clave pública (sin usuario): 401');
if (baja) { [st] = await pedir(baja, {mensaje: 'hola'}); ok(st === 401, 'usuario dado de baja: 401'); } else ok(true, 'usuario dado de baja no puede ni iniciar sesión');
[st, j] = await pedir(ana, {mensaje: 'hola'}); ok(st === 503 && j.apagado === true && PEDIDOS.length === 0, 'apagado por defecto: 503 y no llama al modelo');
[st, j] = await pedir(ana, {accion: 'estado'}); ok(st === 403, 'el estado solo lo ve gerencia');
[st, j] = await pedir(jefa, {accion: 'estado'}); ok(st === 200 && j.ok === false && /ANTHROPIC_API_KEY/.test(j.mensaje), 'estado: indica qué falta (' + j.mensaje + ')');
process.env.ANTHROPIC_API_KEY = 'clave-de-prueba'; [st, j] = await pedir(jefa, {accion: 'estado'}); ok(j.ok === false && /VIVALDITO_ACTIVO/.test(j.mensaje), 'con la clave pero sin encender: sigue apagado');
process.env.VIVALDITO_ACTIVO = 'si'; process.env.VIVALDITO_TOPE_DIA = '3'; [st, j] = await pedir(jefa, {accion: 'estado'}); ok(j.ok === true, 'encendido: estado ok');

// ---------- 2. herramientas por rol ----------
const nombres = r => herramientas(r).map(t => t.name);
ok(!nombres('marketing').includes('buscar_clientes') && !nombres('marketing').includes('cartera_mora'), 'marketing no tiene herramientas con datos de clientes ni deudas');
ok(!nombres('asesor').includes('cartera_mora') && !nombres('asesor').includes('descuentos_pendientes'), 'ventas no ve cartera ni descuentos por aprobar');
ok(nombres('cobranza').includes('cartera_mora') && nombres('jefatura').length === PERMISOS.jefatura.length, 'cobranza ve la cartera; gerencia, todo');
ok(['asesor', 'cobranza', 'marketing', 'jefatura'].every(r => herramientas(r).every(t => t.strict === true && t.input_schema.additionalProperties === false && t.input_schema.required.length === Object.keys(t.input_schema.properties).length)),
  'herramientas estrictas: todos los campos obligatorios y sin campos extra');

// ---------- 3. Ana pregunta a quién llamar: solo sus clientes y sin celulares ----------
let visto = null;
GUION = [herr('seguimientos', {}), p => { visto = ultimoResultado(p); return texto('Llama primero a Lucía Paredes: su contacto venció hace 2 días.'); }];
[st, j] = await pedir(ana, {mensaje: '¿A quién llamo hoy?', historial: [{rol: 'yo', texto: 'hola'}, {rol: 'vivaldito', texto: 'Hola Ana'}], ayuda: [{intencion: 'Ver agenda', respuesta: 'En Agenda y alertas', modulo: 'hoy'}]});
ok(st === 200 && /Lucía/.test(j.respuesta), 'responde con el texto del modelo');
ok(visto && visto.total === 1 && visto.clientes[0].nombre === 'Lucía Paredes', 'la herramienta usó la sesión de Ana: solo su cliente (no el de Beto)');
ok(j.modulos && j.modulos.includes('hoy') && j.usados === 1 && j.tope === 3, 'devuelve la pantalla relacionada y el conteo del día');
const p0 = PEDIDOS[0];
ok(p0.model === 'claude-opus-5-5' && p0.system[0].text.includes('Vivaldito') && p0.system[0].cache_control && p0.system[1].text.includes('Ana Flores') && p0.system[1].text.includes('Ventas'), 'pedido: modelo, instrucciones en caché y quién pregunta');
ok(p0.messages[0].role === 'user' && p0.messages.at(-1).content.includes('Ayuda de la herramienta') && p0.messages.every((m, i) => i === 0 || m.role !== p0.messages[i - 1].role), 'historial alternado y ayuda del banco de palabras incluida');
const todo = JSON.stringify(PEDIDOS);
ok(!/987111222|987333444|44556677|Mario Quispe/.test(todo), 'al modelo no llegan celulares, DNI, notas ni clientes de otro asesor');

// ---------- 4. marketing no puede forzar una herramienta ajena ----------
GUION = [herr('buscar_clientes', {texto: 'Lucía', etapa: null, proyecto: null}), p => { visto = ultimoResultado(p); return texto('Eso lo ve ventas.'); }];
[st, j] = await pedir(mkt, {mensaje: 'dame los datos de Lucía'});
ok(st === 200 && visto && /no tiene acceso/.test(visto.error || ''), 'marketing: la herramienta de clientes responde «sin acceso» aunque el modelo la pida');

// ---------- 5. cobranza: cartera por prioridad ----------
GUION = [herr('cartera_mora', {}), p => { visto = ultimoResultado(p); return texto('Rosa Díaz tiene 40 días de atraso.'); }];
[st, j] = await pedir(cob, {mensaje: '¿Quién está atrasado?'});
ok(visto && visto.clientes_en_mora === 1 && visto.prioridad[0].cliente === 'Rosa Díaz' && visto.prioridad[0].dias_de_atraso === 40 && visto.prioridad[0].deuda_vencida === 'S/ 2,000', 'cobranza: mora calculada (40 días, S/ 2,000 vencido)');
ok(j.modulos.includes('cartera'), 'cobranza: ofrece abrir la cartera');

// ---------- 6. tareas de Ana: las suyas, no las de analítica ----------
GUION = [herr('tareas', {}), p => { visto = ultimoResultado(p); return texto('Tienes 1 tarea vencida.'); }];
await pedir(ana, {mensaje: 'mis tareas'});
ok(visto && visto.abiertas === 1 && visto.tareas[0].vencida === true, 'tareas: solo las de Ana, marcada como vencida');

// ---------- 7. el modelo declina: respuesta amable ----------
GUION = [{id: 'msg_r', type: 'message', role: 'assistant', model: 'claude-opus-5-5', stop_reason: 'refusal', content: []}];
[st, j] = await pedir(ana, {mensaje: 'algo fuera de lugar'}); ok(st === 200 && /Pedir ayuda a una persona/.test(j.respuesta), 'si el modelo declina, sugiere pedir ayuda a una persona');

// ---------- 8. tope diario por persona ----------
GUION = [texto('ok')];
[st, j] = await pedir(ana, {mensaje: 'una más'}); ok(st === 429 && j.tope === true && PEDIDOS.length === 9, 'pasado el tope diario (3): 429 y no llama al modelo');
ok(q(`select n from vivaldito_uso where usuario = '${A}'`) === '4', 'el conteo queda en la base (sin guardar las preguntas)');

// ---------- 9. errores del proveedor: no expone detalles ----------
GUION = []; [st, j] = await pedir(jefa, {mensaje: 'resumen'}); ok(st === 502 && !/guion/.test(JSON.stringify(j)), 'falla del proveedor: 502 sin detalles internos');
[st, j] = await pedir(jefa, {mensaje: 'x'.repeat(1001)}); ok(st === 400, 'mensaje demasiado largo: 400');
