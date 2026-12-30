(async () => {
await Promise.race([Base.ajustes().then(aplicarAjustes).catch(() => {}), new Promise((r) => setTimeout(r, 2500))]); // si no responde, valen los de datos.js
const $ = (s, r = document) => r.querySelector(s);
const ic = (id) => `<span class="ic ${id}"><svg aria-hidden="true"><use href="#${id}"/></svg></span>`;
const icPago = (x) => ic(/mercado pago/i.test(x) ? "l-mp" : /transf/i.test(x) ? "i-banco" : "i-billete");
const conAlias = (x) => /transf|mercado pago/i.test(x); // los que se pagan al alias
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const plata = (n) => "$" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const { box, salsas, resenas, pagos } = AUMI;
const zonas = [...AUMI.zonas, ...(AUMI.retiro ? [{ nombre: "Lo retiro yo", precio: 0, retiro: true }] : [])];
const costo = (z) => (z.precio ? plata(z.precio) : "Sin cargo");
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wa = (texto) => `https://wa.me/${AUMI.whatsapp}?text=${encodeURIComponent(texto)}`;

// box: cuántas se están eligiendo · puesta: ya se tocó "Agregar" · inc: una salsa por cada lugar incluido
const est = { box: 1, puesta: false, inc: [], ext: Object.fromEntries(salsas.map((s) => [s.id, 0])), zona: null, pago: null };
const cupo = () => est.box * box.salsasIncluidas;
const extras = () => salsas.filter((s) => est.ext[s.id]);
const incluidas = () => salsas.map((s) => [est.inc.filter((x) => x === s.id).length, s.nombre]).filter(([n]) => n).map(([n, x]) => `${n} ${x}`);
const sumaExt = () => extras().reduce((a, s) => a + est.ext[s.id] * s.precio, 0);
const total = () => (est.puesta ? est.box * box.precio : 0) + sumaExt() + (est.puesta && est.zona ? est.zona.precio : 0);

// renglones del pedido: [qué, precio, aclaración]
const renglones = () => [
  ...(est.puesta ? [[`${est.box} × Box ${box.nombre}`, plata(est.box * box.precio), "Con " + incluidas().join(", ")]] : []),
  ...extras().map((s) => [`${est.ext[s.id]} × ${s.nombre}`, plata(est.ext[s.id] * s.precio), "Salsa adicional"]),
  ...(est.zona ? [[est.zona.retiro ? "Retiro" : `Envío a ${est.zona.nombre}`, costo(est.zona)]] : []),
];
const li = ([a, b, sub]) => `<li><span>${a}${sub ? `<small>${sub}</small>` : ""}</span><span>${b}</span></li>`;
// deja el número como lo usa WhatsApp (549 + área + número). Devuelve "" si no parece un celular completo
function celular(t) {
  let d = t.replace(/\D/g, "").replace(/^00/, "");
  if (/^\s*(\+|00)/.test(t) && !d.startsWith("54")) return /^\d{8,15}$/.test(d) ? d : "";
  if (d.length > 10) d = d.replace(/^54/, "");
  if (d.length > 10) d = d.replace(/^9/, "");
  d = d.replace(/^0/, "");
  if (d.length === 12) d = d.replace(/^(11|\d{3}|\d{4})15/, "$1");
  return /^[1-3]\d{9}$/.test(d) ? "549" + d : "";
}

// ── Textos ──
const inc = `${box.unidades} unidades + ${plural(box.salsasIncluidas, "salsa", "salsas")}`;
$("#c-nom").textContent = $("#b-nombre").textContent = box.nombre;
$("#c-det").textContent = inc;
$("#c-pre").textContent = box.disponible ? plata(box.precio) : "Sin stock";
$("#c-sal").textContent = "Desde " + plata(Math.min(...salsas.map((s) => s.precio)));
$("#b-bajada").textContent = `${box.bajada} · ${box.unidades} unidades`;
$("#ig-t").textContent = "@" + AUMI.instagram;
$("#ig").href = `https://www.instagram.com/${AUMI.instagram}/`;
$("#b-precio").textContent = plata(box.precio);
$("#f-env").textContent = `Desde ${plata(Math.min(...AUMI.zonas.map((z) => z.precio)))}${AUMI.retiro ? " o retirás sin cargo" : ""}`;
$("#wa").href = wa("¡Hola AUMI! Tengo una consulta: ");
$("#wa-box").href = wa(`¡Hola AUMI! Tengo una consulta sobre la box de ${box.nombre}: `);
if (AUMI.aviso) { $("#aviso").textContent = AUMI.aviso; $("#aviso").hidden = false; }

// ── Reseñas ──
$("#resena").href = AUMI.resenasGoogle || wa("¡Hola AUMI! Les dejo mi reseña: ");
// En computadora el cuadro de Google se abre en una ventanita y el menú queda atrás; en el celular, en otra pestaña
["#resena", "#e-res"].forEach((q) => $(q).addEventListener("click", (e) => {
  if (!AUMI.resenasGoogle || !matchMedia("(min-width:960px)").matches) return;
  const w = 560, h = 720, x = screenX + (outerWidth - w) / 2, y = screenY + (outerHeight - h) / 2;
  const v = open(AUMI.resenasGoogle, "resena-aumi", `popup,width=${w},height=${h},left=${x},top=${y}`);
  if (v) { v.focus(); e.preventDefault(); }
}));
$("#resena-t").textContent = AUMI.resenasGoogle ? "Opinar en Google" : "Dejar mi reseña";
if (resenas.length) {
  $("#lista-resenas").hidden = false;
  resenas.forEach((r) => {
    const a = document.createElement("article"), e = document.createElement("span"), p = document.createElement("p"), b = document.createElement("b");
    e.className = "est"; e.textContent = "★".repeat(r.estrellas); e.setAttribute("role", "img"); e.setAttribute("aria-label", `${r.estrellas} de 5 estrellas`);
    p.textContent = r.texto; b.textContent = r.nombre; a.append(e, p, b); $("#lista-resenas").append(a);
  });
}

// ── Armado ──
const contador = (id, nombre) => `<button type="button" data-id="${id}" data-d="-1" aria-label="Quitar ${nombre}">−</button><output>0</output><button type="button" data-id="${id}" data-d="1" aria-label="Agregar ${nombre}">+</button>`;
$("#cant-box").innerHTML = contador("box", "box");
$("#extras").innerHTML = salsas.map((s) => `<article class="salsa" data-s="${s.id}"><div class="v"><video src="${s.video}" poster="${s.dip}" muted loop playsinline preload="none" aria-hidden="true"></video></div><h3>${s.nombre}<span>${plata(s.precio)}</span></h3>${s.disponible ? `<div class="cant">${contador(s.id, s.nombre)}</div>` : "<p>Sin stock</p>"}</article>`).join("");
$("#zlista").innerHTML = zonas.map((z) => `<li><span>${z.retiro ? `Retiro en ${AUMI.retiro}` : z.nombre}</span><span>${costo(z)}</span></li>`).join("");
$("#b-dias").innerHTML = AUMI.semana.map(([d, h]) => `<li><span>${d}</span><span>${h}</span></li>`).join("");
$("#z-hora").textContent = `Entregas y retiros de ${AUMI.dias}, ${AUMI.horario} hs. Lunes cerrado. El día lo coordinamos por WhatsApp.`;
$("#zonas-op .zs").insertAdjacentHTML("beforeend", zonas.map((z, i) => `<label class="zona${z.retiro ? " ancha" : ""}"><input type="radio" name="zona" value="${i}"><span>${z.nombre}</span><span>${costo(z)}</span></label>`).join(""));

// ── Ficha: galería, pagos y desplegables ──
$("#gal").innerHTML = box.galeria.map((g) => `<div>${g.video ? `<video src="${g.video}" poster="${g.foto}" muted loop playsinline preload="none" role="img" aria-label="${g.alt}"></video>` : `<img src="${g.foto}" alt="${g.alt}">`}</div>`).join("");
$("#minis").innerHTML = box.galeria.map((g, i) => `<button type="button" data-n="${i}" aria-label="Ver ${g.video ? "video" : "foto"} ${i + 1}" class="${g.video ? "vid" : ""}"><img src="${g.foto}" alt=""></button>`).join("");
const mini = (n) => $$("#minis button").forEach((b, i) => b.setAttribute("aria-current", i === n));
mini(0);
$("#gal").addEventListener("scroll", (e) => mini(Math.round(e.target.scrollLeft / e.target.clientWidth)), { passive: true });
$("#minis").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) $("#gal").scrollTo({ left: b.dataset.n * $("#gal").clientWidth, behavior: quieto ? "auto" : "smooth" }); });

