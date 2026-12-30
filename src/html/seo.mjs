// ─────────────────────────────────────────────────────────────
// Título y descripción de cada ruta: FUENTE ÚNICA (title, meta description,
// Open Graph y Twitter). t/d en español, te/de en inglés. "og" es la imagen
// al compartir la ruta: img/og/<og>.jpg, 1200×630 (la misma en los dos idiomas).
// ─────────────────────────────────────────────────────────────
export const ROUTES_SEO = [
  { p: "/experiencias", og: "eventos", t: "Experiencias en Madrid · DUM DUM",
    te: "Experiences in Madrid · DUM DUM", d: "Talleres de dumplings por plazas en Chamberí y experiencias para grupos.",
    de: "Book a dumpling workshop in Chamberí or plan a private group experience." },
  { p: "/experiencias/talleres", og: "eventos", t: "Taller de dumplings en Chamberí · DUM DUM",
    te: "Dumpling workshop in Chamberí · DUM DUM", d: "Consulta las fechas y reserva tu plaza en Madrid. Prepara dumplings y compártelos en la mesa.",
    de: "See dates and book your spot in Madrid. Make dumplings and share a meal." },
  { p: "/", og: "home", t: "DUM DUM\u2122 \u2014 Dumplings & Desobediencia",
    d: "Los dumplings m\u00e1s diferentes y mejor valorados de Espa\u00f1a. Abiertos todos los d\u00edas. Para tomar, para recoger y a domicilio.",
    te: "DUM DUM\u2122 \u2014 Dumplings & Disobedience",
    de: "The most different and best-rated dumplings in Spain. Open every day. Eat in, take away or delivery." },
  // Sin "d"/"de": la descripci\u00f3n de /menu se arma en menu.mjs con la cifra
  // real de la carta viva (para que nunca diga un n\u00famero de dumplings que ya
  // no es verdad).
  { p: "/menu", og: "menu", t: "La carta de Dumplings de DUM DUM",
    te: "DUM DUM's Dumpling Menu" },
  { p: "/locales", og: "locales", t: "DUM DUM\u2122 \u2014 Locales y reservas",
    d: "Reserva mesa en Chamber\u00ed o tu evento en Bernab\u00e9u. O ambas :).",
    te: "DUM DUM\u2122 \u2014 Locations and bookings",
    de: "Book a table in Chamber\u00ed or your event at Bernab\u00e9u. Or both :)." },
  // te/de: título y descripción en inglés, para las páginas que ya existen
  // como /en/… (las genera build.mjs). React no los usa.
  { p: "/locales/chamberi", og: "chamberi", t: "DUM DUM\u2122 Chamber\u00ed \u2014 Dumplings en Blasco de Garay, Madrid",
    d: "El local original de DUM DUM\u2122, en Blasco de Garay 10 (Chamber\u00ed, Madrid). Dumplings de autor, carta corta y uno nuevo cada mes. Abierto todos los d\u00edas.",
    te: "DUM DUM\u2122 Chamber\u00ed \u2014 Dumplings on Blasco de Garay, Madrid",
    de: "The original DUM DUM\u2122 spot, at Blasco de Garay 10 (Chamber\u00ed, Madrid). Signature dumplings, a short menu and a new one every month. Open every day." },
  { p: "/locales/bernabeu", og: "bernabeu", t: "DUM DUM\u2122 Bernab\u00e9u \u2014 Eventos en Infanta Mercedes, Madrid",
    d: "El local de eventos de DUM DUM\u2122, en Infanta Mercedes 17 (Madrid), a cinco minutos del Santiago Bernab\u00e9u. Dumplings de autor en un espacio di\u00e1fano con cocina abierta.",
    te: "DUM DUM\u2122 Bernab\u00e9u \u2014 Events on Infanta Mercedes, Madrid",
    de: "DUM DUM\u2122's events space, at Infanta Mercedes 17 (Madrid), five minutes from the Santiago Bernab\u00e9u. Signature dumplings in an open-plan space with an open kitchen." },
  { p: "/eventos", og: "eventos", t: "DUM DUM\u2122 \u2014 Eventos en Madrid",
    d: "Espacios cool para eventos en Madrid.",
    te: "DUM DUM\u2122 \u2014 Events",
    de: "Cool spaces for events in Madrid." },
  { p: "/taller-team-building", og: "taller", t: "DUM DUM\u2122 \u2014 Team Building con Taller de Dumplings",
    d: "Taller de dumplings para tu equipo, en Madrid. Din\u00e1micas por equipos, degustaci\u00f3n incluida, desde 65\u20ac/persona. Descarga el dossier con tarifas.",
    te: "DUM DUM\u2122 \u2014 Team Building Dumpling Workshop",
    de: "A dumpling-making workshop for your team, in Madrid. Team activities, tasting included, from \u20ac65/person. Download the dossier with rates." },
  { p: "/comidas-empresa", og: "eventos", t: "DUM DUM\u2122 \u2014 Men\u00fas de empresa en Madrid",
    d: "Tres men\u00fas cerrados para comidas y cenas de empresa en Madrid: precio por persona, bebida incluida y dumplings de autor. Pide presupuesto.",
    te: "DUM DUM\u2122 \u2014 Company menus in Madrid",
    de: "Three fixed menus for company lunches and dinners in Madrid: one price per person, drinks included and signature dumplings. Get a quote." },
  { p: "/contacto", og: "contacto", t: "DUM DUM\u2122 \u2014 Contacto",
    d: "dumdum@dum-dum.es / +34 686 486 261",
    te: "DUM DUM\u2122 \u2014 Contact",
    de: "dumdum@dum-dum.es / +34 686 486 261" }
];

// Imagen para compartir de una ruta ("/menu" → img/og/menu.jpg). Si una ruta
// nueva aún no tiene la suya, cae a la de la home.
export const ogDe = (ruta) => "img/og/" + (ROUTES_SEO.find((r) => r.p === ruta)?.og || "home") + ".jpg";
