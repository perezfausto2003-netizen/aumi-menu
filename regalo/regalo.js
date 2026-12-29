const $ = (s) => document.querySelector(s), gs = [...document.querySelectorAll(".g")], K = "aumi-regalo";
const NOMBRES = ["Tu menú", "Tu app", "Tu tarjeta"], quieto = matchMedia("(prefers-reduced-motion:reduce)").matches;
const espera = (ms) => new Promise((r) => setTimeout(r, quieto ? 0 : ms));
let abiertos = [], ocupado = false;
try { abiertos = (JSON.parse(localStorage.getItem(K)) || []).filter((n) => [1, 2, 3].includes(n)); } catch {}

function pintar() {
  const falta = gs.find((g) => !abiertos.includes(+g.dataset.n));
  gs.forEach((g, i) => {
    const si = abiertos.includes(i + 1);
    g.classList.toggle("abierto", si);
    g.classList.toggle("toca", g === falta);
    g.querySelector(".nom").textContent = si ? NOMBRES[i] : `Regalo ${i + 1}`;
    g.setAttribute("aria-label", si ? `Volver a ver: ${NOMBRES[i]}` : `Abrir el regalo ${i + 1}`);
  });
  const quedan = 3 - abiertos.length;
  $(".guia").textContent = ["Los tres son tuyos. Tocá cualquiera para volver a verlo.", "Te queda uno por abrir.", "Te quedan dos por abrir.", "Son tres. Tocá uno para abrirlo."][quedan];
  $(".otra").hidden = quedan > 0;
}
function guardar(l) { abiertos = l; try { localStorage.setItem(K, JSON.stringify(l)); } catch {} pintar(); }

// Migas de cookie que saltan al abrir
function migas(x, y) {
  if (quieto) return;
  for (let i = 0; i < 26; i++) {
    const m = document.createElement("i"), t = 5 + Math.random() * 11, a = -Math.PI * Math.random(), d = 80 + Math.random() * 150;
    m.className = "miga";
    m.style.cssText = `left:${x}px;top:${y}px;width:${t}px;height:${t * 0.85}px;background:${["#d9a869", "#b97d43", "#5a3322", "#0a1d42"][i % 4]}`;
    document.body.append(m);
    m.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d}px) rotate(200deg)`, opacity: 1, offset: 0.45, easing: "ease-in" }, { transform: `translate(${Math.cos(a) * d * 1.4}px,${Math.sin(a) * d + 260}px) rotate(520deg)`, opacity: 0 }],
      { duration: 1100 + Math.random() * 400, easing: "ease-out" }).onfinish = () => m.remove();
  }
}

async function abrir(n) {
  if (ocupado) return;
  ocupado = true;
  const g = gs[n - 1], c = g.getBoundingClientRect(), x = c.left + c.width / 2, y = c.top + c.height * 0.45, r = $("#r" + n);
  r.style.setProperty("--x", x + "px"); r.style.setProperty("--y", y + "px");
  if (!abiertos.includes(n)) {
    g.classList.remove("toca"); g.classList.add("abriendo");
    await espera(420);
    g.classList.remove("abriendo");
    migas(x, y);
    guardar([...abiertos, n]);
    await espera(850);
  }
  ocupado = false;
  location.hash = "regalo-" + n;
}
// La dirección manda: así el botón "atrás" del celular vuelve a los regalos
function ver() {
  const n = +(location.hash.match(/^#regalo-([123])$/) || [])[1] || 0;
  document.querySelectorAll("dialog[open]").forEach((d) => d.id !== "r" + n && d.close());
  const r = n && $("#r" + n);
  if (!r) return;
  if (!abiertos.includes(n)) guardar([...abiertos, n]);
  if (r.open) return;
  r.classList.add("sale"); r.showModal(); r.scrollTop = 0;
  $("#t" + n).focus({ preventScroll: true });
}
const volver = () => { history.replaceState(null, "", location.pathname); ver(); };
gs.forEach((g) => (g.onclick = () => abrir(+g.dataset.n)));
document.querySelectorAll("[data-fin]").forEach((b) => (b.onclick = volver));
document.querySelectorAll("[data-sig]").forEach((b) => (b.onclick = async () => { const n = +b.dataset.sig; volver(); gs[n - 1].scrollIntoView({ block: "center" }); await espera(350); abrir(n); }));
document.querySelectorAll("dialog").forEach((d) => (d.oncancel = (e) => { e.preventDefault(); volver(); }));
$(".otra").onclick = () => { guardar([]); scrollTo(0, 0); };
addEventListener("hashchange", ver);
pintar(); ver();
