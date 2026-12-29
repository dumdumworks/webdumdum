const en = document.documentElement.lang === "en";
const t = (es, english) => (en ? english : es);
const locale = t("es-ES", "en-GB");
const money = (n) =>
  new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
  }).format(n / 100);
const spots = (n) =>
  n + " " + (n === 1 ? t("plaza", "spot") : t("plazas", "spots"));
const madrid = { timeZone: "Europe/Madrid" };
const when = (s) =>
  new Date(s.starts).toLocaleString(locale, {
    ...madrid,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }) +
  " – " +
  new Date(s.ends).toLocaleTimeString(locale, {
    ...madrid,
    hour: "2-digit",
    minute: "2-digit",
  });
const panel = document.querySelector("#xp");
const alertBox = document.querySelector("#xp-alert");
const lang = document.querySelector("#xp-lang");
lang.addEventListener("click", () => {
  try {
    localStorage.setItem("dumdum.lang", lang.hreflang);
  } catch {}
});
const back = t("Volver a las fechas", "Back to dates");
const refresh = t("Actualizar estado", "Refresh status");
const unavailable = t(
  "No se pudo comprobar el estado. Actualiza antes de volver a intentarlo.",
  "Could not verify the status. Refresh before trying again.",
);
let config,
  timer,
  card,
  key,
  busy = false;

