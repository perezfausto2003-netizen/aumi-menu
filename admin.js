const $ = (s) => document.querySelector(s);
const plata = (n) => "$" + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const ETAPAS = ["Sin confirmar", "Recibido", "Preparando", "En camino", "Entregado", "Cancelado"];
const SIG = ["Marcar como confirmado", "Empezar a preparar", "Salió para la entrega", "Marcar entregado"];
let datos = [], tab = 0, ocupado = false;
const ancha = matchMedia("(min-width:1000px)"); // en computadora la caja se ve siempre
const verCaja = () => tab === 2 || ancha.matches;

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
  if (ancha.matches && tab === 2) return $('[data-t="0"]').click();
  $("#pedidos").hidden = tab === 2; $("#caja").hidden = !verCaja();
  const curso = datos.filter((p) => p.etapa < 4), ver = tab ? datos.filter((p) => p.etapa > 3) : curso, nuevos = datos.filter((p) => !p.etapa).length;
  $("#c0").textContent = curso.length ? `(${curso.length})` : "";
  document.title = (nuevos ? `(${nuevos}) ` : "") + "AUMI · Pedidos";
  $("#pedidos").replaceChildren(...(ver.length ? ver.map(tarjeta) : [el("p", "vacio", tab ? "Todavía no hay pedidos terminados." : "No hay pedidos en curso.")]));
}
async function traer() {
  if (!Base.hayS() || document.hidden || ocupado) return;
  try {
    const n = await Base.listar();
    if (vistos && n.some((p) => !vistos.has(p.id))) sonar();
    vistos = new Set(n.map((p) => p.id));
    if (verCaja()) await traerCaja();
    $("#red").textContent = "";
    if (JSON.stringify(n) !== JSON.stringify(datos) || !$("#pedidos").firstChild) { datos = n; pintar(); }
  } catch (e) {
    if (e.estado === 401) return salir();
    $("#red").textContent = "Sin conexión. Lo que ves puede estar desactualizado.";
  }
}
async function cambiar(p, c) {
  if (ocupado) return;
  ocupado = true; pintar();
  let mal = "";
  try { await Base.marcar(p.id, c); Object.assign(p, c); } catch { mal = "No se guardó el cambio. Probá de nuevo."; }
  ocupado = false; pintar();
  if (!mal && verCaja()) await traer();
  if (mal) $("#red").textContent = mal;
}
function mostrar() {
  const s = Base.hayS();
  $("#login").hidden = s; $("#lista").hidden = $("#salir").hidden = !s;
  $("#prueba").hidden = !Base.prueba;
  if (Base.prueba) { $("#campos").hidden = true; $("#entrar").textContent = "Entrar en modo prueba"; $("#login").noValidate = true; }
  if (s) traer();
}
function salir() { Base.salir(); datos = []; vistos = null; $("#pedidos").replaceChildren(); $("#movs").replaceChildren(); $("#mov").hidden = true; mostrar(); }

// ── Caja ── los pedidos pagados entran solos; el resto se carga a mano
let periodo = "hoy", tipo = "ingreso", guardando = false;
const dia = (d) => d.toLocaleDateString("sv-SE");
const conSigno = (n) => (n < 0 ? "-" : "") + plata(Math.abs(n));
function desde() {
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
  const pide = periodo, [r, l] = await Base.caja(desde());
  if (pide !== periodo) return; // cambió el período mientras cargaba
  $("#k-total").textContent = conSigno(r.efectivo + r.digital); $("#k-efe").textContent = conSigno(r.efectivo); $("#k-dig").textContent = conSigno(r.digital);
  $("#k-in").textContent = plata(r.ingresos); $("#k-eg").textContent = plata(r.egresos); $("#k-dif").textContent = conSigno(r.ingresos - r.egresos);
  $("#movs").replaceChildren(...(l.length ? l.map(movimiento) : [el("li", "vacio", "No hay movimientos en este período.")]));
}
document.querySelectorAll("[data-p]").forEach((b) => (b.onclick = () => { periodo = b.dataset.p; document.querySelectorAll("[data-p]").forEach((x) => x.setAttribute("aria-pressed", x === b)); traer(); }));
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
document.querySelectorAll(".tabs button").forEach((b) => (b.onclick = () => { tab = +b.dataset.t; document.querySelectorAll(".tabs button").forEach((x) => x.setAttribute("aria-pressed", x === b)); pintar(); if (tab === 2) traer(); }));
ancha.addEventListener("change", () => { pintar(); traer(); });
setInterval(traer, 15000);
document.addEventListener("visibilitychange", traer);
mostrar();
