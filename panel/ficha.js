// Same document builder for a draft preview and the public copy.
export function el(tag, value = "", cls = "") {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (value !== "") node.textContent = value;
  return node;
}
export function localMedia(path, video = false) {
  return (
    typeof path === "string" &&
    (/^\/img\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:png|webp|jpe?g|avif)$/i.test(
      path,
    ) ||
      (video && /^\/img\/menu\/[a-zA-Z0-9_.-]+\.(mp4|webm)$/i.test(path)))
  );
}
export function mediaElement(path, label, draftBase = "") {
  if (!localMedia(path, true)) return el("span");
  const video = /\.(mp4|webm)$/i.test(path);
  const node = el(video ? "video" : "img");
  if (video) {
    node.controls = true;
    node.preload = "none";
    node.setAttribute("aria-label", label);
  } else {
    node.alt = label;
    node.loading = "lazy";
  }
  node.src = path.startsWith("/img/menu/xp-") ? draftBase + path : path;
  return node;
}
export function title(spec, en) {
  return (en && spec?.en?.title) || spec?.es?.title || "";
}
export function card(
  spec,
  en = false,
  { compact = false, draftBase = "" } = {},
) {
  const root = el("div", "", "xp-copy");
  const t = (es, english) => (en ? english : es);
  const copy = (k) => (en && spec.en[k]) || spec.es[k] || "";
  const tr = (o, k) => (en && o[k + "En"]) || o[k] || "";
  if (!compact) {
    if (spec.photo)
      root.append(mediaElement(spec.photo, copy("title"), draftBase));
    root.append(
      el(
        "small",
        ["MADRID / CHAMBERÍ", copy("tag")].filter(Boolean).join(" · "),
      ),
      el("h1", copy("title")),
    );
    if (copy("subtitle")) root.append(el("strong", copy("subtitle")));
    root.append(el("p", copy("description")));
  }
  const facts = [
    copy("language"),
    spec.age > 0 && t("Desde " + spec.age + " años", "Ages " + spec.age + "+"),
    spec.limit &&
      t(
        "Máximo " + spec.limit + " por compra",
        "Up to " + spec.limit + " per booking",
      ),
  ].filter(Boolean);
  if (facts.length) root.append(el("p", facts.join(" · "), "xp-facts"));
  const section = (label) => {
    const box = el("details");
    box.append(el("summary", label));
    root.append(box);
    return box;
  };
  if (spec.program.length) {
    const box = section(t("Programa", "Schedule"));
    for (const p of spec.program)
      box.append(el("p", "+" + p.minute + " min · " + tr(p, "name")));
  }
  const dishes = spec.menu.filter((d) => d.visible !== false);
  if (dishes.length) {
    const box = section(t("Menú", "Menu"));
    let last;
    for (const d of dishes) {
      if (last !== tr(d, "section"))
        box.append(el("h3", (last = tr(d, "section"))));
      const dish = el("div", "", "xp-dish");
      if (d.photo) dish.append(mediaElement(d.photo, tr(d, "name"), draftBase));
      const info = el("div");
      info.append(el("b", tr(d, "name") + " × " + d.quantity));
      for (const k of ["detail", "allergens", "alternatives"])
        if (tr(d, k))
          info.append(
            el(
              "p",
              (k === "allergens" ? t("Alérgenos · ", "Allergens · ") : "") +
                tr(d, k),
            ),
          );
      dish.append(info);
      box.append(dish);
    }
  }
  const info = {
    included: t("Qué incluye", "Included"),
    bring: t("Qué traer", "What to bring"),
    arrival: t("Llegada", "Arrival"),
    meeting: t("Punto de encuentro", "Meeting point"),
    access: t("Accesibilidad", "Accessibility"),
    allergies: t("Alergias", "Allergies"),
    faq: t("Preguntas frecuentes", "FAQ"),
    terms: t("Condiciones", "Terms"),
    cancellation: t("Cambios y cancelaciones", "Changes and cancellations"),
  };
  for (const [k, label] of Object.entries(info))
    if (copy(k)) section(label).append(el("p", copy(k)));
  if (!compact && spec.media.some((m) => m.src)) {
    const box = section(t("Fotos y vídeos", "Gallery"));
    for (const m of spec.media)
      if (m.src)
        box.append(mediaElement(m.src, m.alt || copy("title"), draftBase));
  }
  return root;
}