async function api(op, input = {}) {
  const res = await fetch("/api/experiences/" + op, {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(25000),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error);
  return result;
}

function view(title) {
  clearInterval(timer);
  if (card) {
    card.destroy().catch(() => {});
    card = null;
  }
  alertBox.textContent = "";
  const heading = document.createElement("h2");
  heading.textContent = title;
  panel.replaceChildren(heading);
  if (document.activeElement !== document.body) panel.focus();
}
function text(value) {
  const el = document.createElement("p");
  el.textContent = value;
  panel.append(el);
  return el;
}
function button(label, action, style = "") {
  const el = document.createElement("button");
  el.type = "button";
  el.textContent = label;
  el.className = style;
  el.onclick = () => guard(action);
  panel.append(el);
  return el;
}
async function guard(fn) {
  if (busy) return;
  busy = true;
  const buttons = [...panel.querySelectorAll("button:enabled")];
  buttons.forEach((el) => (el.disabled = true));
  alertBox.textContent = "";
  try {
    await fn();
  } catch {
    alertBox.textContent = unavailable;
  } finally {
    busy = false;
    buttons.forEach((el) => {
      if (el.isConnected) el.disabled = false;
    });
  }
}
function setKey(value) {
  key = value;
  const fragment = key ? "#" + key.id + "." + key.token : "";
  history.replaceState(
    null,
    "",
    location.pathname + location.search + fragment,
  );
  lang.hash = fragment;
}
async function dates() {
  setKey(null);
  view(t("Reserva tu plaza", "Book your spot"));
  try {
    config = await api("list");
  } catch {
    view(t("Fechas no disponibles", "Dates unavailable"));
    text(
      t(
        "No podemos consultar las plazas ahora. Vuelve a intentarlo más tarde.",
        "We can’t check availability right now. Please try again later.",
      ),
    );
    button(t("Actualizar fechas", "Refresh dates"), dates);
    return;
  }
  if (config.paused) {
    view(t("Reservas en pausa", "Bookings paused"));
    text(
      t(
        "Las reservas existentes siguen disponibles desde su enlace privado.",
        "You can still use your private link to manage an existing booking.",
      ),
    );
    button(t("Actualizar fechas", "Refresh dates"), dates);
    return;
  }
  if (!config.sessions.length)
    text(t("Próximamente, nuevas fechas.", "New dates coming soon."));
  for (const s of config.sessions) {
    const row = button(
      when(s) +
        " · " +
        (s.product === "cena" ? t("Cena", "Dinner") : t("Comida", "Lunch")),
      () => form(s),
      "xp-date",
    );
    const detail = document.createElement("span");
    detail.textContent =
      money(s.price) +
      "\n" +
      (s.free ? spots(s.free) : t("Completo", "Sold out"));
    row.append(detail);
    row.disabled = !s.free;
  }
  text(t("Hora de Madrid · IVA incluido", "Madrid time · VAT included"));
  button(t("Actualizar fechas", "Refresh dates"), dates);
}
function form(s) {
  view(t("Tu grupo", "Your group"));
  text(when(s));
  const f = document.createElement("form");
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  const input = (name, label, type, maxLength) => {
    const l = document.createElement("label");
    l.textContent = label;
    const field = document.createElement(
      type === "select" ? "select" : "input",
    );
    if (type !== "select") {
      field.type = type;
      field.maxLength = maxLength;
    }
    field.name = name;
    field.required = name !== "notes";
    l.append(field);
    f.append(l);
    return field;
  };
  const quantity = (name, label, price, min) => {
    const field = input(name, label + " · " + money(price), "select");
    for (let i = min; i <= s.free; i++)
      field.add(new Option(String(i), String(i)));
    return field;
  };
  const adults = quantity("adults", t("Adultos", "Adults"), s.price, 1);
  const kids =
    s.child == null
      ? null
      : quantity("kids", t("Niños", "Children"), s.child, 0);
  input("name", t("Nombre", "Name"), "text", 100).autocomplete = "name";
  input("email", t("Correo electrónico", "Email"), "email", 254).autocomplete =
    "email";
  const phone = input("phone", t("Teléfono", "Phone"), "tel", 25);
  phone.autocomplete = "tel";
  phone.minLength = 7;
  input(
    "notes",
    t("Comentarios o alergias (opcional)", "Notes or allergies (optional)"),
    "text",
    500,
  );
  const total = document.createElement("p");
  const submit = document.createElement("button");
  submit.className = "xp-cta";
  submit.textContent = t("Continuar a Square", "Continue to Square");
  const group = () => {
    const a = Number(adults.value),
      k = Number(kids?.value || 0);
    return { adults: a, kids: k, expected: a * s.price + k * (s.child || 0) };
  };
  f.onchange = () => {
    const g = group();
    submit.disabled = g.adults + g.kids > s.free;
    total.textContent = submit.disabled
      ? t("No hay suficientes plazas.", "Not enough spots.")
      : spots(g.adults + g.kids) +
        " · " +
        money(g.expected) +
        t(" · IVA incluido", " · VAT included");
  };
  f.onchange();
  f.append(total, submit);
  panel.append(f);
  f.onsubmit = (e) => {
    e.preventDefault();
    guard(async () => {
      const request = {
        ...Object.fromEntries(new FormData(f)),
        ...group(),
        session: s.id,
          language: en ? "en" : "es",
        token,
        campaign:
          new URLSearchParams(location.search).get("utm_campaign") || "",
      };
      await hold(request);
    });
  };
  button(back, dates);
}

// Si se perdió la respuesta, el OS puede haber guardado ya la reserva.
// Repetir exactamente el mismo grupo, contacto y token hasta conocer el estado.
async function hold(request) {
  const fields = panel.querySelectorAll("input,select");
  fields.forEach((field) => (field.disabled = true));
  let b;
  try {
    b = await api("hold", request);
  } catch (err) {
    if (["full", "closed"].includes(err.message)) {
      await dates();
      alertBox.textContent = t(
        "La disponibilidad o el precio han cambiado.",
        "Availability or price has changed.",
      );
    } else if (err.message === "limited") {
      await dates();
      alertBox.textContent = t(
        "Ya hay una solicitud en curso. Consulta tu reserva o espera a que termine el bloqueo.",
        "A booking is already in progress. Check your booking or wait for the hold to expire.",
      );
    } else if (err.message === "invalid" && fields.length) {
      fields.forEach((field) => (field.disabled = false));
      alertBox.textContent = t("Revisa tus datos.", "Check your details.");
    } else {
      view(t("Comprobar el bloqueo", "Check your hold"));
      text(t("No se ha iniciado el pago.", "Payment has not started."));
      button(refresh, () => hold(request));
      alertBox.textContent = unavailable;
    }
    return;
  }
  setKey({ id: b.id, token: request.token });
  if (b.session) await booking(b);
  else await restore();
}

const labels = {
  held: t("Plazas bloqueadas", "Spots held"),
  charging: t("Verificando pago", "Checking payment"),
  paid: t("Confirmada", "Confirmed"),
  declined: t("Pago rechazado", "Payment declined"),
  expired: t("Bloqueo finalizado", "Hold expired"),
  refunded: t("Cancelada y reembolsada", "Cancelled and refunded"),
  refunding: t("Devolución pendiente", "Refund pending"),
  refund_error: t("Devolución en revisión", "Refund under review"),
  review: t("Pago en revisión", "Payment under review"),
};
async function sync() {
  const b = await api("status", key);
  await booking(b);
}
async function booking(b) {
  view(labels[b.state] || t("En revisión", "Under review"));
  if (b.session) text(when(b.session));
  text(spots(b.adults + b.kids) + " · " + money(b.amount));
  if (b.state === "held" && b.paused) {
    text(
      t(
        "Ventas en pausa. Puedes liberar las plazas o actualizar el estado.",
        "Bookings paused. You can release your spots or refresh the status.",
      ),
    );
    releaseButton();
  } else if (b.state === "held") {
    const countdown = text("");
    const mount = document.createElement("div");
    mount.id = "xp-card";
    panel.append(mount);
    try {
      config ??= await api("list");
      if (!config.app.startsWith("sandbox-")) throw Error();
      if (!window.Square)
        await new Promise((ok, fail) => {
          const tag = document.createElement("script");
          tag.src = "https://sandbox.web.squarecdn.com/v1/square.js";
          tag.onload = ok;
          tag.onerror = fail;
          document.head.append(tag);
        });
      const payments = window.Square.payments(config.app, config.location);
      payments.setLocale?.(locale);
      card = await payments.card();
      await card.attach("#xp-card");
      const pay = button(
        t("Pagar con tarjeta · ", "Pay by card · ") + money(b.amount),
        () => charge(b),
        "xp-cta",
      );
      const tick = () => {
        const seconds = Math.max(
          0,
          Math.ceil((Date.parse(b.expires) - Date.now()) / 1000),
        );
        countdown.textContent =
          t("Tiempo restante ", "Time left ") +
          Math.floor(seconds / 60) +
          ":" +
          String(seconds % 60).padStart(2, "0");
        if (!seconds) {
          pay.disabled = true;
          clearInterval(timer);
        }
      };
      timer = setInterval(tick, 1000);
      tick();
    } catch {
      alertBox.textContent = t(
        "Tarjeta no disponible. Actualiza el estado.",
        "Card unavailable. Refresh status.",
      );
    }
    releaseButton();
  } else if (b.state === "paid") {
    text(
      t(
        "Guarda este enlace privado para consultar tu reserva.",
        "Save this private link to check your booking.",
      ),
    );
    button(t("Copiar enlace privado", "Copy private link"), async () => {
      await navigator.clipboard.writeText(location.href);
      alertBox.textContent = t("Enlace copiado.", "Link copied.");
    });
    if (b.cancellation_requested)
      text(
        t(
          "Cancelación solicitada. Tu reserva sigue activa hasta el reembolso.",
          "Cancellation requested. Your booking stays active until refunded.",
        ),
      );
    else
      button(t("Solicitar cancelación", "Request cancellation"), async () => {
        if (
          confirm(
            t(
              "¿Solicitar la cancelación de todo el grupo?",
              "Request cancellation for your entire group?",
            ),
          )
        ) {
          await api("request-cancel", key);
          await sync();
        }
      });
  } else if (["expired", "declined", "refunded"].includes(b.state))
    button(back, dates);
  else
    text(
      t(
        "No repitas el pago. Actualiza el estado en unos instantes.",
        "Do not pay again. Refresh status in a moment.",
      ),
    );
  button(refresh, sync);
}
function releaseButton() {
  button(t("Liberar plazas", "Release spots"), async () => {
    // Otra pestaña puede haber iniciado o completado el pago.
    const current = await api("release", key);
    if (current.state === "expired") await dates();
    else await restore();
  });
}
async function charge(b) {
  let source;
  try {
    if (Date.parse(b.expires) <= Date.now()) return await sync();
    const result = await card.tokenize({
      amount: (b.amount / 100).toFixed(2),
      currencyCode: "EUR",
      intent: "CHARGE",
      customerInitiated: true,
      sellerKeyedIn: false,
      billingContact: { countryCode: "ES" },
    });
    if (result.status === "Cancel") return;
    if (result.status !== "OK" || !result.token) throw Error();
    source = result.token;
  } catch {
    alertBox.textContent = t(
      "Revisa la tarjeta y la verificación.",
      "Check your card and verification.",
    );
    return;
  }
  view(labels.charging);
  try {
    await api("pay", { ...key, source });
  } catch {
    /* A missing response does not imply a failed charge. */
  }
  await restore();
}
async function restore() {
  try {
    await sync();
  } catch {
    view(t("Consulta tu reserva", "Check your booking"));
    text(t("No repitas el pago.", "Do not pay again."));
    button(refresh, restore);
    alertBox.textContent = unavailable;
  }
}
guard(async () => {
  if (location.hash) {
    const match = /^#([a-f0-9-]{36})\.([a-f0-9]{64})$/.exec(location.hash);
    if (!match) {
      view(t("Enlace no válido", "Invalid link"));
      button(back, dates);
      return;
    }
    setKey({ id: match[1], token: match[2] });
    await restore();
  } else {
    await dates();
  }
});