// Respuestas: un renglón por dato. "- " arma puntos, "*...*" destaca, {salsas} y {zonas} arman la lista con precios
const precios = (l) => `<ul class="precios">${l.map((x) => `<li><span>${x.nombre}</span><span>${plata(x.precio)}</span></li>`).join("")}</ul>`;
const auto = (t) => t.replace("{retiro}", AUMI.retiro).replace("{dias}", AUMI.dias).replace("{horario}", AUMI.horario).replace("{alias}", pagos.alias).replace(/^\*(.+)\*$/, "<b>$1</b>");
const respuesta = (r) => [].concat(r).map((t) => t === "{salsas}" ? precios(salsas) : t === "{zonas}" ? precios(AUMI.zonas) : t.startsWith("- ") ? `<li>${auto(t.slice(2))}</li>` : `<p>${auto(t)}</p>`).join("").replace(/(?:<li>(?:(?!<\/li>|<span>).)*<\/li>)+/g, (l) => (l.includes("<span>") ? l : `<ul class="puntos">${l}</ul>`));
const acordeon = (xs) => xs.map((x) => `<details><summary>${x.p}</summary><div class="resp">${respuesta(x.r)}</div></details>`).join("");
$("#info").innerHTML = acordeon(box.info);
$("#faq").innerHTML = acordeon(AUMI.preguntas);
$$("[data-medios]").forEach((m) => (m.innerHTML = pagos.medios.map((x) => `<li>${icPago(x)}${x}</li>`).join("")));
$$("[data-alias]").forEach((a) => (a.innerHTML = pagos.alias ? `<div class="alias"><p><small>Alias</small><b>${pagos.alias}</b><small>A nombre de ${pagos.titular}</small></p><button type="button" class="copiar" aria-live="polite">Copiar</button></div>` : ""));
$("#pagos-op .medios").insertAdjacentHTML("beforeend", pagos.medios.map((x, i) => `<label class="mp"><input type="radio" name="pago" value="${i}">${icPago(x)}${x}</label>`).join(""));
$("#pagos-op").addEventListener("change", (e) => { est.pago = pagos.medios[e.target.value]; $("#e-ped").textContent = "";
  const t = conAlias(est.pago);
  $("#paso").hidden = false; $("#alias-ped").hidden = !t;
  $("#paso-t").textContent = t ? "Vas a tener que enviar el comprobante" : "Lo confirmás por WhatsApp";
  $("#paso-d").textContent = t ? "Transferís a este alias y nos mandás la captura del comprobante por WhatsApp. En la pantalla siguiente te mostramos cómo." : "Al completar el pedido se abre WhatsApp con todo escrito. Mandá ese mensaje así lo confirmamos.";
});
document.addEventListener("click", async (e) => {
  const b = e.target.closest(".copiar");
  if (!b) return;
  try { await navigator.clipboard.writeText(pagos.alias); b.textContent = "Copiado"; }
  catch { getSelection().selectAllChildren($("b", b.parentNode)); b.textContent = "Seleccionado"; }
  setTimeout(() => (b.textContent = "Copiar"), 2000);
});

