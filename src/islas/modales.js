// Los tres diálogos de la topbar: "Pide ya" (recoger / a domicilio → app), el
// selector de local para reservar y el widget de reservas de DISH.
// El marcado ya está en la página (src/html/shell.mjs); aquí solo se muestra y
// se oculta con `hidden`, se atrapa el foco y se monta el widget de DISH.
//
// Cualquier elemento de la página abre los modales con dos atributos:
//   data-pide              → "Pide ya" desde el principio
//   data-pide="domicilio"  → directo a elegir app
//   data-reservar          → reservar: selector de local
//   data-reservar="slug"   → reservar directamente en ese local
import { $, $$, emitir, atraparFoco } from "./nucleo.js";

// Un modal es su overlay; la caja del diálogo es su primer hijo. Lo usan
// también las ventanas de otras islas (los alérgenos de la carta).
export function modal(sel) {
  const overlay = $(sel);
  if (!overlay) return null;
  let soltar = null;
  // `m` es lo que se devuelve, y quien lo usa (los alérgenos de la carta, el
  // widget de DISH) a veces reasigna m.cerrar para añadir su propia limpieza
  // al cerrar. Los listeners de aquí llaman a m.cerrar() — no a una `cerrar`
  // capturada — para que siempre disparen esa versión reasignada, venga el
  // cierre del fondo, del botón [data-cerrar] o de fuera (Escape).
  const m = {
    overlay,
    abrir() {
      if (!overlay.hidden) return;
      overlay.hidden = false;
      soltar = atraparFoco(overlay.firstElementChild);
      sincronizarFlotante();
    },
    cerrar() {
      if (overlay.hidden) return;
      overlay.hidden = true;
      if (soltar) soltar();
      soltar = null;
      sincronizarFlotante();
    },
  };
  overlay.addEventListener("click", (e) => { if (e.target === overlay) m.cerrar(); });
  $$("[data-cerrar]", overlay).forEach((b) => b.addEventListener("click", () => m.cerrar()));
  return m;
}

let pide, reservar, dish;
const abiertos = () => [pide, reservar, dish].some((m) => m && !m.overlay.hidden);

// El flotante "Pide ya" se esconde mientras haya un modal abierto: los
// overlays solo tiñen al 40% y, si no, el botón se sigue intuyendo debajo.
function sincronizarFlotante() {
  const fab = $("[data-fab]");
  if (fab) fab.hidden = abiertos();
}

// ── Pide ya ──────────────────────────────────────────────────
function irA(paso) {
  $$("[data-paso]", pide.overlay).forEach((p) => { p.hidden = p.dataset.paso !== paso; });
}
export function abrirPide(paso) {
  cerrarTodo();
  irA(paso || "inicio");
  pide.abrir();
}
function prepararPide() {
  pide = modal('[data-modal="pide"]');
  if (!pide) return;
  $$("[data-ir]", pide.overlay).forEach((b) => b.addEventListener("click", () => irA(b.dataset.ir)));
}

// ── Reservar ─────────────────────────────────────────────────
let scriptDish = null;
function montarDish(wrap, eid) {
  desmontarDish(wrap);
  const tagid = "hors-" + eid;
  const div = document.createElement("div");
  div.id = tagid;
  wrap.appendChild(div);
  // Configuración global que lee widget.js de DISH: ID del local + colores DUM DUM.
  window._hors = [
    ["eid", eid], ["tagid", tagid], ["width", "100%"], ["height", ""],
    ["foregroundColor", "#ff001e"], ["backgroundColor", "#fffaf3"],
    ["linkColor", "#ff001e"], ["errorColor", "#ff001e"],
    ["primaryButtonForegroundColor", "#fffaf3"], ["primaryButtonBackgroundColor", "#ff001e"],
    ["secondaryButtonForegroundColor", "#ff001e"], ["secondaryButtonBackgroundColor", "#fffaf3"],
  ];
  scriptDish = document.createElement("script");
  scriptDish.src = "https://reservation.dish.co/widget.js";
  scriptDish.async = true;
  document.body.appendChild(scriptDish);
}
function desmontarDish(wrap) {
  if (scriptDish) { try { scriptDish.remove(); } catch (e) {} scriptDish = null; }
  wrap.replaceChildren();
}
export function abrirReservar(slug) {
  cerrarTodo();
  // Cada apertura cuenta como conversión (es el evento marcado en Ads).
  emitir("dumdum:open-reserve", { local: slug || null });
  if (!slug) { reservar.abrir(); return; }
  const wrap = $("[data-dish]", dish.overlay);
  const local = JSON.parse(wrap.dataset.dish)[slug];
  if (!local) return;
  $$("[data-local-nombre]", dish.overlay).forEach((s) => { s.textContent = local.nombre; });
  montarDish(wrap, local.eid);
  dish.abrir();
}
function prepararReservar() {
  reservar = modal('[data-modal="reservar"]');
  dish = modal('[data-modal="dish"]');
  if (!dish) return;
  // La tarjeta de un local solo de eventos es un enlace: en /eventos es un ancla
  // de la propia página, así que el selector se cierra a mano.
  $$("a[href]", reservar.overlay).forEach((a) => a.addEventListener("click", () => reservar.cerrar()));
  // Al cerrar, el widget se desmonta: la próxima apertura arranca de cero.
  const cerrarDish = dish.cerrar;
  dish.cerrar = () => { cerrarDish(); desmontarDish($("[data-dish]", dish.overlay)); };
}

function cerrarTodo() {
  [pide, reservar, dish].forEach((m) => m && m.cerrar());
}

export function modales() {
  prepararPide();
  prepararReservar();
  if (!pide && !reservar) return;
  // Un solo escuchador para todos los botones de la página, presentes o futuros.
  document.addEventListener("click", (e) => {
    const el = e.target.closest ? e.target.closest("[data-pide],[data-reservar]") : null;
    if (!el) return;
    e.preventDefault();
    if (el.hasAttribute("data-pide")) abrirPide(el.dataset.pide);
    else abrirReservar(el.dataset.reservar);
  });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarTodo(); });
}
