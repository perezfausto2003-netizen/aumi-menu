const $ = (s) => document.querySelector(s);
const plata = (n) => "$" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const ETAPAS = ["Sin confirmar", "Confirmado", "Preparando", "En camino", "Entregado", "Cancelado"];
const etapaDe = (p) => (p.etapa === 3 && p.zona === "Retiro" ? "Listo para retirar" : ETAPAS[p.etapa]);
const SECCIONES = { pedidos: "Pedidos", entregas: "Entregas", clientes: "Clientes", ventas: "Ventas", caja: "Caja", menu: "Menú" };
let datos = [], cargado = false, sucio = false, todos = null, tab = 0, sec = "pedidos", ocupado = false;
const ancha = matchMedia("(min-width:1000px)"); // en computadora la caja se ve siempre
const verCaja = () => sec === "caja" || (sec === "pedidos" && ancha.matches);

// Suena cuando entra un pedido nuevo, con el panel abierto. El navegador pide un toque previo para dejar sonar
let audio, vistos = null;
document.addEventListener("pointerdown", () => { try { audio ||= new AudioContext(); audio.resume(); } catch {} });
function sonar() {
  if (audio?.state !== "running") return;
  [660, 880, 1100].forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.18;
    o.frequency.value = f; g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.4);
  });
}

// Los datos los escribe el cliente: siempre entran como texto, nunca como HTML
const el = (tag, clase, ...hijos) => { const e = document.createElement(tag); if (clase) e.className = clase; e.append(...hijos); return e; };
const boton = (clase, texto, fn) => { const b = el("button", clase, texto); b.type = "button"; b.disabled = ocupado; b.onclick = fn; return b; };
const hora = (f) => new Date(f).toLocaleString("es-AR", { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });

// ── Avisos y confirmaciones ──
let reloj;
function avisar(texto, deshacer) {
  $("#to-t").textContent = texto; $("#to-d").hidden = !deshacer; $("#toast").hidden = false;
  $("#to-d").onclick = () => { $("#toast").hidden = true; deshacer(); };
  clearTimeout(reloj); reloj = setTimeout(() => ($("#toast").hidden = true), deshacer ? 7000 : 3500);
}
function preguntar(titulo, detalle, si) {
  const d = $("#dlg"); $("#d-t").textContent = titulo; $("#d-p").textContent = detalle; $("#d-si").textContent = si; d.showModal();
  return new Promise((r) => { $("#d-si").onclick = () => r(true); $("#d-no").onclick = d.oncancel = () => r(false); });
}
const hace = (f) => { const m = Math.floor((Date.now() - new Date(f)) / 6e4); return m < 1 ? "recién" : m < 60 ? `hace ${m} min` : hora(f); };

