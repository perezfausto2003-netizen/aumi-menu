const $ = (s) => document.querySelector(s);
const plata = (n) => "$" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const ETAPAS = ["Sin confirmar", "Recibido", "Preparando", "En camino", "Entregado", "Cancelado"];
const SIG = ["Marcar como confirmado", "Empezar a preparar", "Salió para la entrega", "Marcar entregado"];
let datos = [], todos = null, tab = 0, sec = "pedidos", ocupado = false;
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

function tarjeta(p) {
  const a = el("article", "", el("div", "top", el("h2", "", p.nombre), el("b", "", plata(p.total))), el("p", "chico", `${p.n} · ${hora(p.creado)}`), el("p", "det", p.detalle), el("p", "dir", p.zona === "Retiro" ? "Pasa a retirar" : `${p.direccion}, ${p.zona}`));
  if (p.telefono && p.etapa < 5) {
    const falta = /transf|mercado pago/i.test(p.pago) && !p.pagado;
    const w = el("a", "wa"), txt = p.etapa ? `¡Hola ${p.nombre}! Te escribo de AUMI por tu pedido ${p.n}.` : `¡Hola ${p.nombre}! Te escribo de AUMI para confirmar tu pedido ${p.n}:\n\n${p.detalle}\n\nTotal: ${plata(p.total)}\nPago: ${p.pago}\n\n${falta ? "¿Está todo bien? Si todavía no lo mandaste, pasame la captura del comprobante por acá." : "¿Está todo bien así lo preparo?"}`;
    w.innerHTML = '<svg aria-hidden="true"><use href="#l-wa"/></svg>';
    w.append(p.etapa ? "Escribirle por WhatsApp" : "Hablarle para confirmar");
    w.href = `https://wa.me/${p.telefono}?text=${encodeURIComponent(txt)}`; w.target = "_blank"; w.rel = "noopener";
    if (!p.etapa) a.append(el("p", "nota ojo", falta ? "Sin confirmar y falta el comprobante. Hablale antes de preparar." : "Sin confirmar. Hablale antes de preparar."));
    a.append(el("p", "tel", "WhatsApp: +" + p.telefono), w);
  }
  if (p.nota) a.append(el("p", "nota", p.nota));
  const c = el("input"); c.type = "checkbox"; c.checked = p.pagado; c.disabled = ocupado;
  c.onchange = () => cambiar(p, { pagado: c.checked });
  a.append(el("label", "pago", c, `Pagado (${p.pago})`));
  if (p.etapa < 4) a.append(diaEntrega(p));
  if (p.etapa === 5) { a.append(el("p", "chico", "Cancelado")); }
  else a.append(el("div", "etapas", ...ETAPAS.slice(1, 5).map((x, i) => el("span", i < p.etapa ? "ya" : "", p.zona === "Retiro" && i === 2 ? "Listo" : x))));
  if (p.etapa === 3 && !p.pagado) a.append(boton("btn", "Entregado y cobrado", () => cambiar(p, { etapa: 4, pagado: true })), boton("btn borde", "Entregado, falta cobrar", () => cambiar(p, { etapa: 4 })));
  else if (p.etapa < 4) a.append(boton("btn", p.zona === "Retiro" && p.etapa === 2 ? "Listo para retirar" : SIG[p.etapa], () => cambiar(p, { etapa: p.etapa + 1 })));
  const s = el("div", "sec");
  if (p.etapa > 0) s.append(boton("", p.etapa === 5 ? "Reactivar" : "Volver una etapa", () => cambiar(p, { etapa: p.etapa === 5 ? 0 : p.etapa - 1 })));
  if (p.etapa < 4) s.append(boton("", "Cancelar pedido", () => confirm(`¿Cancelar el pedido de ${p.nombre}?${p.pagado ? ` Los ${plata(p.total)} salen de la caja.` : ""}`) && cambiar(p, { etapa: 5 })));
  a.append(s);
  return a;
}
function pintar() {
  document.querySelectorAll("#nav button").forEach((b) => (b.dataset.s === sec ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  $("#lista").className = sec;
  for (const s of ["entregas", "clientes", "ventas", "menu"]) $("#" + s).hidden = sec !== s;
  $("#pedidos").hidden = $(".tabs").hidden = sec !== "pedidos"; $("#caja").hidden = !verCaja();
  const curso = datos.filter((p) => p.etapa < 4), ver = tab ? datos.filter((p) => p.etapa > 3) : curso, nuevos = datos.filter((p) => !p.etapa).length;
  $("#c0").textContent = curso.length ? `(${curso.length})` : "";
  document.title = (nuevos ? `(${nuevos}) ` : "") + "AUMI · Pedidos";
  $("#pedidos").replaceChildren(...(ver.length ? ver.map(tarjeta) : [el("p", "vacio", tab ? "Todavía no hay pedidos terminados." : "No hay pedidos en curso.")]));
  if (sec === "entregas") pintarEntregas();
  if (todos && sec === "clientes") pintarClientes();
  if (todos && sec === "ventas") pintarVentas();
}
async function traer() {
  if (!Base.hayS() || document.hidden || ocupado) return;
  try {
    const n = await Base.listar();
    if (vistos && n.some((p) => !vistos.has(p.id))) sonar();
    vistos = new Set(n.map((p) => p.id));
    if (verCaja()) await traerCaja();
    $("#red").textContent = "";
    const cambio = JSON.stringify(n) !== JSON.stringify(datos) || !$("#pedidos").firstChild;
    datos = n;
    if (cambio) todos = null;
    const pide = !todos && (sec === "clientes" || sec === "ventas");
    if (pide) todos = await Base.historial();
    if (cambio || pide) pintar();
  } catch (e) {
    if (e.estado === 401) return salir();
    $("#red").textContent = "Sin conexión. Lo que ves puede estar desactualizado.";
  }
}
async function cambiar(p, c) {
  if (ocupado) return;
  ocupado = true; pintar();
  let mal = "";
  try { await Base.marcar(p.id, c); Object.assign(p, c); todos = null; } catch { mal = "No se guardó el cambio. Probá de nuevo."; }
  ocupado = false; pintar();
  if (!mal && verCaja()) await traer();
  if (mal) $("#red").textContent = mal;
}
function mostrar() {
  const s = Base.hayS();
  $("#login").hidden = s; $("#lista").hidden = $("#salir").hidden = $("#nav").hidden = !s;
  $("#prueba").hidden = !Base.prueba;
  if (Base.prueba) { $("#campos").hidden = true; $("#entrar").textContent = "Entrar en modo prueba"; $("#login").noValidate = true; }
  if (s) { pintar(); traer(); }
}
function salir() { Base.salir(); datos = []; todos = vistos = null; ["#cl", "#ve", "#entregas"].forEach((x) => $(x).replaceChildren()); $("#pedidos").replaceChildren(); $("#movs").replaceChildren(); $("#mov").hidden = true; mostrar(); }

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
      if (!confirm(`¿Borrar "${m.concepto}" por ${plata(m.monto)}?`)) return;
      b.disabled = true;
      try { await Base.borrarMov(m.id); await traerCaja(); } catch { b.disabled = false; $("#red").textContent = "No se pudo borrar. Probá de nuevo."; }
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
  $("#movs").replaceChildren(...(l.length ? l.map(movimiento) : [el("li", "vacio", "No hay movimientos en este período.")]));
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
  try { await Base.anotar({ tipo, monto: n, medio: $("[name=medio]:checked").value, concepto, fecha }); $("#mov").hidden = true; traer(); }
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
document.querySelectorAll("#nav button").forEach((b) => (b.onclick = () => { sec = b.dataset.s; if (sec === "menu") pintarMenu(); pintar(); scrollTo(0, 0); traer(); }));

// ── Qué lleva cada pedido, leído del detalle: { box, salsas: { nombre: cantidad } }
function lleva(p) {
  const r = { box: 0, salsas: {} }, suma = (n, k) => (r.salsas[k] = (r.salsas[k] || 0) + n);
  for (const l of p.detalle.split("\n")) {
    const b = l.match(/^(\d+) × Box .*?\((.*)\): /), x = l.match(/^(\d+) × (.+) extra: /);
    if (b) { r.box += +b[1]; b[2].split(", ").forEach((t) => { const m = t.match(/^(\d+) (.+)$/); if (m) suma(+m[1], m[2]); }); }
    else if (x) suma(+x[1], x[2]);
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
function diaEntrega(p) {
  const i = el("input"); i.type = "date"; i.value = p.entrega || ""; i.disabled = ocupado;
  i.onchange = () => cambiar(p, { entrega: i.value || null });
  return el("label", "dia", p.zona === "Retiro" ? "Día de retiro" : "Día de entrega", i);
}
function entrega(p) {
  const retiro = p.zona === "Retiro", a = el("article", "", el("div", "top", el("h2", "", p.nombre), el("b", "", p.pagado ? "Pagado" : `Cobrar ${plata(p.total)}`)), el("p", "chico", `${p.n} · ${ETAPAS[p.etapa] === "En camino" && retiro ? "Listo" : ETAPAS[p.etapa]}`));
  a.append(el("p", "dir", retiro ? "Pasa a retirar" : `${p.direccion}, ${p.zona}`), el("p", "det", p.detalle.split("\n").filter((l) => !/^(Envío|Retiro)/.test(l)).map((l) => l.replace(/: \$[\d.]+$/, "")).join("\n")));
  if (p.nota) a.append(el("p", "nota", p.nota));
  a.append(diaEntrega(p));
  const l = el("div", "links");
  if (!retiro) l.append(enlace("mini", "Ver en el mapa", "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${p.direccion}, ${p.zona}, Buenos Aires`)));
  if (p.telefono) l.append(enlace("mini", "Avisarle", waA(p, retiro ? `¡Hola ${p.nombre}! Tu pedido de AUMI ya está listo para retirar en ${AUMI.retiro}.` : `¡Hola ${p.nombre}! Tu pedido de AUMI ya sale para tu casa.`)));
  a.append(l);
  if (p.etapa === 3 && !p.pagado) a.append(boton("btn", "Entregado y cobrado", () => cambiar(p, { etapa: 4, pagado: true })));
  else a.append(boton("btn", retiro && p.etapa === 2 ? "Listo para retirar" : SIG[p.etapa], () => cambiar(p, { etapa: p.etapa + 1 })));
  return a;
}
function pintarEntregas() {
  const l = datos.filter((p) => p.etapa > 0 && p.etapa < 4), sin = datos.filter((p) => !p.etapa).length, hoy = dia(new Date()), m = new Date(); m.setDate(m.getDate() + 1);
  const grupo = (p) => (!p.entrega ? "9" : p.entrega < hoy ? "0" : p.entrega);
  const nombre = (g) => g === "9" ? "Falta poner el día" : g === "0" ? "Atrasadas" : g === hoy ? "Hoy" : g === dia(m) ? "Mañana" : new Date(g + "T12:00").toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" });
  const out = [];
  if (sin) out.push(el("p", "aviso", `${cuantos(sin, "pedido", "pedidos")} sin confirmar. Aparecen acá cuando los confirmás en Pedidos.`));
  [...new Set(l.map(grupo))].sort().forEach((g) => {
    const ps = l.filter((p) => grupo(p) === g).sort((a, b) => a.zona.localeCompare(b.zona)), prep = ps.filter((p) => p.etapa < 3), t = juntar(prep), h = el("h2", "sub", nombre(g));
    out.push(el("section", "grupo", h, ...(prep.length ? [el("p", "prep", `Para preparar: ${[cuantos(t.box, "box", "box"), ...orden(t.salsas).map(([k, n]) => `${n} ${k}`)].join(" · ")}`)] : []), el("div", "rejilla", ...ps.map(entrega))));
  });
  if (!l.length) out.push(el("p", "vacio", "No hay entregas pendientes."));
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
  $("#cl-n").textContent = cs.length ? `${cuantos(cs.length, "cliente", "clientes")} · ${cuantos(cs.filter((c) => c.ps.length > 1).length, "volvió", "volvieron")} a comprar` : "";
  $("#cl").replaceChildren(...(l.length ? l.map((c) => {
    const d = Math.floor((Date.now() - new Date(c.u.creado)) / 864e5), fav = orden(juntar(c.ps).salsas)[0]?.[0];
    const a = el("article", "", el("div", "top", el("h2", "", c.u.nombre), el("b", "", cuantos(c.ps.length, "pedido", "pedidos"))), el("p", "chico", `Última compra ${d < 1 ? "hoy" : d === 1 ? "ayer" : `hace ${d} días`} · Pagó ${plata(c.total)}`));
    if (fav) a.append(el("p", "dir", `Salsa que más pide: ${fav}`));
    const dir = c.ps.find((p) => p.zona !== "Retiro");
    a.append(el("p", "dir", dir ? `${dir.direccion}, ${dir.zona}` : "Pasa a retirar"));
    a.append(el("details", "", el("summary", "", "Ver sus pedidos"), el("ul", "", ...c.ps.map((p) => el("li", "", el("span", "", `${p.n} · ${new Date(p.creado).toLocaleDateString("es-AR")}`), el("span", "", plata(p.total)))))));
    if (c.u.telefono) { const w = enlace("wa", "", waA(c.u, `¡Hola ${c.u.nombre}! Te escribo de AUMI.`)); w.innerHTML = '<svg aria-hidden="true"><use href="#l-wa"/></svg>'; w.append("Escribirle por WhatsApp"); a.append(w); }
    return a;
  }) : [el("p", "vacio", q ? "No hay clientes con esa búsqueda." : "Los clientes aparecen solos con cada pedido.")]));
}
$("#q").oninput = $("#orden").onchange = () => todos && pintarClientes();

// ── Ventas ── pedidos confirmados (sin contar cancelados)
const barras = (tit, l, texto) => {
  const max = Math.max(1, ...l.map((x) => x[1]));
  return el("section", "ficha", el("h2", "sub", tit), el("ul", "barras", ...l.map(([k, n]) => { const b = el("i"); b.style.width = (n / max) * 100 + "%"; return el("li", "", el("span", "", k), el("b", "", texto ? texto(n) : n), b); })));
};
function pintarVentas() {
  const d = desde(perVentas), l = todos.filter((p) => p.etapa > 0 && p.etapa < 5 && dia(new Date(p.creado)) >= d);
  if (!l.length) return $("#ve").replaceChildren(el("p", "vacio", "No hay ventas en este período."));
  const sum = (x) => x.reduce((a, p) => a + p.total, 0), por = (f) => orden(l.reduce((a, p) => ((a[f(p)] = (a[f(p)] || 0) + 1), a), {})), t = juntar(l), deuda = l.filter((p) => !p.pagado);
  const dato = (k, v, s) => el("div", "", el("dt", "", k), el("dd", "", v), ...(s ? [el("small", "", s)] : []));
  // por día en semana y mes; por mes en "Todo"
  const mes = perVentas === "todo", dias = {};
  l.forEach((p) => { const f = dia(new Date(p.creado)), k = mes ? f.slice(0, 7) : f; dias[k] = (dias[k] || 0) + p.total; });
  const fecha = (k) => mes ? new Date(k + "-15T12:00").toLocaleDateString("es-AR", { month: "long", year: "numeric" }) : new Date(k + "T12:00").toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "numeric" });
  $("#ve").replaceChildren(
    el("dl", "datos", dato("Vendiste", plata(sum(l))), dato("Pedidos", l.length, `${t.box} box`), dato("Promedio por pedido", plata(Math.round(sum(l) / l.length))), dato("Falta cobrar", plata(sum(deuda)), deuda.length ? cuantos(deuda.length, "pedido", "pedidos") : "")),
    el("div", "rejilla", ...(perVentas === "hoy" ? [] : [barras(mes ? "Ventas por mes" : "Ventas por día", Object.entries(dias).sort((a, b) => b[0].localeCompare(a[0])).map(([k, n]) => [fecha(k), n]), plata)]),
      barras("Salsas más pedidas", orden(t.salsas)), barras("Pedidos por zona", por((p) => p.zona)), barras("Cómo te pagan", por((p) => p.pago))));
}

// ── Menú ── precios, stock y cartel
function pintarMenu() {
  const fila = (n, k, precio, hay) => {
    const i = el("input"); i.inputMode = "numeric"; i.value = plata(precio).slice(1); i.dataset.k = k; i.dataset.n = n; i.autocomplete = "off"; i.setAttribute("aria-label", `Precio de ${n}`);
    const r = el("div", "item", el("span", "", n), el("div", "precio", "$", i));
    if (hay !== undefined) { const c = el("input"); c.type = "checkbox"; c.checked = hay; c.dataset.h = k; c.setAttribute("aria-label", `Hay ${n}`); const t = el("small", "", hay ? "Hay" : "Sin stock"); c.onchange = () => (t.textContent = c.checked ? "Hay" : "Sin stock"); r.append(el("label", "hay", c, t)); }
    return r;
  };
  $("#me").replaceChildren(
    el("section", "ficha", el("h2", "sub", "Box y salsas"), fila(`Box ${AUMI.box.nombre}`, "box", AUMI.box.precio, AUMI.box.disponible), ...AUMI.salsas.map((s) => fila(s.nombre, "s:" + s.id, s.precio, s.disponible))),
    el("section", "ficha", el("h2", "sub", "Envíos"), ...AUMI.zonas.map((z) => fila(z.nombre, "z:" + z.nombre, z.precio))));
  $("#me-av").value = AUMI.aviso; $("#me-e").textContent = $("#me-si").textContent = "";
}
$("#menu").oninput = () => ($("#me-si").textContent = "");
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
  try { await Base.ajustar(d); aplicarAjustes(d); pintarMenu(); $("#me-si").textContent = "Guardado. Ya se ve en el menú."; }
  catch (x) { x.estado === 401 ? salir() : ($("#me-e").textContent = "No se guardó. Fijate la conexión y probá de nuevo."); }
  $("#me-ok").disabled = false;
};
Base.ajustes().then((a) => { aplicarAjustes(a); if (sec === "menu") pintarMenu(); }).catch(() => {});

ancha.addEventListener("change", () => { pintar(); traer(); });
setInterval(traer, 15000);
document.addEventListener("visibilitychange", traer);
mostrar();
