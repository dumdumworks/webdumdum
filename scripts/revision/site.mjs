import { el, card, mediaElement, title } from "../../panel/ficha.js";
import { estado } from "../../src/islas/estado.js";
import { menuMovil } from "../../src/islas/menu-movil.js";
import { home } from "../../src/islas/home.js";
import { faq } from "../../src/islas/faq.js";
import { eventos } from "../../src/islas/eventos.js";
import { ir } from "../../src/islas/ir.js";
import { carta } from "../../src/islas/carta.js";
import { galerias } from "../../src/islas/galeria.js";

const en = document.documentElement.lang === "en",
  t = (es, english) => (en ? english : es);
const path = (en ? "/en" : "") + "/experiencias";
const money = (cents) =>
  (cents / 100).toLocaleString(en ? "en-GB" : "es-ES", {
    style: "currency",
    currency: "EUR",
  });
const link = (text, href, cls = "") =>
  Object.assign(el("a", text, cls), { href });
const bar = el("aside", "", "review-bar");
bar.append(
  el("b", t("Revisión privada", "Private preview")),
  link(t("Editar talleres ↗", "Edit workshops ↗"), "/panel/#experiencias"),
);
document.body.append(bar);
const hint = el("div", "", "review-hint");
hint.hidden = true;
hint.setAttribute("role", "status");
document.body.append(hint);
let timer;
document.addEventListener(
  "click",
  (event) => {
    const target = event.target.closest(
      "[data-reservar],[data-pide],[data-inactive],[data-cookies],[data-llamar],a",
    );
    if (!target) return;
    if (
      target.matches(
        "[data-reservar],[data-pide],[data-inactive],[data-cookies],[data-llamar]",
      ) ||
      (target.href &&
        new URL(target.href, location.href).origin !== location.origin)
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      hint.textContent = t(
        "Acción externa desactivada durante la revisión.",
        "External actions are disabled in this preview.",
      );
      hint.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => (hint.hidden = true), 2800);
    }
  },
  true,
);
for (const init of [menuMovil, estado, home, faq, eventos, ir, carta, galerias])
  init();
const list = document.querySelector(".xp-home .xp-grid"),
  shop = document.querySelector(".xp-shop .xp-grid");
// Keep review controls in the layout so they cannot cover a price or a link.
if (list) list.parentElement.prepend(bar);
if (shop) shop.before(bar);
const summary = (d) =>
  money(d.price) +
  t(" por persona · ", " per person · ") +
  [
    Math.floor(d.duration / 60) && Math.floor(d.duration / 60) + " h",
    d.duration % 60 && (d.duration % 60) + " min",
  ]
    .filter(Boolean)
    .join(" ");
function listing(d) {
  const name = title(d, en),
    article = el("article");
  const s = (en && d.en.subtitle) || d.es.subtitle;
  const action = link(
    t("Ver el taller →", "View workshop →"),
    path + "/talleres?taller=" + d.id,
    "btn red",
  );
  action.setAttribute(
    "aria-label",
    t("Ver el taller", "View workshop") + " · " + name,
  );
  article.append(
    mediaElement(d.photo || "/img/taller/02-masa-800.jpg", name),
    el("p", d.mode === "soon" ? t("PRÓXIMAMENTE", "COMING SOON") : s, "tiny"),
    el("h2", name),
    el("strong", summary(d)),
    el("p", (en && d.en.description) || d.es.description),
    action,
  );
  return article;
}
function detail(d) {
  const lang = document.getElementById("xp-lang");
  lang.href = lang.pathname + "?taller=" + d.id;
  const box = el("section", "", "xp-panel");
  const label = (en && d.en.subtitle) || d.es.subtitle;
  box.append(
    el(
      "p",
      t("CHAMBERÍ · VISTA PRIVADA", "CHAMBERÍ · PRIVATE PREVIEW"),
      "tiny xp-flag",
    ),
    el("h2", label),
    el("p", summary(d)),
  );
  if (d.mode === "soon") {
    box.append(el("strong", t("Próximamente", "Coming soon")));
  } else {
    const choose = el("label", t("Plazas de prueba", "Test seats")),
      number = el("select");
    for (let i = 1; i <= Math.min(d.limit, d.capacity); i++)
      number.add(new Option(String(i), String(i)));
    choose.append(number);
    const total = el("strong"),
      submit = el("button", t("Simular reserva", "Simulate booking"), "xp-cta");
    const msg = el(
      "p",
      t(
        "Simulación privada. No se guarda ninguna reserva ni se realiza ningún cargo.",
        "Private simulation. No bookings or charges will be made.",
      ),
    );
    msg.setAttribute("role", "status");
    const reset = () => {
      total.textContent =
        t("Total con IVA · ", "Total incl. VAT · ") +
        money(d.price * Number(number.value));
    };
    number.onchange = reset;
    reset();
    submit.onclick = () => {
      choose.hidden = submit.hidden = true;
      msg.textContent = t(
        "Simulación completada. No se han reservado plazas, cobrado ni enviado mensajes.",
        "Simulation complete. No seats booked, payments made or emails sent.",
      );
      const again = el("button", t("Volver a probar", "Try again"));
      again.onclick = () => detail(d);
      box.append(again);
    };
    box.append(choose, total, submit, msg);
  }
  box.append(link(t("← Volver a Experiencias", "← Back to Experiences"), path));
  const copy = card(d, en);
  const jump = link(
    d.mode === "soon"
      ? t("Ver estado", "Check status")
      : t("Simular plazas ↓", "Try seats ↓"),
    "#review-seats",
    "review-jump",
  );
  box.id = "review-seats";
  box.tabIndex = -1;
  jump.addEventListener("click", (event) => {
    event.preventDefault();
    box.focus({ preventScroll: true });
    box.scrollIntoView({ block: "start" });
  });
  const price = el("div", summary(d), "review-price");
  price.append(jump);
  copy.querySelector("h1").after(price);
  shop.replaceChildren(copy, box);
}
async function refresh() {
  const res = await fetch("/api/review", { cache: "no-store" });
  if (!res.ok) throw Error();
  const { site, items } = await res.json();
  const hidden = ["draft", "hidden"].includes(site.mode);
  for (const a of document.querySelectorAll('a[href="' + path + '"]'))
    if (!a.closest(".xp-shop")) a.hidden = hidden;
  if (!list && !shop) return;
  const empty = el(
    "p",
    t(
      "Esta sección está oculta en la vista privada.",
      "This section is hidden in the private preview.",
    ),
  );
  if (hidden) {
    (list || shop).replaceChildren(empty);
    return;
  }
  if (list) {
    const team = list
      .querySelector('a[href$="/taller-team-building"]')
      ?.closest("article");
    if (team)
      team.querySelector(".tiny").textContent = t(
        "GRUPOS PRIVADOS",
        "PRIVATE GROUPS",
      );
    list.replaceChildren(...items.map(listing), ...(team ? [team] : []));
  } else {
    const id = new URLSearchParams(location.search).get("taller");
    const selected = id ? items.find((d) => d.id === id) : items[0];
    if (selected) detail(selected);
    else
      shop.replaceChildren(
        link(
          t("Ver los talleres disponibles", "View available workshops"),
          path,
        ),
      );
  }
}
if (list) list.querySelector("article")?.remove();
if (shop) shop.replaceChildren();
refresh().catch(() => {
  hint.hidden = false;
  hint.textContent = t(
    "No se pudo leer el catálogo. Vuelve a abrir la revisión.",
    "Unable to load the catalog. Reopen the preview.",
  );
});
window.addEventListener("pageshow", (e) => {
  if (e.persisted) location.reload();
});