function pintarIncluidas() {
  est.inc.length = Math.min(est.inc.length, cupo());
  $("#incluidas").innerHTML = Array.from({ length: cupo() }, (_, i) => {
    const b = Math.floor(i / box.salsasIncluidas) + 1, k = (i % box.salsasIncluidas) + 1;
    const tit = "Elegí tu salsa" + (box.salsasIncluidas > 1 ? ` ${k}` : "") + (est.box > 1 ? ` para la box ${b}` : "");
    return `<fieldset class="elige"><legend>${tit}</legend><div class="ops">${salsas.map((s) => `<label class="op"><input type="radio" name="inc${i}" data-i="${i}" value="${s.id}" ${est.inc[i] === s.id ? "checked" : ""} ${s.disponible ? "" : "disabled"}><img src="${s.foto}" alt="">${s.nombre}</label>`).join("")}</div></fieldset>`;
  }).join("");
}
function pintar() {
  $$(".cant button").forEach((b) => {
    const { id, d } = b.dataset, n = id === "box" ? est.box : est.ext[id];
    if (d === "-1") b.nextElementSibling.textContent = n;
    b.disabled = d === "-1" && n <= (id === "box" ? 1 : 0);
  });
  salsas.forEach((s) => $(`[data-s="${s.id}"]`).classList.toggle("si", est.ext[s.id] > 0));
  $("#lineas").innerHTML = renglones().map(li).join("");
  $("#agregar").disabled = !box.disponible;
  $("#agregar span").textContent = box.disponible ? (est.puesta ? "Guardar" : "Agregar") : "Sin stock por ahora";
  $("#p-box").textContent = box.disponible ? plata(est.box * box.precio) : "";
  $("#s-baj").textContent = est.puesta ? "Es opcional. Tu box ya viene con la que elegiste." : "Se suman a tu box de mini cookies.";
  $("#seguir").href = est.puesta ? "#pedido" : "#box";
  $("#seguir-t").textContent = est.puesta ? (extras().length ? "Seguir" : "Seguir sin sumar") : "Elegir mi box";
  $("#p-sal").textContent = total() ? plata(total()) : "";
  $("#p-tot").textContent = $("#p-flota").textContent = plata(total());
}

