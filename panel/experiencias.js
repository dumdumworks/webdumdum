import { card, el, mediaElement, localMedia } from "./ficha.js";

const states = {
  draft: "Borrador",
  soon: "Próximamente",
  live: "Publicado",
  paused: "Ventas pausadas",
  hidden: "Oculto",
  archived: "Archivado",
  save: "Borrador guardado",
};
const texts = {
  title: "Nombre",
  subtitle: "Subtítulo",
  tag: "Etiqueta",
  description: "Descripción",
};
const practical = {
  included: "Qué incluye",
  bring: "Qué traer",
  arrival: "Llegada",
  meeting: "Punto de encuentro",
  language: "Idioma del taller",
  access: "Accesibilidad",
  allergies: "Alergias e intolerancias",
  faq: "Preguntas frecuentes",
  terms: "Condiciones",
  cancellation: "Cambios y cancelaciones",
};
const templates = {
  confirmation: "Confirmación",
  reminder: "Recordatorio",
  change: "Cambio de convocatoria",
  cancellation: "Solicitud de cancelación",
  refund: "Devolución",
  thanks: "Agradecimiento",
  review: "Reseña",
  waitlist: "Lista de espera",
};
const blank = () => ({
  es: {
    title: "Taller de dumplings",
    description:
      "Rellena, pliega y cocina tus dumplings. Después, compártelos con el grupo.",
  },
  en: {},
  photo: "/img/taller/03-dumplings-800.jpg",
  media: [],
  program: [],
  menu: [],
  messages: { es: {}, en: {} },
  position: 10,
  product: "comida",
  start: "11:30",
  duration: 150,
  capacity: 18,
  minimum: 1,
  price: 6500,
  child: null,
  age: 0,
  limit: 18,
  advance: null,
  before: 0,
  piecesAdult: null,
  piecesChild: null,
  waitlist: false,
  vouchers: false,
});
const button = (name, action, cls = "") => {
  const b = el("button", name, cls);
  b.type = "button";
  b.onclick = action;
  return b;
};
const row = (...nodes) => {
  const container = el("div", "", "xe-row");
  container.append(...nodes);
  return container;
};
const grid = (...nodes) => {
  const container = el("div", "", "xe-grid");
  container.append(...nodes);
  return container;
};
function options(entries, selected, onchange, label) {
  const select = el("select");
  select.setAttribute("aria-label", label);
  for (const [k, v] of entries) select.add(new Option(v, k));
  select.value = selected;
  select.onchange = () => onchange(select.value);
  return select;
}
const date = (d) =>
  new Date(d).toLocaleString("es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Madrid",
  });