// ── Tarjeta de pedido: la misma en Pedidos y en Entregas ──
function mensajeDe(p) {
  const h = `¡Hola ${p.nombre}! `, falta = /transf|mercado pago/i.test(p.pago) && !p.pagado;
  if (!p.etapa) return h + `Te escribo de AUMI para confirmar tu pedido ${p.n}:\n\n${p.detalle}\n\nTotal: ${plata(p.total)}\nPago: ${p.pago}\n\n${falta ? "¿Está todo bien? Si todavía no lo mandaste, pasame la captura del comprobante por acá." : "¿Está todo bien así lo preparo?"}`;
  if (p.etapa === 3) return h + (p.zona === "Retiro" ? `Tu pedido de AUMI ya está listo para retirar en ${AUMI.retiro}.` : "Tu pedido de AUMI ya sale para tu casa.");
  return h + `Te escribo de AUMI por tu pedido ${p.n}.`;
}
const iconoWa = '<svg aria-hidden="true"><use href="#l-wa"/></svg>';
function tarjeta(p) {
  const retiro = p.zona === "Retiro", falta = !p.pagado && p.etapa < 5, l = lleva(p);
  const a = el("article", "", el("div", "top", el("h3", "", p.nombre), el("b", "", plata(p.total))), el("p", "apoyo", `${p.n} · ${hace(p.creado)}`));
  const chips = el("div", "chips");
  if (sec === "entregas" || p.etapa > 3) chips.append(el("span", "chip", etapaDe(p)));
  if (p.etapa < 5) chips.append(p.pagado ? el("span", "chip bien", "Pagado") : el("span", "chip ojo", p.etapa === 0 && /transf|mercado pago/i.test(p.pago) ? "Falta el comprobante" : `Falta cobrar · ${p.pago}`));
  if (chips.firstChild) a.append(chips);
  // qué lleva: cantidad a la izquierda, producto a la derecha. Si el detalle no se entiende, va tal cual
  const it = (n, t, s) => el("li", "", el("b", "", n), el("span", "", t, ...(s ? [el("small", "", s)] : [])));
  a.append(l.box ? el("ul", "lleva", it(l.box, `Box ${AUMI.box.nombre}`, "Con " + Object.entries(l.inc).map(([k, n]) => `${n} ${k}`).join(", ")), ...Object.entries(l.ext).map(([k, n]) => it(n, k, "Salsa adicional"))) : el("p", "det", p.detalle));
  if (p.nota) a.append(el("p", "nota", p.nota));
  const d = el("p", "donde", retiro ? "Pasa a retirar" : `${p.direccion}, ${p.zona}`);
  if (!retiro && p.etapa < 4) d.append(" ", enlace("", "Ver mapa", "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${p.direccion}, ${p.zona}, Buenos Aires`)));
  a.append(d);
  if (p.etapa < 4) {
    const i = el("input"); i.type = "date"; i.value = p.entrega || ""; i.disabled = ocupado;
    i.onchange = () => cambiar(p, { entrega: i.value || null }, i.value ? "Día guardado" : "Día sacado");
    a.append(el("label", "ren", retiro ? "Día de retiro" : "Día de entrega", i));
  }
  if (p.etapa < 5) {
    const c = el("input", "llave"); c.type = "checkbox"; c.checked = p.pagado; c.disabled = ocupado;
    c.onchange = () => cambiar(p, { pagado: c.checked }, c.checked ? `${plata(p.total)} sumados a la caja` : `${plata(p.total)} sacados de la caja`);
    a.append(el("label", "ren", "Ya pagó", c));
  }
  const paso = (clase, texto, c, aviso) => boton(clase, texto, () => cambiar(p, c, `${p.nombre}: ${aviso}`));
  const wa = (clase, texto) => { const w = enlace(clase, "", waA(p, mensajeDe(p))); w.innerHTML = iconoWa; texto ? w.append(texto) : w.setAttribute("aria-label", `Escribirle a ${p.nombre} por WhatsApp`); return w; };
  if (p.etapa === 0) a.append(...(p.telefono ? [wa("btn wa", "Hablarle para confirmar")] : []), paso("btn borde", "Ya lo confirmé", { etapa: 1 }, "confirmado"));
  else {
    const f = el("div", "acc");
    if (p.etapa === 3) f.append(paso("btn", falta ? "Entregado y cobrado" : "Entregado", { etapa: 4, pagado: true }, "entregado"));
    else if (p.etapa < 3) f.append(paso("btn", p.etapa === 1 ? "Empezar a preparar" : retiro ? "Listo para retirar" : "Salió para la entrega", { etapa: p.etapa + 1 }, p.etapa === 1 ? "preparando" : retiro ? "listo para retirar" : "en camino"));
    if (p.telefono && p.etapa < 5) f.append(p.etapa === 4 ? wa("btn borde wa", "Escribirle") : wa("redondo"));
    if (f.firstChild) a.append(f);
  }
  const mas = el("div", "mas");
  if (p.etapa === 3 && falta) mas.append(paso("", "Entregado, falta cobrar", { etapa: 4 }, "entregado, falta cobrar"));
  if (p.etapa > 0) mas.append(p.etapa === 5 ? paso("", "Reactivar pedido", { etapa: 0 }, "reactivado") : paso("", `Volver a "${ETAPAS[p.etapa - 1]}"`, { etapa: p.etapa - 1 }, "volvió una etapa"));
  if (p.etapa < 4) mas.append(boton("peligro", "Cancelar pedido", async () => (await preguntar(`¿Cancelar el pedido de ${p.nombre}?`, p.pagado ? `Los ${plata(p.total)} salen de la caja.` : "Queda guardado en Terminados.", "Cancelar pedido")) && cambiar(p, { etapa: 5 }, `${p.nombre}: cancelado`)));
  if (p.telefono) mas.append(el("p", "apoyo", "WhatsApp: +" + p.telefono));
  a.append(el("details", "", el("summary", "", "Más opciones"), mas));
  return a;
}

const vacio = (titulo, texto, ...mas) => el("div", "vacio", el("h2", "", titulo), el("p", "", texto), ...mas);
async function compartir() {
  const url = "https://aumiok.com/";
  try { if (navigator.share) return await navigator.share({ title: "AUMI", url }); await navigator.clipboard.writeText(url); avisar("Link copiado: aumiok.com"); }
  catch (e) { if (e.name !== "AbortError") avisar("Tu menú está en aumiok.com"); }
}
function pintar() {
  document.querySelectorAll("#nav button").forEach((b) => (b.dataset.s === sec ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  $("#lista").className = sec;
  for (const s of ["entregas", "clientes", "ventas", "menu"]) $("#" + s).hidden = sec !== s;
  $("#pedidos").hidden = $(".tabs").hidden = $("#hoy").hidden = sec !== "pedidos"; $("#caja").hidden = !verCaja();
  const h = dia(new Date()), curso = datos.filter((p) => p.etapa < 4), fin = datos.filter((p) => p.etapa > 3), nuevos = datos.filter((p) => !p.etapa).length;
  const paraHoy = datos.filter((p) => p.etapa > 0 && p.etapa < 4 && p.entrega && p.entrega <= h).length;
  $("#t").textContent = SECCIONES[sec];
  $("#t-sub").textContent = { pedidos: new Date().toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" }), entregas: "Los pedidos confirmados, ordenados por día", clientes: "Se arma sola con cada pedido", ventas: "Pedidos confirmados, sin los cancelados", caja: "Lo pagado entra solo. El resto lo cargás vos", menu: "Lo que guardes cambia al instante en aumiok.com" }[sec];
  document.title = (nuevos ? `(${nuevos}) ` : "") + "AUMI · " + SECCIONES[sec];
  const nb = $('#nav [data-s="pedidos"]'); nuevos ? nb.setAttribute("data-n", nuevos) : nb.removeAttribute("data-n");
  $("#c0").textContent = curso.length ? `(${curso.length})` : "";
  const cifra = (n, t, clase, fn) => { const b = el("button", clase, el("b", "", n), el("span", "", t)); b.type = "button"; b.onclick = fn; return b; };
  $("#hoy").replaceChildren(
    cifra(nuevos, "Sin confirmar", nuevos ? "alerta" : "", () => { document.querySelector('[data-t="0"]').click(); $("#pedidos").scrollIntoView({ block: "start" }); }),
    cifra(paraHoy, "Para hoy", "", () => (location.hash = "/entregas")),
    cifra(plata(datos.filter((p) => p.etapa > 0 && p.etapa < 5 && dia(new Date(p.creado)) === h).reduce((a, p) => a + p.total, 0)), "Vendido hoy", "", () => (location.hash = "/ventas")));
  const cols = tab ? [["", fin]] : [0, 1, 2, 3].map((e) => [["Sin confirmar", "Para preparar", "Preparando", "En camino o listos"][e], curso.filter((p) => p.etapa === e)]).filter((c) => c[1].length);
  const b = el("button", "btn borde", "Compartir mi menú"); b.type = "button"; b.onclick = compartir;
  $("#pedidos").className = tab ? "rejilla" : "columnas";
  $("#pedidos").replaceChildren(...(!cargado ? [el("p", "cargando", "Cargando pedidos")] : tab ? (fin.length ? fin.map(tarjeta) : [vacio("Todavía no terminaste pedidos", "Los entregados y los cancelados quedan guardados acá.")])
    : curso.length ? cols.map(([t, ps]) => el("section", "grupo", el("h2", "sub", t, el("span", "", ps.length)), ...ps.map(tarjeta))) : [vacio("No hay pedidos en curso", "Cuando entre uno, aparece acá y suena un aviso.", b)]));
  if (sec === "entregas") pintarEntregas();
  if (sec === "clientes") todos ? pintarClientes() : $("#cl").replaceChildren(el("p", "cargando", "Cargando clientes"));
  if (sec === "ventas") todos ? pintarVentas() : $("#ve").replaceChildren(el("p", "cargando", "Cargando ventas"));
}
async function traer() {
  if (!Base.hayS() || document.hidden || ocupado) return;
  try {
    const v = version, n = await Base.listar();
    if (v !== version) return; // se marcó algo mientras cargaba: esta lista ya es vieja
    if (vistos && n.some((p) => !vistos.has(p.id))) sonar();
    vistos = new Set(n.map((p) => p.id));
    if (verCaja()) await traerCaja();
    $("#red").textContent = "";
    const cambio = JSON.stringify(n) !== JSON.stringify(datos) || !cargado;
    if (cambio) datos = n;
    cargado = true;
    if (cambio) todos = null;
    const pide = !todos && (sec === "clientes" || sec === "ventas");
    if (pide) todos = await Base.historial();
    if (cambio || pide) pintar();
  } catch (e) {
    if (e.estado === 401) return salir();
    $("#red").textContent = "Sin conexión. Lo que ves puede estar desactualizado.";
  }
}
let version = 0;
async function cambiar(p, c, aviso, esVuelta) {
  if (ocupado) return;
  p = datos.find((x) => x.id === p.id) || p; version++;
  const antes = Object.fromEntries(Object.keys(c).map((k) => [k, p[k] ?? null]));
  ocupado = true; pintar();
  let mal = "";
  try { await Base.marcar(p.id, c); Object.assign(p, c); todos = null; } catch (e) { mal = e.estado === 401 ? "sesion" : "No se guardó el cambio. Probá de nuevo."; }
  ocupado = false;
  if (mal === "sesion") return salir();
  pintar();
  if (mal) return ($("#red").textContent = mal);
  if (aviso) avisar(aviso, esVuelta ? null : () => cambiar(p, antes, "Listo, quedó como estaba", true));
  if (verCaja()) await traer();
}
function mostrar() {
  const s = Base.hayS();
  $("#login").hidden = s; $("#lista").hidden = $("#salir").hidden = $("#nav").hidden = !s;
  $("#prueba").hidden = !Base.prueba;
  if (Base.prueba) { $("#campos").hidden = true; $("#entrar").textContent = "Entrar en modo prueba"; $("#login").noValidate = true; }
  if (s) ir();
}
function salir() { Base.salir(); datos = []; cargado = sucio = false; todos = vistos = null; $("#toast").hidden = true; ["#cl", "#ve", "#entregas"].forEach((x) => $(x).replaceChildren()); $("#pedidos").replaceChildren(); $("#movs").replaceChildren(); $("#mov").hidden = true; mostrar(); }

// ── Caja ── los pedidos pagados entran solos; el resto se carga a mano
let periodo = "hoy", perVentas = "mes", tipo = "ingreso", guardando = false;
const dia = (d) => d.toLocaleDateString("sv-SE");
const conSigno = (n) => (n < 0 ? "-" : "") + plata(Math.abs(n));
function desde(periodo) {
  const h = new Date();
  if (periodo === "semana") h.setDate(h.getDate() - ((h.getDay() + 6) % 7)); // desde el lunes
  if (periodo === "mes") h.setDate(1);
  return periodo === "todo" ? "2000-01-01" : dia(h);
}
// "5.000", "5000" o "5000,50" → pesos enteros. Devuelve 0 si no se entiende
const monto = (t) => { const m = t.replace(/[$\s]/g, "").match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/); return m ? Math.round(+(m[1].replace(/\./g, "") + "." + (m[2] || 0))) : 0; };
function movimiento(m) {
  const f = new Date(m.fecha + "T12:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "numeric" });
  const li = el("li", "", el("div", "", el("b", "", m.concepto), el("small", "", `${f} · ${m.medio === "Digital" ? "Mercado Pago o banco" : m.medio}${m.pedido_id ? " · Automático" : ""}`)), el("strong", m.tipo, (m.tipo === "egreso" ? "-" : "+") + plata(m.monto)));
  if (!m.pedido_id) {
    const b = boton("borrar", "Borrar", async () => {
      if (!(await preguntar("¿Borrar este movimiento?", `${m.concepto}, ${plata(m.monto)}. No se puede deshacer.`, "Borrar"))) return;
      b.disabled = true;
      try { await Base.borrarMov(m.id); await traerCaja(); avisar("Movimiento borrado"); } catch { b.disabled = false; $("#red").textContent = "No se pudo borrar. Probá de nuevo."; }
    });
    li.append(b);
  }
  return li;
}
async function traerCaja() {
  const pide = periodo, [r, l] = await Base.caja(desde(periodo));
  if (pide !== periodo) return; // cambió el período mientras cargaba
  $("#k-total").textContent = conSigno(r.efectivo + r.digital); $("#k-efe").textContent = conSigno(r.efectivo); $("#k-dig").textContent = conSigno(r.digital);
  $("#k-in").textContent = plata(r.ingresos); $("#k-eg").textContent = plata(r.egresos); $("#k-dif").textContent = conSigno(r.ingresos - r.egresos);
  $("#movs").replaceChildren(...(l.length ? l.map(movimiento) : [el("li", "nada", "No hay movimientos en este período.")]));
}
document.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => {
  const g = b.parentNode, v = g.dataset.de === "ventas";
  if (v) perVentas = b.dataset.p; else periodo = b.dataset.p;
  g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
  v ? pintar() : traer();
}));
document.querySelectorAll("[data-mov]").forEach((b) => (b.onclick = () => {
  tipo = b.dataset.mov;
  $("#mov").reset(); $("#mov").hidden = false; $("#m-e").textContent = "";
  $("#m-t").textContent = tipo === "ingreso" ? "Nuevo ingreso" : "Nuevo egreso";
  $("#m-con").placeholder = tipo === "ingreso" ? "Venta en mano" : "Compra de chocolate";
  $("#m-fecha").value = $("#m-fecha").max = dia(new Date());
  $("#m-monto").focus();
}));
$("#m-no").onclick = () => ($("#mov").hidden = true);
$("#m-monto").onblur = (e) => { const n = monto(e.target.value); if (n) e.target.value = plata(n).slice(1); };
$("#mov").onsubmit = async (e) => {
  e.preventDefault();
  if (guardando) return;
  const n = monto($("#m-monto").value), concepto = $("#m-con").value.trim(), fecha = $("#m-fecha").value;
  const mal = (t, c) => { $("#m-e").textContent = t; $(c).focus(); };
  if (!n || n > 1e8) return mal("Escribí el monto en números. Por ejemplo: 5.000.", "#m-monto");
  if (!concepto) return mal("Escribí de qué es, así después te acordás.", "#m-con");
  if (!fecha || fecha > dia(new Date())) return mal("Elegí una fecha de hoy o anterior.", "#m-fecha");
  guardando = $("#m-ok").disabled = true; $("#m-e").textContent = "";
  try { await Base.anotar({ tipo, monto: n, medio: $("[name=medio]:checked").value, concepto, fecha }); $("#mov").hidden = true; avisar(tipo === "ingreso" ? "Ingreso guardado" : "Egreso guardado"); traer(); }
  catch (x) { x.estado === 401 ? salir() : ($("#m-e").textContent = "No se guardó. Fijate la conexión y probá de nuevo."); }
  guardando = $("#m-ok").disabled = false;
};
$("#salir").onclick = salir;
$("#login").onsubmit = async (e) => {
  e.preventDefault();
  $("#l-e").textContent = ""; $("#entrar").disabled = true;
  try { await Base.entrar($("#mail").value.trim(), $("#pass").value); $("#pass").value = ""; mostrar(); }
  catch (x) { $("#l-e").textContent = x.estado ? "El email o la contraseña no coinciden." : "No hay conexión. Probá de nuevo."; }
  $("#entrar").disabled = false;
};
document.querySelectorAll(".tabs button").forEach((b) => (b.onclick = () => { tab = +b.dataset.t; document.querySelectorAll(".tabs button").forEach((x) => x.setAttribute("aria-pressed", x === b)); pintar(); }));
// cada sección tiene su dirección, así "atrás" en el celular vuelve a la anterior
function ir() {
  if (!Base.hayS()) return;
  const v = location.hash.slice(2), otra = v !== sec;
  sec = SECCIONES[v] ? v : "pedidos";
  if (sec === "menu" && !sucio) pintarMenu();
  pintar();
  scrollTo(0, 0);
  if (otra && v) $("#t").focus({ preventScroll: true });
  traer();
}
addEventListener("hashchange", ir);
document.querySelectorAll("#nav button").forEach((b) => (b.onclick = () => (sec === b.dataset.s ? scrollTo(0, 0) : (location.hash = "/" + b.dataset.s))));

// ── Qué lleva cada pedido, leído del detalle: box, salsas (todas), inc (incluidas) y ext (adicionales)
function lleva(p) {
  const r = { box: 0, salsas: {}, inc: {}, ext: {} }, suma = (n, k, en) => { for (const o of [r.salsas, r[en]]) o[k] = (o[k] || 0) + n; };
  for (const l of p.detalle.split("\n")) {
    const b = l.match(/^(\d+) × Box .*?\((.*)\): /), x = l.match(/^(\d+) × (.+) extra: /);
    if (b) { r.box += +b[1]; b[2].split(", ").forEach((t) => { const m = t.match(/^(\d+) (.+)$/); if (m) suma(+m[1], m[2], "inc"); }); }
    else if (x) suma(+x[1], x[2], "ext");
  }
  return r;
}
function juntar(ps) {
  const t = { box: 0, salsas: {} };
  ps.map(lleva).forEach((r) => { t.box += r.box; for (const k in r.salsas) t.salsas[k] = (t.salsas[k] || 0) + r.salsas[k]; });
  return t;
}
const orden = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const enlace = (clase, texto, href) => { const a = el("a", clase, texto); a.href = href; a.target = "_blank"; a.rel = "noopener"; return a; };
const waA = (p, txt) => `https://wa.me/${p.telefono}?text=${encodeURIComponent(txt)}`;

// ── Entregas ── los pedidos confirmados, por día
function pintarEntregas() {
  const l = datos.filter((p) => p.etapa > 0 && p.etapa < 4), sin = datos.filter((p) => !p.etapa).length, hoy = dia(new Date()), m = new Date(); m.setDate(m.getDate() + 1);
  const grupo = (p) => (!p.entrega ? "9" : p.entrega < hoy ? "0" : p.entrega);
  const nombre = (g) => g === "9" ? "Falta poner el día" : g === "0" ? "Atrasadas" : g === hoy ? "Hoy" : g === dia(m) ? "Mañana" : new Date(g + "T12:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
  const out = [];
  if (!cargado) return $("#entregas").replaceChildren(el("p", "cargando", "Cargando entregas"));
  if (sin) { const b = el("button", "aviso", `${cuantos(sin, "pedido", "pedidos")} sin confirmar`, el("span", "", "Ver")); b.type = "button"; b.onclick = () => (location.hash = "/pedidos"); out.push(b); }
  [...new Set(l.map(grupo))].sort().forEach((g) => {
    const ps = l.filter((p) => grupo(p) === g).sort((a, b) => a.zona.localeCompare(b.zona)), prep = ps.filter((p) => p.etapa < 3), t = juntar(prep), h = el("h2", "sub" + (g === "0" ? " tarde" : ""), nombre(g), el("span", "", ps.length));
    out.push(el("section", "grupo", h, ...(prep.length ? [el("div", "prep", el("p", "", "Para preparar"), el("ul", "", ...[["Box", t.box], ...orden(t.salsas)].map(([k, n]) => el("li", "", el("b", "", n), k))))] : []), el("div", "rejilla", ...ps.map(tarjeta))));
  });
  if (!l.length) out.push(vacio("No hay entregas pendientes", "Cuando confirmes un pedido, aparece acá para ponerle día."));
  $("#entregas").replaceChildren(...out);
}

// ── Clientes ── se arman solos con los pedidos, uno por WhatsApp
function pintarClientes() {
  const m = new Map();
  todos.filter((p) => p.etapa < 5).forEach((p) => { const k = p.telefono || p.nombre; m.has(k) ? m.get(k).push(p) : m.set(k, [p]); });
  const q = $("#q").value.trim().toLowerCase(), num = q.replace(/\D/g, ""), o = $("#orden").value;
  const cs = [...m.values()].map((ps) => ({ u: ps[0], ps, total: ps.filter((p) => p.pagado).reduce((a, p) => a + p.total, 0) })); // vienen del más nuevo al más viejo
  const l = cs.filter((c) => !q || c.ps.some((p) => p.nombre.toLowerCase().includes(q)) || (num.length > 2 && c.u.telefono.includes(num)));
  l.sort((a, b) => o === "mas" ? b.ps.length - a.ps.length || b.total - a.total : (o === "tiempo" ? 1 : -1) * a.u.creado.localeCompare(b.u.creado));
  $(".buscar").hidden = !cs.length;
  if (cs.length) $("#t-sub").textContent = `${cuantos(cs.length, "cliente", "clientes")} · ${cuantos(cs.filter((c) => c.ps.length > 1).length, "volvió", "volvieron")} a comprar`;
  $("#cl-n").textContent = q ? cuantos(l.length, "resultado", "resultados") : "";
  $("#cl").replaceChildren(...(l.length ? l.map((c) => {
    const d = Math.floor((Date.now() - new Date(c.u.creado)) / 864e5), fav = orden(juntar(c.ps).salsas)[0]?.[0];
    const dir = c.ps.find((p) => p.zona !== "Retiro"), dato = (k, v) => el("div", "", el("dt", "", k), el("dd", "", v));
    const cab = el("div", "persona", el("div", "", el("h3", "", c.u.nombre), el("p", "apoyo", `Compró ${d < 1 ? "hoy" : d === 1 ? "ayer" : `hace ${d} días`} · ${cuantos(c.ps.length, "pedido", "pedidos")}`)));
    if (c.u.telefono) { const w = enlace("redondo", "", waA(c.u, `¡Hola ${c.u.nombre}! Te escribo de AUMI.`)); w.innerHTML = iconoWa; w.setAttribute("aria-label", `Escribirle a ${c.u.nombre} por WhatsApp`); cab.append(w); }
    const a = el("article", "", cab, el("dl", "ficha-c", dato("Pagó en total", plata(c.total)), ...(fav ? [dato("Su salsa", fav)] : [])),
      el("details", "", el("summary", "", "Ver sus pedidos"), el("p", "apoyo", dir ? `${dir.direccion}, ${dir.zona}` : "Pasa a retirar"), el("ul", "", ...c.ps.map((p) => el("li", "", el("span", "", `${p.n} · ${new Date(p.creado).toLocaleDateString("es-AR")}`), el("b", "", plata(p.total)))))));
    return a;
  }) : [q ? vacio("Nadie con ese dato", "Probá con otro nombre o con los últimos números del teléfono.") : vacio("Todavía no hay clientes", "Con el primer pedido se guarda el contacto solo.")]));
}
$("#q").oninput = $("#orden").onchange = () => todos && pintarClientes();

// ── Ventas ── pedidos confirmados (sin contar cancelados)
const barras = (tit, l, texto) => {
  const max = Math.max(1, ...l.map((x) => x[1]));
  return el("section", "ficha", el("h2", "sub", tit), el("ul", "barras", ...l.map(([k, n]) => { const b = el("i"); b.style.width = (n / max) * 100 + "%"; return el("li", "", el("span", "", k), el("b", "", texto ? texto(n) : n), b); })));
};
function pintarVentas() {
  const d = desde(perVentas), l = todos.filter((p) => p.etapa > 0 && p.etapa < 5 && dia(new Date(p.creado)) >= d);
  if (!l.length) return $("#ve").replaceChildren(vacio("Sin ventas en este período", "Probá con Mes o Todo."));
  const sum = (x) => x.reduce((a, p) => a + p.total, 0), por = (f) => orden(l.reduce((a, p) => ((a[f(p)] = (a[f(p)] || 0) + 1), a), {})), t = juntar(l), deuda = l.filter((p) => !p.pagado);
  const dato = (k, v, s) => el("div", "", el("dt", "", k), el("dd", "", v), ...(s ? [el("small", "", s)] : []));
  // por día en semana y mes; por mes en "Todo"
  const mes = perVentas === "todo", dias = {};
  l.forEach((p) => { const f = dia(new Date(p.creado)), k = mes ? f.slice(0, 7) : f; dias[k] = (dias[k] || 0) + p.total; });
  const fecha = (k) => mes ? new Date(k + "-15T12:00").toLocaleDateString("es-AR", { month: "long", year: "numeric" }) : new Date(k + "T12:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "numeric" });
  $("#ve").replaceChildren(
    el("dl", "datos", dato("Vendiste", plata(sum(l)), cuantos(l.length, "pedido", "pedidos")), dato("Box vendidas", t.box), dato("Promedio por pedido", plata(Math.round(sum(l) / l.length))), dato("Falta cobrar", plata(sum(deuda)), deuda.length ? cuantos(deuda.length, "pedido", "pedidos") : "")),
    el("div", "rejilla", ...(perVentas === "hoy" ? [] : [barras(mes ? "Ventas por mes" : "Ventas por día", Object.entries(dias).sort((a, b) => b[0].localeCompare(a[0])).map(([k, n]) => [fecha(k), n]), plata)]),
      barras("Salsas más pedidas", orden(t.salsas)), barras("Pedidos por zona", por((p) => p.zona)), barras("Cómo te pagan", por((p) => p.pago))));
}

// ── Menú ── precios, stock y cartel
function pintarMenu() {
  const fila = (n, k, precio, hay) => {
    const i = el("input"); i.inputMode = "numeric"; i.value = plata(precio).slice(1); i.dataset.k = k; i.dataset.n = n; i.autocomplete = "off"; i.setAttribute("aria-label", `Precio de ${n}`);
    const r = el("div", "item", el("span", "", n), el("div", "precio", "$", i));
    if (hay !== undefined) { const c = el("input"); c.type = "checkbox"; c.className = "llave"; c.checked = hay; c.dataset.h = k; c.setAttribute("aria-label", `Hay ${n}`); const t = el("small", "", hay ? "Hay" : "Sin stock"); c.onchange = () => (t.textContent = c.checked ? "Hay" : "Sin stock"); r.append(el("label", "hay", c, t)); }
    return r;
  };
  $("#me").replaceChildren(
    el("section", "ficha", el("h2", "sub", "Box y salsas"), fila(`Box ${AUMI.box.nombre}`, "box", AUMI.box.precio, AUMI.box.disponible), ...AUMI.salsas.map((s) => fila(s.nombre, "s:" + s.id, s.precio, s.disponible))),
    el("section", "ficha", el("h2", "sub", "Envíos"), ...AUMI.zonas.map((z) => fila(z.nombre, "z:" + z.nombre, z.precio))));
  $("#me-av").value = AUMI.aviso; $("#me-e").textContent = ""; sucio = false; $("#me-g").hidden = true;
}
$("#menu").oninput = () => { sucio = true; $("#me-g").hidden = false; };
$("#me-no").onclick = pintarMenu;
addEventListener("beforeunload", (e) => { if (sucio) e.preventDefault(); });
$("#menu").onsubmit = async (e) => {
  e.preventDefault();
  const d = { box: {}, salsas: {}, zonas: {}, aviso: $("#me-av").value.trim() };
  $("#me-e").textContent = "";
  for (const i of document.querySelectorAll("#me [data-k]")) {
    const k = i.dataset.k, n = monto(i.value), envio = k.startsWith("z:");
    if ((!n && !(envio && /^\s*0+\s*$/.test(i.value))) || n > 1e6) { $("#me-e").textContent = `Revisá el precio de ${i.dataset.n}. Por ejemplo: 5.000.`; return i.focus(); }
    if (envio) d.zonas[k.slice(2)] = n;
    else { const x = { precio: n, disponible: document.querySelector(`#me [data-h="${k}"]`).checked }; k === "box" ? (d.box = x) : (d.salsas[k.slice(2)] = x); }
  }
  $("#me-ok").disabled = true;
  try { await Base.ajustar(d); aplicarAjustes(d); pintarMenu(); avisar("Guardado. Ya se ve en el menú"); }
  catch (x) { x.estado === 401 ? salir() : ($("#me-e").textContent = "No se guardó. Fijate la conexión y probá de nuevo."); }
  $("#me-ok").disabled = false;
};
Base.ajustes().then((a) => { aplicarAjustes(a); if (sec === "menu" && !sucio) pintarMenu(); }).catch(() => {});

ancha.addEventListener("change", () => { pintar(); traer(); });
setInterval(traer, 15000);
document.addEventListener("visibilitychange", traer);
mostrar();