// ── Pantallas ──
const vistas = $$(".vista").map((v) => v.id);
function ir() {
  let v = location.hash.slice(1);
  if (v === "estado" && !ped) v = "inicio";
  if (!vistas.includes(v)) v = "inicio";
  if (v === "pedido" && !est.puesta) { location.replace("#box"); return; }
  $$(".vista").forEach((x) => (x.hidden = x.id !== v));
  $("#flota").hidden = v !== "inicio" || !est.puesta;
  $$(".error").forEach((e) => (e.textContent = ""));
  pintar();
  pintarEstado();
  consultar();
  scrollTo(0, 0);
  if (v !== "inicio") $(`#${v} h2`).focus({ preventScroll: true });
}
addEventListener("hashchange", ir);

document.addEventListener("click", (e) => {
  const c = e.target.closest(".cant button");
  if (!c) return;
  const { id, d } = c.dataset;
  if (id === "box") { est.box += +d; if (est.inc.length < cupo()) est.puesta = false; pintarIncluidas(); } else est.ext[id] += +d;
  pintar();
});
$("#incluidas").addEventListener("change", (e) => { est.inc[+e.target.dataset.i] = e.target.value; $("#e-box").textContent = ""; pintar(); });
$("#zonas-op").addEventListener("change", (e) => { est.zona = zonas[e.target.value]; $("#l-dir").hidden = !!est.zona.retiro; $("#a-ret").hidden = !est.zona.retiro; $("#e-ped").textContent = ""; pintar(); });

const marcar = (donde, texto, sel) => { $(donde).textContent = texto; const el = $(sel); (el.closest("fieldset") || el).scrollIntoView({ block: "center", behavior: quieto ? "auto" : "smooth" }); el.focus({ preventScroll: true }); };
$("#agregar").onclick = () => {
  for (let i = 0; i < cupo(); i++) if (!est.inc[i]) return marcar("#e-box", est.box > 1 ? `Elegí la salsa para la box ${Math.floor(i / box.salsasIncluidas) + 1}.` : "Elegí tu salsa para seguir.", `[name=inc${i}]`);
  est.puesta = true;
  location.hash = "salsas";
};