const price = (n) =>
  (n / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const errors = {
  service:
    "No se pudo completar la operación. Conserva los cambios y comprueba la conexión.",
  too_large:
    "La ficha supera 64 KB. Reduce los textos o el número de elementos.",
  missing_media:
    "Falta una foto o un vídeo. Revisa las rutas o vuelve a elegir el archivo antes de guardar.",
  storage:
    "No se pudo escribir en este PC. Comprueba el espacio disponible y vuelve a intentarlo sin cerrar la ficha.",
  stale:
    "Hay una versión más reciente. Usa «Duplicar» para conservar tus cambios en otra ficha o actualiza el catálogo para descartarlos.",
  protected:
    "Alguna fecha ya tiene reservas o ha cerrado. Actualiza el catálogo y revisa la selección.",
  schedule:
    "Para cambiar turno, duración o un cierre vencido, publica solo para nuevas fechas.",
  invalid:
    "Revisa los importes, el aforo, las cantidades, el horario y las variables de los mensajes.",
};
async function xpRequest(data, path) {
  const body = JSON.stringify(data);
  if (new TextEncoder().encode(body).length > 65536)
    throw Error(
      "La ficha supera 64 KB. Reduce los textos o el número de elementos.",
    );
  const r = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    cache: "no-store",
  });
  const value = await r.json().catch(() => {
    throw Error("Vuelve a iniciar sesión en otra pestaña antes de continuar.");
  });
  if (!r.ok)
    throw Error(
      errors[value.error] ||
        ([401, 403].includes(r.status)
          ? "Necesitas permiso de edición en este local."
          : "No se ha podido confirmar la operación. Actualiza el catálogo antes de repetirla."),
    );
  return value;
}
export async function mount(
  root,
  { privateDrafts = false, shared = false, draftBase = "" } = {},
) {
  const api = (data = {}, path = "/api/xp-editor") =>
    xpRequest(data, draftBase + path);
  let site;
  const readCatalog = async () => {
    const data = await api();
    if (
      shared
        ? !privateDrafts || data.mode !== "review"
        : data.mode === "review" || (data.mode === "private") !== privateDrafts
    )
      throw Error(
        "El catálogo no corresponde a este editor. Vuelve a abrir el acceso del taller.",
      );
    site = data.site;
    return data;
  };
  let items = [],
    record,
    model,
    dirty = false,
    busy = false,
    dishes = [],
    opened = new Set(["Presentación"]),
    english = false;
  const status = el("p", "", "xe-notice");
  status.setAttribute("role", "status");
  const sidebar = el("aside", "", "xe-list"),
    main = el("div", "", "xe-main"),
    dock = el("div", "", "xe-dock");
  const layout = el("div", "", "xe-layout");
  layout.append(sidebar, main);
  const dialog = el("dialog", "", "xe-modal");
  root.replaceChildren(layout, dock, dialog);
  const notify = (msg, error = false) => {
    status.textContent = msg;
    status.classList.toggle("xe-error", error);
  };
  const mark = () => {
    dirty = true;
    notify("Cambios sin guardar");
  };
  const discard = () =>
    !busy && (!dirty || confirm("¿Descartar los cambios sin guardar?"));
  window.addEventListener("beforeunload", (e) => {
    if (dirty || busy) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  function field(obj, key, name, type = "text", min = 0, max = 9999) {
    const label = el("label", name);
    const control = el(type === "area" ? "textarea" : "input");
    const money = type === "money",
      numeric = type === "number" || money;
    if (type !== "area") control.type = money ? "number" : type;
    if (type === "checkbox") {
      control.checked = !!obj[key];
      label.className = "xe-check";
      label.prepend(control);
    } else {
      if (numeric) {
        control.min = min;
        control.max = max;
        control.step = money ? "0.01" : "1";
      }
      if (type === "area") control.rows = 3;
      control.maxLength = key === "title" ? 100 : key === "alt" ? 140 : 1500;
      control.value = obj[key] == null ? "" : money ? obj[key] / 100 : obj[key];
      label.append(control);
    }
    control.name = key;
    if (privateDrafts && key === "capacity")
      control.onchange = () => {
        if (model.capacity > 0 && model.limit > model.capacity) {
          model.limit = model.capacity;
          main.querySelector('input[name="limit"]').value = model.limit;
          notify("Cambios sin guardar · Máximo por compra ajustado al aforo.");
        }
      };
    control.oninput = () => {
      obj[key] =
        type === "checkbox"
          ? control.checked
          : numeric
            ? control.value === ""
              ? null
              : money
                ? Math.round(control.valueAsNumber * 100)
                : control.valueAsNumber
            : control.value;
      mark();
      if (key === "price" || key === "minimum" || key === "capacity") totals();
    };
    return label;
  }
  function fold(parent, label, open = false) {
    const detail = el("details");
    detail.open = open;
    detail.append(el("summary", label));
    parent.append(detail);
    return detail;
  }
  function section(label, help = "") {
    const s = fold(main, label, opened.has(label));
    s.className = "xe-section";
    s.dataset.section = label;
    if (help) s.append(el("p", help, "xe-help"));
    return s;
  }
  function translated(parent, names, area = false) {
    for (const lang of ["es", "en"]) {
      const into =
        lang === "es" ? parent : fold(parent, "English · traducción opcional");
      into.append(
        grid(
          ...Object.entries(names).map(([k, label]) =>
            field(
              model[lang],
              k,
              label + (lang === "en" ? " · EN" : ""),
              area || k === "description" ? "area" : "text",
            ),
          ),
        ),
      );
    }
  }
  function select(r) {
    record = r;
    model = r ? structuredClone(r.draft) : blank();
    dirty = false;
    render(true);
    notify(
      r
        ? "Versión " + r.revision + " · " + states[r.state]
        : "Nueva ficha · Sin guardar",
    );
    root.scrollTop = 0;
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    layout.inert = dock.inert = true;
    notify("Procesando…");
    try {
      await fn();
    } catch (e) {
      notify(
        shared && e instanceof TypeError
          ? "Comprueba la conexión o vuelve a identificarte en otra pestaña. Tu ficha sigue aquí."
          : privateDrafts && e instanceof TypeError
            ? "El editor local no responde. Mantén esta pestaña abierta y comprueba la ventana de Talleres."
            : e.message,
        true,
      );
    } finally {
      busy = false;
      layout.inert = dock.inert = false;
    }
  }
  function refresh() {
    return run(async () => {
      const catalog = await readCatalog();
      items = catalog.items;
      recipes = catalog.recipes || [];
      select(items.find((x) => x.id === record?.id) || items[0]);
    });
  }
  function validate(publish) {
    const m = model;
    if (!m.es.title?.trim()) throw Error("Pon un nombre a la experiencia.");
    if (
      !m.capacity ||
      !m.minimum ||
      m.minimum > m.capacity ||
      !m.limit ||
      m.limit > m.capacity
    )
      throw Error("Revisa el aforo, el mínimo y el máximo por compra.");
    if (!m.price || !m.start || !m.duration)
      throw Error("Completa la tarifa y el horario.");
    if (m.piecesChild && !m.child) throw Error("Falta la tarifa infantil.");
    if (publish) {
      if (!m.es.description?.trim()) throw Error("Completa la descripción.");
      if (
        m.program.some(
          (p, i) =>
            !p.name?.trim() ||
            p.minute == null ||
            p.minute >= m.duration ||
            (i && m.program[i - 1].minute > p.minute),
        )
      )
        throw Error(
          "Revisa el nombre y el orden de las actividades dentro de la duración del taller.",
        );
      if (
        m.menu.some((d) => !d.name?.trim() || !d.section?.trim() || !d.quantity)
      )
        throw Error(
          "Falta la sección, el nombre o la cantidad de algún plato.",
        );
      if (m.advance && m.advance * 24 <= m.before)
        throw Error("La apertura debe ser anterior al cierre.");
    }
  }
  function save(action, extra = {}) {
    return run(async () => {
      if (privateDrafts && action !== "save")
        throw Error("Este editor solo guarda borradores.");
      if (action !== "state") validate(action === "publish");
      const result = await api({
        action,
        id: record?.id,
        revision: record?.revision || 0,
        body: action === "state" ? undefined : model,
        ...extra,
      });
      items = result.items;
      if (shared) site = result.site;
      const next = items.find((r) => r.id === result.id);
      if (!next)
        throw Error("Actualiza el catálogo para confirmar los cambios.");
      record = next;
      model = structuredClone(record.draft);
      dirty = false;
      render();
      notify(
        action === "save"
          ? privateDrafts
            ? (shared
                ? "Guardado en revisión privada · v"
                : "Guardado en este PC · v") +
              next.revision +
              " · " +
              date(next.history[0].created)
            : "Borrador guardado · Web sin cambios"
          : states[next.state] +
              " en pruebas · " +
              result.updated +
              " fechas revisadas",
      );
    });
  }
  function modal(label) {
    const header = row(
      el("h2", label),
      button("Cerrar", () => dialog.close()),
    );
    dialog.replaceChildren(header);
    dialog.showModal();
    return dialog;
  }
  function preview() {
    const view = modal("Vista previa"),
      content = el("div", "", "xe-preview");
    const draw = () => {
      content.replaceChildren(
        card(model, english, { draftBase }),
        el(
          "strong",
          price(model.price) +
            " · " +
            model.duration +
            " min · " +
            (english ? "VAT included" : "IVA incluido"),
        ),
      );
    };
    view.append(
      row(
        button("Español", () => {
          english = false;
          draw();
        }),
        button("English", () => {
          english = true;
          draw();
        }),
        button("Móvil", () => (content.style.maxWidth = "390px")),
        button("Escritorio", () => (content.style.maxWidth = "100%")),
      ),
      content,
    );
    draw();
  }
  function publish() {
    try {
      validate(true);
    } catch (e) {
      notify(e.message, true);
      return;
    }
    // Agenda may have opened a date or received a payment in another tab.
    // Refresh eligibility without discarding the unsaved editor model.
    if (!record) return confirmPublication();
    return run(async () => {
      const current = await api();
      const next = current.items.find((r) => r.id === record.id);
      if (!next || next.revision !== record.revision) throw Error(errors.stale);
      items = current.items;
      record = next;
      render();
      notify(dirty ? "Cambios sin guardar" : "Versión " + record.revision);
      confirmPublication();
    });
  }
  function confirmPublication() {
    const view = modal("Publicar en pruebas");
    view.append(
      el(
        "p",
        model.es.title +
          " · " +
          price(model.price) +
          " · " +
          model.capacity +
          (model.capacity === 1 ? " plaza" : " plazas"),
      ),
    );
    const mode = options(
      [
        ["live", "Publicado · Vender solo con fechas abiertas"],
        ["soon", "Próximamente · Sin ventas"],
        ["paused", "Visible con ventas en pausa"],
      ],
      record?.state === "soon"
        ? "soon"
        : record?.state === "paused"
          ? "paused"
          : "live",
      () => {},
      "Estado público",
    );
    const dates = el("div");
    dates.hidden = true;
    const scope = options(
      [
        ["new", "Solo nuevas convocatorias"],
        ["empty", "Todas las fechas abiertas sin reservas"],
        ["selected", "Fechas concretas sin reservas"],
      ],
      "new",
      (k) => (dates.hidden = k !== "selected"),
      "Aplicar cambios a",
    );
    const selected = new Set();
    for (const d of record?.dates || []) {
      const label = el(
        "label",
        date(d.starts) + " · v" + d.edition + (d.locked ? " · Protegida" : ""),
      );
      label.className = "xe-check";
      const c = el("input");
      c.type = "checkbox";
      c.disabled = d.locked;
      c.onchange = () =>
        c.checked ? selected.add(d.id) : selected.delete(d.id);
      label.prepend(c);
      dates.append(label);
    }
    if (!record?.dates?.length)
      dates.append(el("p", "No hay fechas abiertas."));
    const hint = el("p", "", "xe-error");
    view.append(
      el("h3", "Visibilidad del taller"),
      mode,
      el("h3", "Aplicar contenido y tarifas a"),
      scope,
      el(
        "p",
        (record?.dates || []).filter((d) => d.locked).length +
          " de " +
          (record?.dates.length || 0) +
          " convocatorias protegidas por reservas.",
        "xe-help",
      ),
      dates,
      el(
        "p",
        "Las fechas seleccionadas recuperan los valores comerciales de esta ficha. Se conservan día y horario. Las reservas existentes quedan protegidas. La visibilidad afecta al taller completo.",
      ),
      hint,
      button(
        "Confirmar publicación",
        () => {
          if (scope.value === "selected" && !selected.size) {
            hint.textContent = "Selecciona una fecha disponible.";
            return;
          }
          dialog.close();
          save("publish", {
            state: mode.value,
            scope: scope.value,
            sessions: [...selected],
          });
        },
        "xe-primary",
      ),
    );
  }
  let recipes = [];
  function mediaField(obj, key, label, video = false) {
    const wrap = el("div", "", "xe-media");
    if (obj[key]) wrap.append(mediaElement(obj[key], label, draftBase));
    const upload = el("input");
    upload.type = "file";
    upload.accept =
      "image/png,image/jpeg,image/webp" +
      (video ? ",video/mp4,video/webm" : "");
    upload.setAttribute("aria-label", "Subir " + label);
    upload.onchange = () =>
      run(async () => {
        const file = upload.files[0];
        if (!file) return;
        if (file.size > 8 * 1024 * 1024) throw Error("El archivo supera 8 MB.");
        const r = await fetch(draftBase + "/api/xp-media", {
          method: "POST",
          body: file,
          headers: { "content-type": file.type },
        });
        const data = await r.json().catch(() => ({}));
        if (privateDrafts && !r.ok)
          throw Error(
            data.error === "full"
              ? "Guarda la ficha y vuelve a abrir el editor para añadir más archivos."
              : "Revisa el formato del archivo y el límite de 8 MB.",
          );
        if (!r.ok || !localMedia(data.url, video))
          throw Error(
            "Subida no disponible. Usa una imagen existente o revisa el almacén aislado.",
          );
        obj[key] = data.url;
        mark();
        render();
      });
    if (privateDrafts) {
      const actions = row(el("b", label));
      if (obj[key])
        actions.append(
          button("Quitar", () => {
            obj[key] = "";
            mark();
            render();
          }),
        );
      wrap.prepend(actions);
      wrap.append(
        upload,
        el(
          "small",
          (video ? "JPG, PNG, WebP, MP4 o WebM" : "JPG, PNG o WebP") +
            " · hasta 8 MB",
        ),
      );
    } else wrap.append(field(obj, key, label + " · ruta en /img/"), upload);
    return wrap;
  }
  function list(parent, key, create, describe, name) {
    const values = model[key];
    const changed = () => {
      mark();
      render();
    };
    values.forEach((value, i) => {
      const item = el("div", "", "xe-item");
      const move = (delta) => {
        const target = i + delta;
        if (target < 0 || target >= values.length) return;
        values.splice(target, 0, ...values.splice(i, 1));
        changed();
      };
      const up = button("↑", () => move(-1)),
        down = button("↓", () => move(1));
      up.setAttribute("aria-label", "Subir elemento " + (i + 1));
      down.setAttribute("aria-label", "Bajar elemento " + (i + 1));
      up.disabled = !i;
      down.disabled = i === values.length - 1;
      item.append(
        row(
          el("b", String(i + 1).padStart(2, "0")),
          up,
          down,
          button("Eliminar", () => {
            if (confirm("¿Quitar este elemento del borrador?")) {
              values.splice(i, 1);
              changed();
            }
          }),
        ),
      );
      describe(item, value);
      parent.append(item);
    });
    const add = button(name, () => {
      values.push(create());
      changed();
      const last = main.querySelector(
        '[data-add="' + key + '"]',
      ).previousElementSibling;
      last?.scrollIntoView({ block: "nearest" });
    });
    add.dataset.add = key;
    parent.append(add);
  }
  function totals() {
    const out = main.querySelector("output");
    if (!out) return;
    out.textContent =
      model.minimum && model.capacity && model.price
        ? price(model.price * model.minimum) +
          " al mínimo · " +
          price(model.price * model.capacity) +
          " al completo · IVA incluido"
        : "Completa precio, mínimo y aforo.";
  }
  function displayMode(entry) {
    const global = entry === site;
    const label = el(
      "label",
      global ? "Sección Experiencias" : "Visibilidad de esta ficha",
    );
    const pick = options(
      [
        ["draft", "Borrador · solo editor"],
        ["preview", "Vista previa privada"],
        ["soon", "Próximamente · privado"],
        ["hidden", "Oculto"],
        ["live", "Publicado · bloqueado"],
      ],
      entry.mode,
      (mode) => {
        pick.value = entry.mode;
        if (dirty)
          return notify(
            "Guarda el borrador antes de cambiar la vista privada.",
            true,
          );
        if (busy || mode === "live" || mode === entry.mode) return;
        run(async () => {
          const data = await api(
            {
              id: global ? "site" : entry.id,
              revision: global ? entry.revision : entry.modeRev,
              mode,
            },
            "/api/review-mode",
          );
          site = data.site;
          items = data.items;
          if (record) select(items.find((x) => x.id === record.id));
          else render();
          notify("Vista privada actualizada · Web pública sin cambios");
        });
      },
      label.textContent,
    );
    pick.lastElementChild.disabled = true;
    label.append(pick);
    return label;
  }
  function render(resetSections = false) {
    // A dish can be added before the browser delivers the queued toggle event.
    // Read the current details before replacing them, ignoring detached nodes.
    opened = resetSections
      ? new Set(["Presentación"])
      : new Set(
          [...main.querySelectorAll(".xe-section[open]")].map(
            (s) => s.dataset.section,
          ),
        );
    const m = model;
    sidebar.replaceChildren(
      row(
        el("h2", "Catálogo"),
        button(
          "+ Nueva",
          () => {
            if (discard()) {
              select(null);
              mark();
            }
          },
          "xe-primary",
        ),
      ),
    );
    sidebar.append(
      el(
        "small",
        privateDrafts
          ? "CHAMBERÍ · SOLO BORRADORES"
          : "CHAMBERÍ · ENTORNO DE PRUEBAS",
      ),
    );
    for (const r of items) {
      const b = button(
        "",
        () => {
          if (discard()) select(r);
        },
        "xe-entry",
      );
      b.setAttribute("aria-pressed", String(record?.id === r.id));
      const label = el("span");
      label.append(
        el("b", r.draft.es.title || "Sin nombre"),
        el(
          "small",
          (r.state === "live" && !r.dates.length
            ? "Publicado sin fechas"
            : states[r.state]) +
            " · " +
            price(r.draft.price),
        ),
      );
      if (r.draft.photo) b.append(mediaElement(r.draft.photo, "", draftBase));
      b.append(label);
      sidebar.append(b);
    }
    if (!items.length)
      sidebar.append(
        el(
          "p",
          privateDrafts
            ? "Personaliza la ficha y pulsa «Guardar borrador» para conservarla."
            : "Empieza con una ficha de prueba o importa platos desde Carta.",
        ),
      );
    sidebar.append(
      button("Actualizar catálogo", () => {
        if (discard()) refresh();
      }),
    );
    if (shared) {
      const box = el("div", "", "xe-local");
      box.append(
        displayMode(site),
        el(
          "p",
          "Solo el equipo puede ver los cambios. La publicación y las ventas están bloqueadas.",
        ),
      );
      sidebar.append(box);
    } else if (privateDrafts) {
      const local = el("div", "", "xe-local");
      local.append(
        el("b", "Solo en este PC"),
        el("p", "La web no cambia. Las ventas y los envíos están bloqueados."),
      );
      if (items.length)
        local.append(
          button("Crear copia local", () => {
            if (dirty)
              return notify(
                "Guarda el borrador antes de crear la copia.",
                true,
              );
            run(async () => {
              const { name } = await api({}, "/api/xp-backup");
              notify("Copia verificada en Datos / Copias · " + name);
            });
          }),
        );
      sidebar.append(local);
    }
    main.replaceChildren();
    const heading = el("div");
    heading.append(
      el(
        "small",
        "EXPERIENCIAS / " +
          (record ? states[record.state].toUpperCase() : "NUEVA FICHA"),
      ),
      el("h1", m.es.title || "Nueva experiencia"),
    );
    const tools = row(
      button("Duplicar", () => {
        if (busy) return;
        record = null;
        model = structuredClone(model);
        model.es.title = model.es.title.slice(0, 92) + " · Copia";
        if (model.en.title)
          model.en.title = model.en.title.slice(0, 93) + " · Copy";
        render();
        mark();
      }),
    );
    if (record && !privateDrafts) {
      const actions = Object.entries(states).filter(
        ([k]) =>
          k !== record.state &&
          !["save", "draft"].includes(k) &&
          (record.published || k === "archived"),
      );
      if (actions.length)
        tools.append(
          options(
            [["", "Cambiar estado…"], ...actions],
            "",
            (state) => {
              render();
              if (!state) return;
              if (dirty) {
                notify(
                  "Guarda el borrador antes de cambiar la visibilidad.",
                  true,
                );
                return;
              }
              if (
                confirm(
                  "¿Cambiar el taller completo a «" +
                    states[state] +
                    "»? Se conservarán el borrador y las reservas.",
                )
              )
                save("state", { state });
            },
            "Cambiar estado",
          ),
        );
    }
    main.append(row(heading, tools));
    if (shared) {
      if (record) main.append(displayMode(record));
      main.append(
        el(
          "p",
          !record
            ? "Guarda la ficha para incluirla en la revisión privada."
            : ["hidden", "draft"].includes(site.mode)
              ? "La sección está oculta en la vista privada."
              : ["hidden", "draft"].includes(record.mode)
                ? "Esta ficha solo aparece en el editor."
                : "Al guardar, el equipo verá esta versión en la web privada.",
          "xe-help",
        ),
      );
    }
    if (shared && Array.isArray(record?.reviewNotes)) {
      const notes = record.reviewNotes;
      const review = section(
        "Revisión de la versión guardada · v" +
          record.revision +
          (notes.length
            ? " · " + notes.length + (notes.length === 1 ? " aviso" : " avisos")
            : ""),
        "Guarda para actualizar estos avisos. Revisa también recetas, costes, sala y permisos con el equipo.",
      );
      if (notes.length) {
        const list = el("ul");
        for (const note of notes) list.append(el("li", note));
        review.append(list);
      } else {
        review.append(
          el(
            "p",
            "Revisión automática sin avisos. Falta la aprobación del equipo.",
          ),
        );
      }
    }
    const current = record?.published;
    if (current)
      main.append(
        el(
          "p",
          states[record.state] +
            " · v" +
            record.edition +
            " · " +
            current.es.title +
            " · " +
            price(current.price) +
            " · " +
            record.dates.length +
            (record.dates.length === 1 ? " fecha abierta" : " fechas abiertas"),
          "xe-live",
        ),
      );
    const first = section(
      "Presentación",
      "El contenido en inglés usa el texto español cuando falta traducción.",
    );
    translated(first, texts);
    first.append(
      grid(
        field(m, "position", "Orden en la web", "number"),
        mediaField(m, "photo", "Foto principal"),
      ),
    );
    list(
      first,
      "media",
      () => ({ src: "", alt: "" }),
      (item, v) =>
        item.append(
          grid(
            mediaField(v, "src", "Foto o vídeo", true),
            field(v, "alt", "Texto alternativo"),
          ),
        ),
      "+ Foto o vídeo",
    );
    const pr = section(
      "Programa",
      "Indica el minuto desde el inicio. Mantén las actividades en orden cronológico.",
    );
    list(
      pr,
      "program",
      () => ({ minute: 0, name: "", nameEn: "" }),
      (item, p) =>
        item.append(
          grid(
            field(p, "minute", "Minuto", "number", 0, 720),
            field(p, "name", "Actividad"),
            field(p, "nameEn", "Activity · EN"),
          ),
        ),
      "+ Actividad",
    );
    const menu = section(
      "Menú gastronómico",
      privateDrafts
        ? "Importa un plato de la copia de Carta o añade uno propio. Los cambios se guardan solo en esta ficha."
        : "Copia platos de la carta o añade elaboraciones propias. La receta interna y la hoja de servicio quedan en el OS.",
    );
    menu.append(
      options(
        [
          ["", "Añadir desde la carta…"],
          ...dishes.map((d, i) => [String(i), d.section + " · " + d.name]),
        ],
        "",
        (k) => {
          if (k === "") return;
          const d = dishes[Number(k)];
          const path = "/" + (d.image || "").replace(/^\/+/, "");
          // Las fotos dinámicas de Carta no existen en el almacén de revisión.
          const separatePhoto = draftBase && path.startsWith("/img/menu/");
          m.menu.push({
            name: d.name,
            nameEn: d.name_en || "",
            section: d.section,
            sectionEn: d.sectionEn,
            detail: d.ingredients || "",
            detailEn: d.ingredients_en || "",
            allergens: Array.isArray(d.alergenos) ? d.alergenos.join(", ") : "",
            recipe: "",
            quantity: 1,
            photo: !separatePhoto && localMedia(path) ? path : "",
            visible: true,
            sheet: true,
          });
          render();
          mark();
          if (separatePhoto)
            notify(
              "Plato copiado sin la foto de Carta. Puedes subir una foto privada.",
            );
        },
        "Añadir desde la carta",
      ),
    );
    list(
      menu,
      "menu",
      () => ({
        name: "",
        section: m.menu.at(-1)?.section || "Taller",
        quantity: 1,
        visible: true,
        sheet: true,
        recipe: "",
      }),
      (item, d) => {
        item.append(
          grid(
            field(d, "section", "Sección"),
            field(d, "name", "Plato"),
            field(d, "quantity", "Unidades por persona", "number", 1, 1000),
            field(d, "allergens", "Alérgenos"),
            field(d, "detail", "Descripción", "area"),
            field(d, "alternatives", "Alternativas", "area"),
          ),
        );
        const more = fold(item, "English · foto y receta");
        more.append(
          grid(
            ...[
              "sectionEn",
              "nameEn",
              "detailEn",
              "allergensEn",
              "alternativesEn",
            ].map((k, i) =>
              field(
                d,
                k,
                ["Section", "Dish", "Description", "Allergens", "Alternatives"][
                  i
                ] + " · EN",
              ),
            ),
            mediaField(d, "photo", "Foto del plato"),
          ),
        );
        more.append(
          privateDrafts
            ? field(d, "recipe", "Referencia de receta · interna")
            : options(
                [
                  ["", "Sin receta vinculada"],
                  ...Array.from(
                    new Set([...recipes, d.recipe].filter(Boolean)),
                  ).map((s) => [s, s]),
                ],
                d.recipe || "",
                (v) => {
                  d.recipe = v;
                  mark();
                },
                "Receta del OS",
              ),
        );
        item.append(
          row(
            field(d, "visible", "Mostrar en la web", "checkbox"),
            field(d, "sheet", "Incluir en hoja de servicio", "checkbox"),
          ),
        );
      },
      "+ Plato propio",
    );
    const commercial = section(
      "Precio y reservas",
      "Chamberí · Blasco de Garay 10. Los importes incluyen IVA. Las fechas se abren en Agenda.",
    );
    commercial.append(
      options(
        [
          ["comida", "Taller + comida"],
          ["cena", "Taller + cena"],
        ],
        m.product,
        (v) => {
          if (["11:30", "18:30"].includes(m.start))
            m.start = v === "comida" ? "11:30" : "18:30";
          m.product = v;
          render();
          mark();
        },
        "Turno",
      ),
    );
    commercial.append(
      grid(
        field(m, "start", "Inicio en Madrid", "time"),
        field(m, "duration", "Duración en minutos", "number", 15, 720),
        field(m, "price", "Adulto (€)", "money", 0.01, 1000),
        field(m, "child", "Infantil (€) · opcional", "money", 0.01, 1000),
        field(m, "capacity", "Aforo", "number", 1, 200),
        field(m, "minimum", "Mínimo", "number", 1, 200),
        field(m, "age", "Edad mínima", "number", 0, 99),
        field(m, "limit", "Máximo por compra", "number", 1, 200),
        field(
          m,
          "advance",
          "Abrir días antes · vacío para abrir ahora",
          "number",
          1,
          730,
        ),
        field(m, "before", "Cerrar horas antes", "number", 0, 2160),
        field(m, "piecesAdult", "Dumplings por adulto", "number", 1, 100),
        field(m, "piecesChild", "Dumplings por niño", "number", 1, 100),
      ),
    );
    commercial.append(
      el("output"),
      el(
        "p",
        "Preferencias para atención manual. La lista y el canje de bonos no se automatizan en este piloto.",
        "xe-help",
      ),
      row(
        field(m, "waitlist", "Gestionar lista de espera", "checkbox"),
        field(m, "vouchers", "Admitir bonos previa consulta", "checkbox"),
      ),
    );
    totals();
    translated(section("Información práctica y condiciones"), practical, true);
    const mail = section(
      "Comunicaciones",
      "Usa {{nombre}}, {{taller}}, {{fecha}}, {{hora}}, {{plazas}}, {{importe}} y {{enlace}}. El enlace privado se adjunta una sola vez. Deja vacío para usar el texto base.",
    );
    mail.append(
      el(
        "p",
        privateDrafts
          ? "Puedes preparar los textos. Este editor no envía mensajes."
          : "El buzón local captura confirmación, recordatorio, solicitud y devolución. Los demás mensajes quedan preparados para revisión. Sin envíos reales.",
        "xe-help",
      ),
    );
    for (const locale of ["es", "en"]) {
      const wrap = fold(
        mail,
        locale === "es" ? "Español" : "English",
        locale === "es",
      );
      wrap.append(
        grid(
          ...Object.entries(templates).map(([k, label]) =>
            field(
              m.messages[locale],
              k,
              label + (locale === "en" ? " · EN" : ""),
              "area",
            ),
          ),
        ),
      );
    }
    if (record) {
      const history = section(
        "Versiones",
        privateDrafts
          ? "Recupera una versión para revisarla. Al guardarla crearás una versión nueva sin perder las anteriores."
          : "Recuperar copia el contenido al editor. Guarda o publica cuando hayas revisado el resultado.",
      );
      for (const entry of record.history)
        history.append(
          row(
            el(
              "span",
              "v" +
                entry.revision +
                " · " +
                states[entry.action] +
                " · " +
                date(entry.created),
            ),
            button("Recuperar v" + entry.revision, () => {
              if (discard())
                run(async () => {
                  model = await api({
                    action: "version",
                    id: record.id,
                    version: entry.revision,
                  });
                  render();
                  mark();
                  root.scrollTop = 0;
                });
            }),
          ),
        );
    }
    dock.replaceChildren(
      status,
      button(
        "Guardar borrador",
        () => save("save"),
        privateDrafts ? "xe-primary" : "",
      ),
      button("Vista previa", preview),
      ...(privateDrafts ? [] : [button("Publicar", publish, "xe-primary")]),
    );
  }
  await run(async () => {
    const [catalog, menu] = await Promise.all([
      readCatalog(),
      fetch("/api/menu", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);
    dishes = (menu?.sections || []).flatMap((s) =>
      (s.items || [])
        .filter((d) => !d.archived)
        .map((d) => ({ ...d, section: s.title, sectionEn: s.title_en || "" })),
    );
    recipes = catalog.recipes || [];
    items = catalog.items;
    select(items.find((r) => r.state !== "archived") || items[0]);
  });
  if (!model) {
    main.append(
      status,
      button("Reintentar", () => location.reload()),
    );
  }
}
