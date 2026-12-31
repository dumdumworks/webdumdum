import { el, mediaElement, title } from "../../panel/ficha.js";

// Only included on the test home. Keep the static fallback and the private
// workshop card if the isolated catalogue cannot be reached.
async function show() {
  const original = document
    .querySelector("[data-xp-dates]")
    ?.closest("article");
  if (!original) return;
  const r = await fetch("/api/experiences/list", {
    method: "POST",
    body: "{}",
    credentials: "omit",
    headers: { "content-type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) return;
  const { catalog, sessions } = await r.json();
  if (!catalog?.length) return;
  const en = document.documentElement.lang === "en";
  const t = (es, english) => (en ? english : es);
  const base = original.querySelector("a").getAttribute("href");
  const cards = catalog.map(({ id, spec, state, price, duration }) => {
    const article = el("article"),
      label = title(spec, en);
    const dates = sessions.filter((s) => s.workshop === id);
    const hasDates = state === "live" && dates.length;
    const number = dates.length
      ? Math.min(...dates.map((s) => s.price))
      : price;
    const money = (number / 100).toLocaleString(en ? "en-GB" : "es-ES", {
      style: "currency",
      currency: "EUR",
    });
    const link = el(
      "a",
      hasDates
        ? t("Ver fechas y plazas →", "See dates and availability →")
        : t("Ver el taller →", "Explore the workshop →"),
      "btn red",
    );
    link.href = base + "?taller=" + encodeURIComponent(id);
    link.dataset.xpDates = id;
    const tag = (en && spec.en.tag) || spec.es.tag;
    const status = hasDates
      ? t("Por plazas", "Individual tickets")
      : state === "paused"
        ? t("Ventas en pausa", "Sales paused")
        : t("Próximamente", "Coming soon");
    article.append(
      mediaElement(spec.photo || "/img/taller/02-masa-800.jpg", label),
      el("p", [status, tag, "Chamberí"].filter(Boolean).join(" · "), "tiny"),
      el("h2", label),
      el(
        "p",
        (en && (spec.en.subtitle || spec.en.description)) ||
          spec.es.subtitle ||
          spec.es.description,
      ),
      el(
        "p",
        (dates.some((s) => s.price !== number) ? t("Desde ", "From ") : "") +
          money +
          t(" con IVA", " incl. VAT") +
          (dates.some(
            (s) =>
              Date.parse(s.ends) - Date.parse(s.starts) !== duration * 60000,
          )
            ? ""
            : " · " + duration + " min"),
      ),
      link,
    );
    return article;
  });
  if (sessions.some((s) => !s.workshop)) {
    original.querySelector("a").setAttribute("href", base + "?taller=original");
    original.before(...cards);
  } else original.replaceWith(...cards);
}
show().catch(() => {});