// ── Seguimiento: la etapa la marca AUMI desde admin.html ──
const etapas = [
  { corto: "Enviado", t: "Falta que lo confirmemos", d: "Te escribimos por WhatsApp para confirmarlo antes de prepararlo." },
  { corto: "Recibido", t: "¡Recibimos tu pedido!", d: "Ya lo tenemos anotado. Te avisamos cuando empecemos a prepararlo." },
  { corto: "Preparando", t: "Estamos preparando tu box", d: "Estamos armando tus mini cookies y tus salsas." },
  { corto: "En camino", t: "Tu pedido va en camino", d: "Ya salió para tu casa. Estate atento a WhatsApp." },
  { corto: "Entregado", t: "¡Que lo disfrutes!", d: "Tu pedido fue entregado. Gracias por elegir AUMI." },
  { corto: "Cancelado", t: "Pedido cancelado", d: "Si tenés alguna duda, escribinos por WhatsApp." },
];
const listo = { corto: "Listo", t: "Tu pedido está listo", d: `Te esperamos en ${AUMI.retiro}, ${AUMI.horario} hs.` };
$("#a-ret").textContent = `Te esperamos en ${AUMI.retiro}, ${AUMI.horario} hs.`;
if (AUMI.tarjeta) { $("#e-sello").hidden = false; $("#e-tar").href = AUMI.tarjeta; }
let ped = null;
try { ped = JSON.parse(localStorage.getItem("aumi-pedido")); } catch {}
if (ped && Date.now() - ped.fecha > 7 * 864e5) ped = null;
const guardar = () => { try { localStorage.setItem("aumi-pedido", JSON.stringify(ped)); } catch {} };
function pintarEstado() {
  $("#f-estado").hidden = !ped || ped.etapa > 3;
  if (!ped) return;
  const e = ped.retiro && ped.etapa === 3 ? listo : etapas[ped.etapa], fin = ped.etapa === 4, num = ped.n && " " + ped.n;
  $("#f-estado-t").textContent = `Tu pedido${num}: ${e.corto.toLowerCase()}`;
  $("#e-num").textContent = `Tu pedido${num}`;
  const debe = ped.transf && !ped.pagado && ped.etapa === 0; // falta el comprobante
  $("#e-t").textContent = debe ? "Ya casi: falta tu comprobante" : e.t;
  $("#e-d").textContent = ped.etapa === 0 && (!ped.transf || !ped.clave) ? "Mandá el mensaje que se abrió en WhatsApp así lo confirmamos antes de prepararlo." : debe ? "Transferí y mandanos la captura. Después te escribimos para confirmar todo antes de prepararlo." : e.d;
  $("#e-det").hidden = !ped.lineas;
  if (ped.lineas) {
    $("#e-lin").innerHTML = [...ped.lineas, ["Total", plata(ped.total)]].map(li).join("");
    // lo que escribió el cliente entra como texto, nunca como HTML
    $("#e-dat").replaceChildren(...ped.datos.filter((x) => x[1]).map(([k, v]) => { const f = document.createElement("div"), a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = k; b.textContent = v; f.append(a, b); return f; }));
  }
  $("#aro").className = "aro" + (ped.etapa > 3 ? " fin" : "");
  $("#aro .av").style.strokeDasharray = `${[8, 28, 52, 78, 100, 0][ped.etapa]} 100`;
  $("#etapas").innerHTML = etapas.slice(1, 5).map((x, i) => `<li class="${i + 1 < ped.etapa || fin ? "ya" : i + 1 === ped.etapa ? "va" : ""}"${i + 1 === ped.etapa ? ' aria-current="step"' : ""}>${ped.retiro && i === 2 ? listo.corto : x.corto}</li>`).join("");
  $("#etapas").hidden = ped.etapa === 5;
  $("#e-pago").hidden = !ped.transf || ped.pagado || ped.etapa > 3;
  $("#e-total").textContent = plata(ped.total || 0);
  $("#e-comp").href = wa(`¡Hola AUMI! Soy ${ped.nombre}. Les mando el comprobante de mi pedido${num} por ${plata(ped.total || 0)}.`);
  const suelto = ped.etapa || !ped.msj || (ped.transf && ped.clave); // el pedido ya no depende de ese mensaje
  $("#e-wa-t").textContent = suelto ? "Escribirle a AUMI" : "Volver a abrir el mensaje";
  $("#e-wa").href = wa(suelto ? `¡Hola AUMI! Les escribo por mi pedido${num}.` : ped.msj);
  $("#e-wa").hidden = fin;
  $("#e-res").hidden = !fin;
  $("#e-res").href = $("#resena").href;
}
async function consultar() {
  if (!ped?.clave || ped.etapa > 3 || document.hidden) return;
  try {
    const r = await Base.ver(ped.clave);
    if (!r || (r.etapa === ped.etapa && r.pagado === !!ped.pagado)) return;
    Object.assign(ped, { etapa: r.etapa, pagado: r.pagado });
    guardar();
    pintarEstado();
  } catch {} // sin conexión: se reintenta en la próxima vuelta
}
setInterval(consultar, 15000);
document.addEventListener("visibilitychange", consultar);

