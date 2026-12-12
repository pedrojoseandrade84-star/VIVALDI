// Función "conversiones": avisa a Meta (API de conversiones) qué interesados avanzaron en el embudo, para que los anuncios busquen personas parecidas.
// Diseño y desarrollo: Pedrojose Andrade Paredes
//
// ESTADO: escrita y revisada, SIN PROBAR con una cuenta real de Meta. Antes de activarla, probar con el «Código de prueba» del Administrador de eventos
// (secreto META_TEST_CODE) y confirmar que los eventos aparecen. Nada se envía si el servidor está en modo interno (MODO_INTERNO=si).
//
// Cómo llega la información: se crea un «Envío de salida» (Administración → Conectar datos) hacia esta función con los eventos
// «Cambios de etapa» y «Ventas registradas», y con la firma FIRMA_CONVERSIONES. La función verifica la firma, cifra el celular con SHA-256
// (Meta exige que los datos personales lleguen cifrados) y envía el evento. Nunca envía el nombre, el DNI ni montos.
//
// Secretos (solo en el servidor): META_PIXEL_ID, META_CAPI_TOKEN, FIRMA_CONVERSIONES. Opcionales: META_TEST_CODE, WHATSAPP_VERSION (versión de la API, por defecto v21.0).

const env = (k: string, d = "") => ((globalThis as any).Deno ? (globalThis as any).Deno.env.get(k) : (globalThis as any).process?.env[k]) ?? d;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), {status, headers: {"Content-Type": "application/json"}});
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
async function firmaOk(cuerpo: string, recibida: string | null) { const s = env("FIRMA_CONVERSIONES"); if (!s || !recibida) return false;
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(s), {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
  const esperada = "sha256=" + hex(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(cuerpo)));
  if (esperada.length !== recibida.length) return false; let d = 0; for (let i = 0; i < esperada.length; i++) d |= esperada.charCodeAt(i) ^ recibida.charCodeAt(i); return d === 0; }
// celular peruano en formato internacional sin «+» (como lo pide Meta antes de cifrar)
const celular = (c: string) => { const d = String(c || "").replace(/\D/g, ""); return /^9\d{8}$/.test(d) ? "51" + d : /^519\d{8}$/.test(d) ? d : d.length >= 8 ? d : ""; };
// etapas del embudo que valen como conversión (las demás no se envían)
const EVENTO: Record<string, string> = {"Visita agendada": "Visita agendada", "Separado": "Separación", "Vendido": "Venta"};

async function atender(req: Request) {
  if (req.method !== "POST") return json({error: "método no permitido"}, 405);
  const cuerpo = await req.text();
  if (!(await firmaOk(cuerpo, req.headers.get("x-vivaldi-firma")))) return json({error: "firma no válida"}, 401);
  if (env("MODO_INTERNO") === "si") return json({ok: true, enviado: false, motivo: "modo interno"});
  if (!env("META_PIXEL_ID") || !env("META_CAPI_TOKEN")) return json({error: "faltan META_PIXEL_ID o META_CAPI_TOKEN"}, 500);
  let m: any; try { m = JSON.parse(cuerpo); } catch (_) { return json({error: "cuerpo no válido"}, 400); }
  const d = m.datos || {}, nombre = m.evento === "venta" ? "Venta" : m.evento === "cliente_etapa" ? EVENTO[d.etapa] : "";
  if (!nombre) return json({ok: true, enviado: false, motivo: "evento que no es conversión"});
  const tel = celular(d.celular); if (!tel) return json({ok: true, enviado: false, motivo: "sin celular"});
  const evento: any = {event_name: nombre, event_time: Math.floor(Date.now() / 1000), action_source: "system_generated", event_id: String(m.id || ""),
    user_data: {ph: [await sha256(tel)]}, custom_data: {event_source: "crm", lead_event_source: "Sistema comercial Vivaldi"}};
  if (d.crm_id) evento.user_data.lead_id = String(d.crm_id);
  const cuerpoMeta: any = {data: [evento]}; if (env("META_TEST_CODE")) cuerpoMeta.test_event_code = env("META_TEST_CODE");
  const r = await fetch(`${env("WHATSAPP_API", "https://graph.facebook.com")}/${env("WHATSAPP_VERSION", "v21.0")}/${env("META_PIXEL_ID")}/events`, {method: "POST",
    headers: {Authorization: `Bearer ${env("META_CAPI_TOKEN")}`, "Content-Type": "application/json"}, body: JSON.stringify(cuerpoMeta)});
  const j = await r.json().catch(() => ({}));
  return r.ok ? json({ok: true, enviado: true, recibidos: j.events_received}) : json({error: (j.error && j.error.message) || "Meta respondió " + r.status}, 502);
}

if ((globalThis as any).Deno) (globalThis as any).Deno.serve(atender);
