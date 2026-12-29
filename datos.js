// ─────────────────────────────────────────────────────────────
//  TODO lo que cambia en AUMI se edita acá: precios, salsas, zonas, reseñas.
//  Los precios van sin puntos ni signo $: 13000 = $13.000
// ─────────────────────────────────────────────────────────────
const AUMI = {
  whatsapp: "5492214985429",
  instagram: "aumi.ok",
  resenasGoogle: "https://g.page/r/CdFuBIasA_cqEBM/review",            // link de "Pedir opiniones" de la ficha de Google. Vacío = el botón abre WhatsApp
  tarjeta: "https://tanteado.com.ar/c/aumi-cookies", // tarjeta de sellos. Vacío = no se muestra
  horario: "de 12 a 17:30",
  retiro: "423 bis y calle 15 (casa de 2 pisos)",     // vacío = no se ofrece retirar
  aviso: "",                    // cartel arriba de todo. Ej: "Hoy no entregamos, volvemos el jueves"

  box: {
    nombre: "Mini cookies",
    bajada: "Estilo New York · Proteicas",
    precio: 13000,
    unidades: 10,
    // galería de la ficha, en este orden. Con "video", la foto es la imagen de espera
    galeria: [
      { foto: "img/menu-cookies.jpg", alt: "Diez mini cookies con una salsa" },
      { foto: "img/dip-leche.jpg", video: "vid/salsa-leche.mp4", alt: "Video: mini cookie mojada en chocolate con leche" },
      { foto: "img/box-cerca.jpg", alt: "Mini cookies de cerca, con trozos de chocolate" },
      { foto: "img/box-plato.jpg", alt: "Plato con mini cookies y la tarjeta de AUMI" },
      { foto: "img/dip-nutella.jpg", video: "vid/salsa-nutella.mp4", alt: "Video: mini cookie mojada en Nutella" },
    ],
    // desplegables de la ficha
    info: [
      { p: "Qué trae", r: "10 mini cookies estilo New York y 1 salsa a elección. Cada box tiene 20 g de proteína." },
      { p: "Ingredientes y alérgenos", r: "Harina de avena, de trigo y de almendra, proteína en polvo, huevo, leche, azúcar mascabo y chocolate, entre otros. Contiene gluten, frutos secos, huevo y leche. Si tenés alguna alergia, consultanos antes de pedir." },
      { p: "Cómo guardarlas", r: "Duran 2 días desde que se hornean. Guardalas en su caja, en un lugar fresco y sin humedad. Lo ideal es comerlas en el momento." },
    ],
    salsasIncluidas: 1,         // cuántas salsas trae cada box
    disponible: true,
  },

  // disponible: false = se muestra "Sin stock" y no se puede pedir
  salsas: [
    { id: "semiamargo", nombre: "Chocolate semiamargo",          precio: 2000, disponible: true, foto: "img/salsa-semiamargo.jpg", dip: "img/dip-semiamargo.jpg", video: "vid/salsa-semiamargo.mp4" },
    { id: "leche",      nombre: "Chocolate con leche",           precio: 2000, disponible: true, foto: "img/salsa-leche.jpg",      dip: "img/dip-leche.jpg",      video: "vid/salsa-leche.mp4" },
    { id: "pistacho",   nombre: "Pistacho con chocolate blanco", precio: 3500, disponible: true, foto: "img/salsa-pistacho.jpg",   dip: "img/dip-pistacho.jpg",   video: "vid/salsa-pistacho.mp4" },
    { id: "nutella",    nombre: "Nutella",                       precio: 2500, disponible: true, foto: "img/salsa-nutella.jpg",    dip: "img/dip-nutella.jpg",    video: "vid/salsa-nutella.mp4" },
  ],

  zonas: [
    { nombre: "Villa Elisa",              precio: 1000 },
    { nombre: "City Bell",                precio: 2000 },
    { nombre: "Gonnet",                   precio: 3000 },
    { nombre: "Arturo Seguí y El Rincón", precio: 3000 },
    { nombre: "La Plata",                 precio: 4000 },
  ],

  // alias vacío = no se muestra el recuadro para copiarlo
  pagos: {
    medios: ["Mercado Pago", "Transferencia", "Efectivo"],
    alias: "Aumi05",
    titular: "Agustin Damian Romero",
  },

  // {salsas}, {zonas}, {retiro} y {horario} se completan solos con los datos de arriba
  preguntas: [
    { p: "¿Puedo sumar más salsas?", r: "Sí, todas las que quieras: {salsas}. Se agregan en el paso siguiente." },
    { p: "¿A dónde llegan y cuánto sale el envío?", r: "{zonas}. ¿Estás en otra zona? Escribinos y te decimos." },
    { p: "¿Puedo retirarlo?", r: "Sí, sin costo, en {retiro}, {horario} hs." },
    { p: "¿Cuándo llega mi pedido?", r: "Entregamos {horario} hs. Cuando completás el pedido te escribimos por WhatsApp para confirmarlo y coordinar el día." },
    { p: "¿Cómo funciona la tarjeta de sellos?", r: "La guardás gratis en tu celular y arrancás con 1 sello de regalo. Cada box suma 1 sello. Con 5 tenés 50% en una box, sin salsas extra ni envío. Con 10 te llevás una box gratis con su salsa: solo pagás el envío, o la retirás sin costo." },
    { p: "¿Cómo pago?", r: "Por transferencia o Mercado Pago al alias Aumi05, o en efectivo. Si transferís, tenés que mandarnos la captura del comprobante por WhatsApp." },
  ],

  // base de pedidos (Supabase). Vacío = modo prueba, los pedidos no llegan al panel de otro celular
  base: { url: "https://ehpeycawdfducptkzcmo.supabase.co", clavePublica: "sb_publishable_GGFdqudfR0-omDMARpgFxw_45RQQ20b" },

  // Solo reseñas reales, copiadas de Google. Ej: { nombre: "Ana", estrellas: 5, texto: "..." },
  resenas: [],
};