function mensaje(n) {
  const nota = $("#nota").value.trim();
  return [
    `¡Hola AUMI! Soy ${$("#nom").value.trim()} y quiero hacer este pedido:`, "", ...(n ? [`*Pedido ${n}*`] : []),
    `*${est.box} × Box ${box.nombre}* (${plata(est.box * box.precio)})`,
    cupo() === 1 ? "Salsa incluida:" : "Salsas incluidas:", ...incluidas().map((x) => "• " + x),
    ...(extras().length ? ["", "Salsas adicionales:", ...extras().map((s) => `• ${est.ext[s.id]} ${s.nombre} (${plata(est.ext[s.id] * s.precio)})`)] : []), "",
    ...(est.zona.retiro ? ["Lo paso a retirar"] : [`Envío: ${est.zona.nombre} (${plata(est.zona.precio)})`, `Dirección: ${$("#dir").value.trim()}`]), `Pago: ${est.pago}`, `Mi WhatsApp: ${$("#tel").value.trim()}`,
    ...(nota ? [`Aclaraciones: ${nota}`] : []), "",
    `*Total: ${plata(total())}*`,
    ...(conAlias(est.pago) ? ["", "Les mando el comprobante por acá."] : []),
  ].join("\n");
}
let enviando = false;
$("#pedido").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (enviando) return;
  if (!est.zona) return marcar("#e-ped", "Elegí tu zona o si lo retirás.", "#zonas-op input");
  if (!est.zona.retiro && !$("#dir").value.trim()) return marcar("#e-ped", "Escribí la dirección de entrega.", "#dir");
  if (!$("#nom").value.trim()) return marcar("#e-ped", "Escribí tu nombre.", "#nom");
  const tel = celular($("#tel").value);
  if (!tel) return marcar("#e-ped", "Escribí tu WhatsApp completo, con código de área. Por ejemplo: 221 555 1234.", "#tel");
  if (!est.pago) return marcar("#e-ped", "Elegí cómo querés pagar.", "#pagos-op input");
  enviando = true;
  $("#p-env").textContent = "Enviando tu pedido";
  // puede haberse agotado algo mientras elegía
  const a = await Base.ajustes().catch(() => null);
  const falta = a?.box?.disponible === false ? "la box" : salsas.find((s) => a?.salsas?.[s.id]?.disponible === false && (est.ext[s.id] || est.inc.includes(s.id)))?.nombre;
  if (falta) {
    enviando = false; $("#p-env").textContent = "Completar pedido";
    return marcar("#e-ped", falta === "la box" ? "Se nos agotó la box por ahora. Escribinos por WhatsApp y te avisamos cuando haya." : `Se nos agotó ${falta}. Volvé a "Cambiar salsas" o "Cambiar box" y elegí otra.`, "#zonas-op input");
  }
  const nombre = $("#nom").value.trim(), transf = conAlias(est.pago);
  const detalle = [...renglones().map(([a, b, sub], i) => `${a}${i < 1 ? ` (${incluidas().join(", ")})` : sub ? " extra" : ""}: ${b}`)].join("\n");
  // si la base no responde, el pedido sale igual por WhatsApp, sin seguimiento
  const alta = await Base.crear({ nombre, telefono: tel, direccion: est.zona.retiro ? "Pasa a retirar" : $("#dir").value.trim(), zona: est.zona.retiro ? "Retiro" : est.zona.nombre, nota: $("#nota").value.trim(), pago: est.pago, detalle, total: total() }).catch(() => null);
  const msj = mensaje(alta?.n);
  ped = { n: alta?.n || "", clave: alta?.clave, etapa: 0, fecha: Date.now(), nombre, total: total(), transf, msj, retiro: !!est.zona.retiro, lineas: renglones(),
    datos: [["Nombre", nombre], ["WhatsApp", $("#tel").value.trim()], [est.zona.retiro ? "Retirás en" : "Dirección", est.zona.retiro ? `${AUMI.retiro}, ${AUMI.horario} hs` : $("#dir").value.trim()], ["Pago", est.pago], ["Aclaraciones", $("#nota").value.trim()]] };
  enviando = false;
  $("#p-env").textContent = "Completar pedido";
  guardar();
  // el pedido ya salió: se vacía lo elegido para no mandarlo dos veces
  Object.assign(est, { box: 1, puesta: false, inc: [] });
  salsas.forEach((s) => (est.ext[s.id] = 0));
  pintarIncluidas();
  location.hash = "estado";
  // con transferencia se queda acá para pagar y mandar la captura; con efectivo (o sin base) abre WhatsApp
  if (!transf || !alta) setTimeout(() => (location.href = wa(msj)), 900);
});

const mira = new IntersectionObserver((xs) => xs.forEach((x) => (x.isIntersecting && !quieto ? x.target.play().catch(() => {}) : x.target.pause())), { threshold: 0.3 });
$$(".salsa video, .tarj video, .gal video, .aro video").forEach((v) => mira.observe(v));
pintarIncluidas();
ir();
})();
