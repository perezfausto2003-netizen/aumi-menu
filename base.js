// Precios, stock y cartel que AUMI cambia desde el panel: pisan los de datos.js
function aplicarAjustes(a) {
  const n = (x, si) => (Number.isInteger(x) && x >= 0 ? x : si), sn = (x, si) => (typeof x === "boolean" ? x : si);
  if (!a || typeof a !== "object") return;
  for (const x of [AUMI.box, ...AUMI.salsas]) { const c = x === AUMI.box ? a.box : a.salsas?.[x.id]; x.precio = n(c?.precio, x.precio); x.disponible = sn(c?.disponible, x.disponible); }
  AUMI.zonas.forEach((z) => (z.precio = n(a.zonas?.[z.nombre], z.precio)));
  if (typeof a.aviso === "string") AUMI.aviso = a.aviso;
}
// Conexión con la base de pedidos. Sin AUMI.base.url funciona en modo prueba: guarda solo en este navegador.
const Base = (() => {
  const { url, clavePublica } = AUMI.base, prueba = !url;
  const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const grabar = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const S = "aumi-sesion", P = "aumi-prueba", K = "aumi-caja";

  async function pedir(ruta, { metodo = "POST", cuerpo, token } = {}) {
    const r = await fetch(url + ruta, {
      method: metodo, signal: AbortSignal.timeout(8000),
      headers: { apikey: clavePublica, "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
      body: cuerpo && JSON.stringify(cuerpo),
    });
    if (!r.ok) throw Object.assign(new Error("Error " + r.status), { estado: r.status });
    const t = await r.text();
    return t ? JSON.parse(t) : null;
  }
  const sesionDe = (d) => { const s = { a: d.access_token, r: d.refresh_token, vence: Date.now() + (d.expires_in - 60) * 1000 }; grabar(S, s); return s; };
  async function token() {
    let s = leer(S);
    if (!s) throw Object.assign(new Error("Sin sesión"), { estado: 401 });
    if (Date.now() > s.vence) {
      try { s = sesionDe(await pedir("/auth/v1/token?grant_type=refresh_token", { cuerpo: { refresh_token: s.r } })); }
      catch (e) { if (e.estado >= 400 && e.estado < 500) { grabar(S, null); e.estado = 401; } throw e; }
    }
    return s.a;
  }

  return prueba ? {
    prueba,
    crear: async (p) => { const l = leer(P) || [], x = { ...p, id: crypto.randomUUID(), clave: crypto.randomUUID(), n: "AU-" + (1001 + l.length), creado: new Date().toISOString(), etapa: 0, pagado: false }; grabar(P, [x, ...l]); return { n: x.n, clave: x.clave }; },
    ver: async (c) => (leer(P) || []).find((x) => x.clave === c) || null,
    hayS: () => !!leer(S), entrar: async () => grabar(S, { prueba: 1 }), salir: () => grabar(S, null),
    listar: async () => leer(P) || [], historial: async () => leer(P) || [],
    ajustes: async () => leer("aumi-ajustes"), ajustar: async (d) => grabar("aumi-ajustes", d),
    marcar: async (id, c) => {
      const l = (leer(P) || []).map((x) => (x.id === id ? { ...x, ...c } : x)), p = l.find((x) => x.id === id), k = leer(K) || [], va = p.pagado && p.etapa !== 5;
      grabar(P, l);
      if (!va) grabar(K, k.filter((m) => m.pedido_id !== id));
      else if (!k.some((m) => m.pedido_id === id)) grabar(K, [{ id: crypto.randomUUID(), creado: new Date().toISOString(), fecha: new Date().toLocaleDateString("sv-SE"), tipo: "ingreso", monto: p.total, medio: /^efectivo/i.test(p.pago) ? "Efectivo" : "Digital", concepto: `Pedido ${p.n} · ${p.nombre}`, pedido_id: id }, ...k]);
    },
    caja: async (desde) => {
      const k = leer(K) || [], sum = (f) => k.filter(f).reduce((a, m) => a + m.monto, 0), neto = (x) => sum((m) => m.medio === x && m.tipo === "ingreso") - sum((m) => m.medio === x && m.tipo === "egreso");
      return [{ efectivo: neto("Efectivo"), digital: neto("Digital"), ingresos: sum((m) => m.tipo === "ingreso" && m.fecha >= desde), egresos: sum((m) => m.tipo === "egreso" && m.fecha >= desde) },
        k.filter((m) => m.fecha >= desde).sort((a, b) => (b.fecha + b.creado).localeCompare(a.fecha + a.creado))];
    },
    anotar: async (m) => grabar(K, [{ ...m, id: crypto.randomUUID(), creado: new Date().toISOString(), pedido_id: null }, ...(leer(K) || [])]),
    borrarMov: async (id) => grabar(K, (leer(K) || []).filter((m) => m.id !== id)),
  } : {
    prueba,
    crear: (p) => pedir("/rest/v1/rpc/crear_pedido", { cuerpo: { p } }),
    ver: (c) => pedir("/rest/v1/rpc/ver_pedido", { cuerpo: { c } }),
    hayS: () => !!leer(S),
    entrar: async (email, password) => { sesionDe(await pedir("/auth/v1/token?grant_type=password", { cuerpo: { email, password } })); },
    salir: () => grabar(S, null),
    listar: async () => pedir("/rest/v1/pedidos?select=*&order=creado.desc&limit=300", { metodo: "GET", token: await token() }),
    // todos los pedidos, de a 1000, para clientes y ventas
    historial: async () => {
      const t = await token(), todos = [];
      for (let i = 0; ; i += 1000) {
        const l = await pedir(`/rest/v1/pedidos?select=*&order=creado.desc,id&limit=1000&offset=${i}`, { metodo: "GET", token: t });
        todos.push(...l);
        if (l.length < 1000) return todos;
      }
    },
    ajustes: async () => (await pedir("/rest/v1/ajustes?select=datos", { metodo: "GET" }))[0]?.datos,
    ajustar: async (datos) => pedir("/rest/v1/ajustes?id=eq.true", { metodo: "PATCH", cuerpo: { datos }, token: await token() }),
    marcar: async (id, c) => pedir(`/rest/v1/pedidos?id=eq.${id}`, { metodo: "PATCH", cuerpo: c, token: await token() }),
    // caja: [totales, movimientos del período]
    caja: async (desde) => {
      const t = await token();
      return Promise.all([pedir("/rest/v1/rpc/caja_resumen", { cuerpo: { desde }, token: t }), pedir(`/rest/v1/caja?select=*&fecha=gte.${desde}&order=fecha.desc,creado.desc&limit=300`, { metodo: "GET", token: t })]);
    },
    anotar: async (m) => pedir("/rest/v1/caja", { cuerpo: m, token: await token() }),
    borrarMov: async (id) => pedir(`/rest/v1/caja?id=eq.${id}`, { metodo: "DELETE", token: await token() }),
  };
})();
