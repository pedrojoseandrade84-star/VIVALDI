// Visor del CRM de presentación: arma las páginas guardadas dentro del archivo (web, portal, proyectos, 3D, simulador)
// y las abre en un visor o en otra pestaña. Diseño y desarrollo: Pedrojose Andrade Paredes
(function () {
  "use strict";
  const PK = {}; document.querySelectorAll('script[data-pk]').forEach(s => PK[s.dataset.pk] = s);
  const AS = {}; document.querySelectorAll('script[data-as]').forEach(s => AS[s.dataset.as] = s);
  const CRM = "software/planicie-herramienta-final.html";
  const PUBLICO = p => { p = p.replace(/^\/+/, "");
    if (p === "" || p === "index.html") return "web/Vivaldi-web-final.html";
    if (p === "portal.html") return "web/portal.html";
    if (p === "crm" || p === "crm/" || p === "crm/index.html") return CRM;
    const m = p.match(/^proyectos\/(.+\.html)$/); if (m) return /^(explorar-|showroom)/.test(m[1]) ? "experiencia/" + m[1] : "landings/" + m[1];
    return p; };
  function resolver(href, base) {
    const u = new URL(href, "https://paquete.local/" + (base || CRM));
    let p = decodeURIComponent(u.pathname).replace(/^\/+/, "");
    if (/^\//.test(href)) p = PUBLICO(href.split(/[?#]/)[0]);
    if (p.endsWith("/")) p = {"landings/": "web/Vivaldi-web-final.html", "web/": "web/Vivaldi-web-final.html", "proyectos/": "web/Vivaldi-web-final.html"}[p] || p;
    return {p, q: u.search, h: u.hash};
  }
  const existe = p => p === CRM || !!PK[p];
  const relativo = h => h && !/^(#|[a-z][a-z0-9+.-]*:|\/\/)/i.test(h);

  async function texto(p) {
    const b64 = PK[p].textContent.trim(), bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"));
    return await new Response(s).text();
  }
  const ayudante = (p, q) => `<script>window.__pkProt="file:";window.__pkQ=${JSON.stringify(q || "")};window.__pkBase=${JSON.stringify(p)};
(function(){var rel=function(h){return h&&!/^(#|[a-z][a-z0-9+.-]*:|\\/\\/)/i.test(h)};
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a||e.defaultPrevented)return;var h=a.getAttribute("href");
if(!rel(h)&&!/^\\/[^\\/]/.test(h))return;e.preventDefault();parent.postMessage({pk:"abrir",href:h,base:window.__pkBase},"*");if(opener&&opener!==parent)opener.postMessage({pk:"abrir",href:h,base:window.__pkBase},"*");},false);
var o=window.open;window.open=function(u,t,f){if(typeof u==="string"&&(rel(u)||/^\\/[^\\/]/.test(u))){(opener||parent).postMessage({pk:"abrir",href:u,base:window.__pkBase},"*");return null}return o.apply(window,arguments)};})();<\/script>`;
  // recursos guardados comprimidos (modelos 3D y cielos): se descomprimen una vez y quedan en memoria
  const crudo = {};
  async function recurso(i) { const el = AS[i]; if (!("z" in el.dataset)) return el.textContent.trim(); if (crudo[i]) return crudo[i];
    const bin = atob(el.textContent.trim()), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
    const out = new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    let b = ""; for (let k = 0; k < out.length; k += 0x8000) b += String.fromCharCode.apply(null, out.subarray(k, k + 0x8000));
    return crudo[i] = btoa(b); }
  const urls = [];
  async function armar(p, q, h) {
    let s = await texto(p);
    const R = [...new Set([...s.matchAll(/§§R(\d+)§§/g)].map(m => m[1]))], V = {}; await Promise.all(R.map(async i => V[i] = await recurso(i)));
    s = s.replace(/§§A(\d+)§§/g, (m, i) => "data:" + AS[i].dataset.m + ";base64," + AS[i].textContent.trim())
         .replace(/§§R(\d+)§§/g, (m, i) => V[i]);
    const a = ayudante(p, q), k = s.search(/<head[^>]*>/i);
    s = k >= 0 ? s.replace(/<head[^>]*>/i, x => x + a) : a + s;
    const u = URL.createObjectURL(new Blob([s], {type: "text/html"})); urls.push(u); while (urls.length > 6) URL.revokeObjectURL(urls.shift());
    return u + (h || "");
  }

  // ---------- visor dentro del CRM ----------
  const NOMBRES = {"web/Vivaldi-web-final.html": "Web de Vivaldi", "web/portal.html": "Mi Vivaldi (portal de venta en línea)", "experiencia/showroom.html": "Casa modelo 3D", "simulador/Simulador-3D-Lotes-Vivaldi.html": "Simulador de construcción"};
  const nombre = p => NOMBRES[p] || (p.startsWith("experiencia/explorar-") ? "Elegir lote en 3D · " + p.slice(21, -5) : p.startsWith("landings/") ? "Página del proyecto · " + p.slice(9, -5) : p);
  const css = document.createElement("style");
  css.textContent = `#pkV{position:fixed;inset:0;z-index:2147483000;background:#0D1F2B;display:none;flex-direction:column}#pkV.on{display:flex}
#pkV header{display:flex;align-items:center;gap:8px;padding:8px 10px;background:#0D1F2B;color:#fff;font:600 14px/1.2 system-ui,-apple-system,sans-serif}
#pkV header b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
#pkV button{font:inherit;font-size:13px;min-height:36px;padding:0 14px;border-radius:8px;border:1px solid rgba(255,255,255,.28);background:transparent;color:#fff;cursor:pointer}
#pkV button:hover{background:rgba(255,255,255,.1)}#pkV button:disabled{opacity:.4;cursor:default}
#pkV iframe{flex:1;border:0;width:100%;background:#fff}#pkV .pk-c{display:none;position:absolute;inset:52px 0 0;place-items:center;color:#fff;font:14px system-ui,sans-serif}#pkV.cargando .pk-c{display:grid}`;
  document.head.appendChild(css);
  const V = document.createElement("div"); V.id = "pkV"; V.setAttribute("role", "dialog"); V.setAttribute("aria-modal", "true"); V.setAttribute("aria-label", "Visor");
  V.innerHTML = `<header><button type="button" id="pkAtras" disabled>Atrás</button><b id="pkT"></b><button type="button" id="pkTab">Abrir en otra pestaña</button><button type="button" id="pkX">Cerrar</button></header><div class="pk-c">Abriendo…</div><iframe title="Página" allow="xr-spatial-tracking; fullscreen; accelerometer; gyroscope" allowfullscreen></iframe>`;
  document.body.appendChild(V);
  const fr = V.querySelector("iframe"); let pila = [];
  async function ver(r, apilar = true) {
    if (r.p === CRM) { cerrar(); return; }
    if (!PK[r.p]) { (typeof toast === "function" ? toast : alert)("Esa página no viene en este archivo"); return; }
    V.classList.add("on", "cargando"); document.documentElement.style.overflow = "hidden";
    V.querySelector("#pkT").textContent = nombre(r.p); if (apilar) pila.push(r); V.querySelector("#pkAtras").disabled = pila.length < 2;
    fr.src = await armar(r.p, r.q, r.h); fr.onload = () => V.classList.remove("cargando"); V.querySelector("#pkX").focus();
  }
  function cerrar() { V.classList.remove("on", "cargando"); fr.src = "about:blank"; pila = []; document.documentElement.style.overflow = ""; }
  V.querySelector("#pkX").onclick = cerrar;
  V.querySelector("#pkAtras").onclick = () => { if (pila.length > 1) { pila.pop(); ver(pila[pila.length - 1], false); } };
  V.querySelector("#pkTab").onclick = () => { const r = pila[pila.length - 1]; if (r) pestana(r); };
  addEventListener("keydown", e => { if (e.key === "Escape" && V.classList.contains("on")) cerrar(); });

  // en otra pestaña: se abre al instante (permiso del clic) y luego se carga la página
  const ventanas = new Set();
  function pestana(r) { const w = window.__pkOpen.call(window, "about:blank", "_blank"); if (!w) { ver(r); return; }
    try { w.document.title = "Abriendo…"; w.document.body.style.cssText = "font:15px system-ui;padding:24px"; w.document.body.textContent = "Abriendo " + nombre(r.p) + "…"; } catch (e) {}
    ventanas.add(w); armar(r.p, r.q, r.h).then(u => { w.location.href = u; }); }

  // ---------- lo que abre el CRM ----------
  window.__pkOpen = window.open;
  window.open = function (u, t, f) { if (typeof u === "string" && relativo(u)) { const r = resolver(u); if (existe(r.p)) { pestana(r); return null; } } return window.__pkOpen.apply(window, arguments); };
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("a[href]"); if (!a || V.contains(a)) return; const h = a.getAttribute("href"); if (!relativo(h)) return;
    const r = resolver(h); if (!existe(r.p) || r.p === CRM) return; e.preventDefault(); (a.target === "_blank" || e.metaKey || e.ctrlKey) ? pestana(r) : ver(r); }, true);
  // marcos del CRM (3D y accesos): su ruta relativa se cambia por la página armada
  function marco(f) { if (f === fr || f.dataset.pkHecho === f.getAttribute("src")) return; const s = f.getAttribute("src"); if (!relativo(s)) return; const r = resolver(s); if (!PK[r.p]) return;
    f.setAttribute("src", "about:blank"); armar(r.p, r.q, r.h).then(u => { f.dataset.pkHecho = u; f.setAttribute("src", u); }); }
  new MutationObserver(ms => ms.forEach(m => { if (m.type === "attributes" && m.target.tagName === "IFRAME") marco(m.target);
    m.addedNodes && m.addedNodes.forEach(n => { if (n.tagName === "IFRAME") marco(n); else if (n.querySelectorAll) n.querySelectorAll("iframe[src]").forEach(marco); }); }))
    .observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ["src"]});
  document.querySelectorAll("iframe[src]").forEach(marco);
  // enlaces dentro de las páginas abiertas: siguen en el mismo marco o pestaña
  addEventListener("message", e => { const d = e.data; if (!d || d.pk !== "abrir") return; const r = resolver(d.href, d.base); if (r.p === CRM) { cerrar(); return; }
    if (!existe(r.p)) return;
    if (e.source === fr.contentWindow) { ver(r); return; }
    armar(r.p, r.q, r.h).then(u => { try { e.source.location.href = u; } catch (x) { ver(r); } }); });
  window.vvPaquete = {paginas: Object.keys(PK), ver: (href) => ver(PK[href] ? {p: href, q: "", h: ""} : resolver(href)), cerrar, resolver};
})();
