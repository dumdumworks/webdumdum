import { esqueleto } from "../shell.mjs";

export const XP = "/experiencias";
export const TALLERES = XP + "/talleres";

function page(i, data, path, cuerpo) {
  const s = data.seo.find((r) => r.p === path);
  return {
    titulo: i.t(s.t, s.te),
    desc: i.t(s.d, s.de),
    cuerpo,
    ld: data.ldGlobal,
  };
}

function photo(name, alt) {
  const src = "/img/taller/" + name;
  return `<img alt="${alt}" src="${src}-800.jpg" srcset="${src}-480.jpg 480w, ${src}-800.jpg 800w, ${src}.jpg 1400w" sizes="(max-width:760px) 100vw, 48vw">`;
}

export function experiencias(i, data) {
  const { t, ruta } = i;
  const main = `<section class="xp xp-home">
    <div class="tiny">DUM DUM™ / MADRID</div>
    <h1 class="h-display">${t("Experiencias.", "Experiences.")}</h1>
    <div class="xp-grid">
      <article>
        ${photo("02-masa", t("Preparación de la masa", "Making dumpling dough"))}
        <p class="tiny">01 / ${t("POR PLAZAS", "INDIVIDUAL TICKETS")} · CHAMBERÍ</p>
        <h2>${t("Taller de dumplings", "Dumpling workshop")}</h2>
        <p>${t("Ven por tu cuenta o con amigos. Aprende a rellenar, plegar y cocinar dumplings. Después, a la mesa.", "Come solo or bring friends. Learn to fill, fold and cook dumplings, then sit down to eat together.")}</p>
        <a class="btn red" href="${ruta(TALLERES)}" data-xp-dates>${t("Ver fechas y plazas", "See dates and availability")} →</a>
      </article>
      <article>
        ${photo("01-equipos", t("Taller en grupo", "Group workshop"))}
        <p class="tiny">02 / ${t("GRUPOS PRIVADOS", "PRIVATE GROUPS")}</p>
        <h2>${t("Un taller para tu equipo", "A workshop for your team")}</h2>
        <p>${t("¿Queréis una fecha solo para vosotros? Contadnos cuántos sois y os preparamos una propuesta.", "Want a date to yourselves? Tell us your group size and we’ll put together a proposal.")}</p>
        <a class="btn" href="${ruta("/taller-team-building")}">${t("Ver talleres privados", "Explore private workshops")} →</a>
      </article>
    </div>
  </section>`;
  return page(i, data, XP, esqueleto(i, XP, data.locales, main));
}

export function talleres(i, data) {
  const { t, ruta } = i;
  return page(
    i,
    data,
    TALLERES,
    `<main class="xp xp-shop">
    <nav><a class="brand" href="${ruta("/")}">DUM DUM™</a>
      <a href="${ruta(XP)}">← ${t("Experiencias", "Experiences")}</a>
      <a id="xp-lang" hreflang="${t("en", "es")}" href="${t("/en", "") + TALLERES}">${t("EN", "ES")}</a>
    </nav>
    <div class="xp-grid">
      <section>
        ${photo("03-dumplings", "Dumplings")}
        <p class="tiny">MADRID / CHAMBERÍ · BLASCO DE GARAY, 10</p>
        <h1>${t("Taller de dumplings.", "Dumpling workshop.")}</h1>
        <p>${t("Rellena, pliega y cocina tus dumplings. Después, compártelos con el grupo.", "Fill, fold and cook your dumplings. Then share them with the group.")}</p>
      </section>
      <section class="xp-panel">
        <p class="tiny xp-flag">${t("PRUEBAS · SIN CARGOS", "SANDBOX · NO REAL CHARGES")}</p>
        <div id="xp" tabindex="-1">${t("Consultando fechas…", "Checking dates…")}</div>
        <p role="alert" id="xp-alert"></p>
        <noscript>${t("Activa JavaScript para reservar.", "Enable JavaScript to book.")}</noscript>
      </section>
    </div>
  </main>`,
  );
}
