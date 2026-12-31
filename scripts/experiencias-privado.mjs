// Manual and shared draft editors. Not included in the live Pages build.
import { mount } from "/panel/experiencias.js";
import { el, localMedia, mediaElement } from "/panel/ficha.js";

const get = (id) => document.getElementById(id);
const tabs = ["Carta", "Avisos", "Xp"];
const shared = document.documentElement.dataset.review === "shared";
if (shared) {
  get("viewSite").textContent = "Ver web privada ↗";
  get("viewSite").onclick = () =>
    window.open("/experiencias", "_blank", "noopener");
} else get("viewSite").remove();
get("saveTxt").textContent = shared ? "Revisión privada" : "Borradores locales";
get("tabXp").hidden = false;
get("brandSub").textContent = "Editor de carta";
get("bodyAvisos").replaceChildren(
  el("h2", "Avisos"),
  el("p", "Los avisos de la web están desconectados en esta copia."),
);
const carta = get("bodyCarta");
carta.replaceChildren(
  el("h2", "Carta · Solo lectura"),
  el(
    "p",
    "Para copiar un plato, abre Experiencias y elige «Añadir desde la carta» en Menú gastronómico.",
  ),
);
for (const id of tabs) {
  const button = get("tab" + id);
  const pane = get("body" + id);
  if (id !== "Xp") pane.className = "xe-reference";
  button.setAttribute("aria-controls", pane.id);
  button.onclick = () => {
    for (const name of tabs) {
      get("body" + name).hidden = name !== id;
      get("tab" + name).setAttribute("aria-pressed", String(name === id));
    }
  };
}
get("tabXp").click();
get("loadScreen").hidden = true;
mount(get("bodyXp"), { privateDrafts: true, shared });
async function showMenu() {
  const response = await fetch("/api/menu");
  if (!response.ok) throw Error();
  const menu = await response.json();
  for (const section of menu.sections) {
    const cards = el("div", "", "xe-dishes");
    for (const dish of section.items) {
      if (dish.archived) continue;
      const item = el("article");
      const photo = "/" + (dish.image || "").replace(/^\/+/, "");
      if (localMedia(photo)) item.append(mediaElement(photo, ""));
      item.append(el("b", dish.name));
      cards.append(item);
    }
    if (cards.childElementCount) carta.append(el("h3", section.title), cards);
  }
}
showMenu().catch(() =>
  carta.append(el("p", "No se pudo leer la copia de Carta.")),
);
